"""Views and REST API endpoints for Guna Tour & Travels Booking."""

import hashlib
import hmac
import re
import uuid
from datetime import date, datetime
from decimal import Decimal, ROUND_HALF_UP

from django.conf import settings
from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.models import User
from django.db.models import Q
from django.http import FileResponse, HttpResponse, JsonResponse
from django.shortcuts import get_object_or_404, redirect, render
from django.views.decorators.csrf import ensure_csrf_cookie
from rest_framework import status
from rest_framework.authtoken.models import Token
from rest_framework.decorators import api_view, parser_classes
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response

from .models import (
    Booking,
    BulkOffer,
    CustomerProfile,
    CustomerReview,
    NotificationLog,
    TourPackage,
    Vehicle,
)
from .notifications import dispatch_travels_notifications
from .payment_service import (
    INDIAN_BANKS,
    INDIAN_STATES,
    UPI_APPS,
    create_razorpay_order,
    is_razorpay_live_configured,
    validate_payment_payload,
    verify_razorpay_payment,
)
from .serializers import (
    BookingSerializer,
    BulkOfferSerializer,
    CustomerProfileSerializer,
    CustomerReviewSerializer,
    NotificationLogSerializer,
    TourPackageSerializer,
    VehicleSerializer,
)


def _normalize_indian_mobile(raw: str) -> str:
    digits = re.sub(r'\D', '', str(raw or '').strip())
    last10 = digits[-10:] if len(digits) >= 10 else digits
    return last10 if re.match(r'^[6-9]\d{9}$', last10) else ''


def _validate_kyc_and_gst(kyc_type: str, kyc_number: str, gst_number: str) -> tuple[dict, str, str, str]:
    errors = {}
    k_type = str(kyc_type or '').strip()
    k_num = str(kyc_number or '').strip().upper()
    gst = str(gst_number or '').strip().upper()

    clean_type = ''
    clean_num = ''
    if k_type or k_num:
        if k_type not in ('Aadhaar', 'PAN'):
            errors['kyc_id_type'] = 'Select Aadhaar or PAN for KYC verification.'
        elif k_type == 'Aadhaar':
            digits = re.sub(r'\D', '', k_num)
            if not re.match(r'^\d{12}$', digits):
                errors['kyc_id_number'] = 'Enter a valid 12-digit Aadhaar number.'
            else:
                clean_type = 'Aadhaar'
                clean_num = f"XXXX-XXXX-{digits[-4:]}"
        elif k_type == 'PAN':
            if not re.match(r'^[A-Z]{5}\d{4}[A-Z]$', k_num):
                errors['kyc_id_number'] = 'Enter a valid 10-character PAN (e.g. ABCDE1234F).'
            else:
                clean_type = 'PAN'
                clean_num = k_num

    if gst and not re.match(r'^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$', gst):
        errors['gst_number'] = 'Enter a valid 15-character Indian GSTIN (e.g. 33AABCU9603R1ZM).'

    return errors, clean_type, clean_num, gst


def _attach_sandbox_hint(razorpay_order: dict) -> dict:
    if razorpay_order and razorpay_order.get('mode') == 'sandbox':
        sandbox_payment_id = f"pay_guna_{uuid.uuid4().hex[:12]}"
        sandbox_sig = hmac.new(
            settings.SECRET_KEY.encode('utf-8'),
            f"{razorpay_order['order_id']}|{sandbox_payment_id}".encode('utf-8'),
            hashlib.sha256,
        ).hexdigest()
        razorpay_order['sandbox_payment_id'] = sandbox_payment_id
        razorpay_order['sandbox_signature'] = sandbox_sig
    return razorpay_order


def _serialize_user_payload(user):
    if not user or not user.is_authenticated:
        return None
    profile = getattr(user, 'customer_profile', None)
    if profile:
        return CustomerProfileSerializer(profile).data
    return {
        'full_name': user.first_name or user.username,
        'email': user.email,
        'phone': '',
        'whatsapp_number': '',
        'default_city': '',
        'gst_number': '',
    }


def _quantize_money(val: Decimal) -> Decimal:
    return val.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)


def _safe_int(val, default: int, minimum: int = 1, maximum: int = 100000) -> int:
    try:
        parsed = int(val)
    except (TypeError, ValueError):
        return default
    return max(minimum, min(maximum, parsed))


def _compute_quote(
    vehicle: Vehicle,
    pickup_date: date,
    return_date: date,
    estimated_km: int,
    vehicle_count: int,
    passengers: int,
    promo_code: str = '',
):
    days = max(1, (return_date - pickup_date).days + 1)
    km = max(100, int(estimated_km or 300))
    count = max(1, int(vehicle_count or 1))
    pax = max(1, int(passengers or 1))

    min_km_billable = days * 250
    billable_km = max(km, min_km_billable)
    distance_cost = Decimal(billable_km) * vehicle.rate_per_km
    day_floor = Decimal(days) * vehicle.base_day_rate
    per_vehicle_base = max(distance_cost, day_floor) + (Decimal(days) * vehicle.driver_allowance)
    base_amount = _quantize_money(per_vehicle_base * Decimal(count))

    applied_offer = None
    discount_amount = Decimal('0.00')
    offer_message = ''

    code_clean = (promo_code or '').strip().upper()
    if code_clean:
        offer = BulkOffer.objects.filter(promo_code__iexact=code_clean, is_active=True).first()
        if not offer or not offer.is_currently_valid():
            offer_message = f"Promo code '{code_clean}' is invalid or expired."
        elif count < offer.min_vehicles:
            offer_message = f"Code '{code_clean}' requires at least {offer.min_vehicles} vehicles."
        elif days < offer.min_days:
            offer_message = f"Code '{code_clean}' requires at least {offer.min_days} days."
        elif pax < offer.min_passengers:
            offer_message = f"Code '{code_clean}' requires at least {offer.min_passengers} passengers."
        else:
            applied_offer = offer
            discount_amount = _quantize_money(base_amount * (offer.discount_percent / Decimal('100')))
            offer_message = f"Applied {offer.promo_code} ({offer.discount_percent}% OFF)"
    else:
        # Automatic bulk fleet discount suggestion if user books 2+ vehicles
        auto_offer = (
            BulkOffer.objects.filter(
                is_active=True,
                min_vehicles__lte=count,
                min_days__lte=days,
                min_passengers__lte=pax,
            )
            .order_by('-discount_percent')
            .first()
        )
        if auto_offer and auto_offer.is_currently_valid() and count >= 2:
            applied_offer = auto_offer
            discount_amount = _quantize_money(base_amount * (auto_offer.discount_percent / Decimal('100')))
            offer_message = f"Auto Bulk Offer Applied: {auto_offer.promo_code} ({auto_offer.discount_percent}% OFF)"

    taxable = max(Decimal('0.00'), base_amount - discount_amount)
    gst_amount = _quantize_money(taxable * Decimal('0.05'))
    total_amount = _quantize_money(taxable + gst_amount)

    return {
        'days': days,
        'billable_km': billable_km,
        'base_amount': base_amount,
        'discount_amount': discount_amount,
        'gst_amount': gst_amount,
        'total_amount': total_amount,
        'applied_offer': applied_offer,
        'offer_message': offer_message,
    }


@ensure_csrf_cookie
def home_page(request):
    """Serve the Navy Blue, Black & White Website."""
    return render(request, 'index.html', {
        'travels_name': settings.TRAVELS_NAME,
        'travels_email': settings.TRAVELS_NOTIFICATION_EMAIL,
        'travels_phone': settings.TRAVELS_NOTIFICATION_PHONE,
        'razorpay_live': is_razorpay_live_configured(),
        'razorpay_key_id': settings.RAZORPAY_KEY_ID,
        'apk_download_url': settings.ANDROID_APK_DOWNLOAD_URL,
    })


@ensure_csrf_cookie
def my_bookings_page(request):
    """Serve the Customer Login, Registration & My Bookings portal page."""
    return render(request, 'my_bookings.html', {
        'travels_name': settings.TRAVELS_NAME,
        'travels_email': settings.TRAVELS_NOTIFICATION_EMAIL,
        'travels_phone': settings.TRAVELS_NOTIFICATION_PHONE,
        'razorpay_live': is_razorpay_live_configured(),
        'razorpay_key_id': settings.RAZORPAY_KEY_ID,
    })


@api_view(['GET'])
def api_bootstrap(request):
    """Initial data bundle for both Website and React Native App."""
    vehicles = Vehicle.objects.filter(is_available=True)
    offers = [o for o in BulkOffer.objects.filter(is_active=True) if o.is_currently_valid()]
    packages = TourPackage.objects.all()
    reviews = CustomerReview.objects.filter(is_approved=True)[:30]
    smtp_ready = bool(settings.EMAIL_HOST_USER and settings.EMAIL_HOST_PASSWORD)
    sms_ready = (
        (settings.SMS_PROVIDER == 'fast2sms' and bool(settings.FAST2SMS_API_KEY))
        or (settings.SMS_PROVIDER == 'twilio' and bool(settings.TWILIO_ACCOUNT_SID and settings.TWILIO_AUTH_TOKEN))
    )

    current_month = date.today().month
    seasonal_campaigns = [
        {
            'slug': 'devotional',
            'months': [11, 12, 1],
            'image': '/static/images/season-devotional.jpg',
            'promo_code': 'YATRA18',
            'trip_type': 'package',
            'badge_en': '🙏 NOV – JAN DEVOTIONAL SEASON',
            'badge_ta': '🙏 கார்த்திகை – தை ஆன்மீக யாத்திரை காலம்',
            'title_en': 'Sabarimala Ayyappan, Om Sakthi & All-India Temple Yatra',
            'title_ta': 'சபரிமலை ஐயப்பன், ஓம் சக்தி & ஆன்மீக கோவில் யாத்திரை சிறப்பு',
            'subtitle_en': 'Special AC Tempo Travellers & Buses for Ayyappan Temple, Melmaruvathur Om Sakthi, Palani, Tiruchendur & Rameswaram yatras.',
            'subtitle_ta': 'சபரிமலை ஐயப்பன், மேல்மருவத்தூர் ஓம் சக்தி, பழனி, திருச்செந்தூர் & ராமேஸ்வரம் ஆன்மீக பயணங்களுக்கு AC டெம்போ & பஸ்கள்.',
            'offer_en': '18% OFF Temple Yatra • Code: YATRA18',
            'offer_ta': 'கோவில் யாத்திரைக்கு 18% தள்ளுபடி • கோட்: YATRA18',
        },
        {
            'slug': 'marriage',
            'months': [2, 3, 8, 9],
            'image': '/static/images/season-marriage.jpg',
            'promo_code': 'GUNABULK20',
            'trip_type': 'bulk',
            'badge_en': '💍 FEB–MAR & AUG–SEP MARRIAGE SEASON',
            'badge_ta': '💍 முகூர்த்த & திருமண வாகன சிறப்பு காலம்',
            'title_en': 'Grand Wedding Fleet & Family Muhurtham Bulk Bookings',
            'title_ta': 'திருமண & முகூர்த்த குடும்ப வாகன சிறப்பு தொகுப்பு',
            'subtitle_en': 'Luxury white Innova Crystas, Tempo Travellers & 50-Seater Volvo Buses for wedding convoys, receptions & guest pickups.',
            'subtitle_ta': 'திருமண விருந்தினர் அழைப்பு & குடும்ப விழாக்களுக்கு வெள்ளை இன்னோவா, டெம்போ & வால்வோ பஸ்கள்.',
            'offer_en': 'FLAT 20% OFF Marriage Fleet (2+ Vehicles) • Code: GUNABULK20',
            'offer_ta': 'திருமண வாகன குழுவிற்கு 20% தள்ளுபடி • கோட்: GUNABULK20',
        },
        {
            'slug': 'school',
            'months': [6, 10],
            'image': '/static/images/season-school.jpg',
            'promo_code': 'SCHOOL15',
            'trip_type': 'bulk',
            'badge_en': '🎓 SCHOOL & COLLEGE HOLIDAY TRIPS',
            'badge_ta': '🎓 பள்ளி & கல்லூரி விடுமுறை சுற்றுலா காலம்',
            'title_en': 'School Excursion, College IV & Study Tour Bus Packages',
            'title_ta': 'பள்ளி & கல்லூரி விடுமுறை சுற்றுலா சிறப்பு பேருந்துகள்',
            'subtitle_en': 'GPS-tracked 35–50 Seater AC coaches with experienced hill chauffeurs for Ooty, Mysuru, Kodaikanal & Wonderla trips.',
            'subtitle_ta': 'ஊட்டி, மைசூர், கொடைக்கானல் & ஒன்டர்லா பள்ளி/கல்லூரி IV பயணங்களுக்கு GPS பாதுகாப்பான AC பஸ்கள்.',
            'offer_en': '15% OFF School & College Trips • Code: SCHOOL15',
            'offer_ta': 'பள்ளி/கல்லூரி சுற்றுலாவிற்கு 15% தள்ளுபடி • கோட்: SCHOOL15',
        },
        {
            'slug': 'summer',
            'months': [4, 5, 7],
            'image': '/static/images/season-summer.jpg',
            'promo_code': 'SUMMER12',
            'trip_type': 'outstation',
            'badge_en': '☀️ APR – MAY – JUL SUMMER TOUR SEASON',
            'badge_ta': '☀️ கோடை விடுமுறை மலைவாசஸ்தல சுற்றுலா காலம்',
            'title_en': 'Summer Vacation Hill Escapes — Ooty, Munnar, Coorg & Shimla',
            'title_ta': 'கோடை விடுமுறை ஊட்டி, கொடைக்கானல் & மூணாறு குடும்ப சுற்றுலா',
            'subtitle_en': 'Beat the summer heat with dual-AC SUVs & family coaches to Kodaikanal, Valparai, Wayanad, Kashmir & Manali.',
            'subtitle_ta': 'கொடைக்கானல், வால்பாறை, வயநாடு & வட இந்திய மலைவாசஸ்தலங்களுக்கு சக்திவாய்ந்த AC குடும்ப வாகனங்கள்.',
            'offer_en': '12% OFF Summer Family Tours • Code: SUMMER12',
            'offer_ta': 'கோடை குடும்ப சுற்றுலாவிற்கு 12% தள்ளுபடி • கோட்: SUMMER12',
        },
    ]
    for sc in seasonal_campaigns:
        sc['is_current_month'] = current_month in sc['months']
    seasonal_campaigns.sort(key=lambda s: 0 if s['is_current_month'] else 1)

    return Response({
        'travels_info': {
            'name': settings.TRAVELS_NAME,
            'email': settings.TRAVELS_NOTIFICATION_EMAIL,
            'phone': settings.TRAVELS_NOTIFICATION_PHONE,
            'coverage': 'All India (28 States & 8 Union Territories)',
            'apk_download_url': settings.ANDROID_APK_DOWNLOAD_URL,
            'current_month': current_month,
        },
        'seasonal_campaigns': seasonal_campaigns,
        'razorpay': {
            'live_configured': is_razorpay_live_configured(),
            'key_id': settings.RAZORPAY_KEY_ID or 'rzp_test_guna_sandbox',
        },
        'integrations': {
            'razorpay_live': is_razorpay_live_configured(),
            'smtp_configured': smtp_ready,
            'sms_provider': settings.SMS_PROVIDER,
            'sms_configured': sms_ready,
        },
        'current_user': _serialize_user_payload(request.user),
        'indian_states': INDIAN_STATES,
        'indian_banks': INDIAN_BANKS,
        'upi_apps': UPI_APPS,
        'vehicles': VehicleSerializer(vehicles, many=True).data,
        'bulk_offers': BulkOfferSerializer(offers, many=True).data,
        'tour_packages': TourPackageSerializer(packages, many=True).data,
        'reviews': CustomerReviewSerializer(reviews, many=True, context={'request': request}).data,
    })


@api_view(['POST'])
def api_calculate_quote(request):
    """Live fare & bulk offer calculation endpoint."""
    data = request.data
    vehicle_id = data.get('vehicle_id')
    if not vehicle_id:
        return Response({'error': 'vehicle_id is required.'}, status=status.HTTP_400_BAD_REQUEST)

    vehicle = get_object_or_404(Vehicle, id=vehicle_id)
    try:
        p_date = datetime.strptime(str(data.get('pickup_date')), '%Y-%m-%d').date()
        r_date = datetime.strptime(str(data.get('return_date') or data.get('pickup_date')), '%Y-%m-%d').date()
    except (ValueError, TypeError):
        return Response({'error': 'Valid pickup_date and return_date (YYYY-MM-DD) required.'}, status=status.HTTP_400_BAD_REQUEST)

    if r_date < p_date:
        return Response({'error': 'Return date cannot be before pickup date.'}, status=status.HTTP_400_BAD_REQUEST)

    quote = _compute_quote(
        vehicle=vehicle,
        pickup_date=p_date,
        return_date=r_date,
        estimated_km=_safe_int(data.get('estimated_km'), 300, minimum=100, maximum=50000),
        vehicle_count=_safe_int(data.get('vehicle_count'), 1, minimum=1, maximum=100),
        passengers=_safe_int(data.get('passengers'), 4, minimum=1, maximum=1000),
        promo_code=str(data.get('promo_code') or ''),
    )

    return Response({
        'days': quote['days'],
        'billable_km': quote['billable_km'],
        'base_amount': str(quote['base_amount']),
        'discount_amount': str(quote['discount_amount']),
        'gst_amount': str(quote['gst_amount']),
        'total_amount': str(quote['total_amount']),
        'applied_promo_code': quote['applied_offer'].promo_code if quote['applied_offer'] else '',
        'offer_message': quote['offer_message'],
    })


@api_view(['POST'])
def api_create_booking(request):
    """
    Validate booking + payment method details strictly, create Booking in SQLite,
    notify Travels via Email & SMS on submit, and either confirm COD or create Razorpay Order.
    """
    data = request.data
    errors = {}

    customer_name = str(data.get('customer_name', '')).strip()
    customer_email = str(data.get('customer_email', '')).strip()
    customer_phone_10 = _normalize_indian_mobile(data.get('customer_phone', ''))
    raw_whatsapp = str(data.get('customer_whatsapp', '')).strip()
    customer_whatsapp_10 = _normalize_indian_mobile(raw_whatsapp) if raw_whatsapp else customer_phone_10
    pickup_state = str(data.get('pickup_state', '')).strip()
    pickup_city = str(data.get('pickup_city', '')).strip()
    pickup_address = str(data.get('pickup_address', '')).strip()
    drop_state = str(data.get('drop_state', '')).strip()
    drop_city = str(data.get('drop_city', '')).strip()
    trip_type = str(data.get('trip_type', 'outstation')).strip()
    payment_method = str(data.get('payment_method', '')).strip().lower()

    if len(customer_name) < 2:
        errors['customer_name'] = 'Enter full customer name.'
    if not re.match(r'^[^@\s]+@[^@\s]+\.[^@\s]+$', customer_email):
        errors['customer_email'] = 'Enter a valid email address.'
    if not customer_phone_10:
        errors['customer_phone'] = 'Enter a valid 10-digit Indian mobile number.'
    if raw_whatsapp and not customer_whatsapp_10:
        errors['customer_whatsapp'] = 'Enter a valid 10-digit WhatsApp mobile number.'

    kyc_errors, clean_kyc_type, clean_kyc_num, clean_gst = _validate_kyc_and_gst(
        data.get('kyc_id_type', ''),
        data.get('kyc_id_number', ''),
        data.get('gst_number', ''),
    )
    errors.update(kyc_errors)
    if not pickup_state or not pickup_city:
        errors['pickup_city'] = 'Pickup state and city are required.'
    if len(pickup_address) < 6:
        errors['pickup_address'] = 'Enter pickup address or landmark.'
    if not drop_state or not drop_city:
        errors['drop_city'] = 'Drop state and city are required.'

    try:
        pickup_date = datetime.strptime(str(data.get('pickup_date')), '%Y-%m-%d').date()
        return_date = datetime.strptime(str(data.get('return_date') or data.get('pickup_date')), '%Y-%m-%d').date()
        if return_date < pickup_date:
            errors['return_date'] = 'Return date must be on or after pickup date.'
    except (ValueError, TypeError):
        errors['pickup_date'] = 'Select valid pickup and return dates.'
        pickup_date = date.today()
        return_date = date.today()

    vehicle = Vehicle.objects.filter(id=data.get('vehicle_id'), is_available=True).first()
    if not vehicle:
        errors['vehicle_id'] = 'Please select an available vehicle.'

    # Strict validation for selected payment method (NetBanking Bank details, UPI Phone/ID, Card, or COD)
    payment_valid, payment_errors, sanitized_payment_meta = validate_payment_payload(
        payment_method,
        data.get('payment_details') or {},
    )
    if not payment_valid:
        errors.update(payment_errors)

    if errors:
        return Response({'errors': errors}, status=status.HTTP_400_BAD_REQUEST)

    passengers = _safe_int(data.get('passengers'), 4, minimum=1, maximum=1000)
    vehicle_count = _safe_int(data.get('vehicle_count'), 1, minimum=1, maximum=100)
    estimated_km = _safe_int(data.get('estimated_km'), 300, minimum=100, maximum=50000)
    promo_code = str(data.get('promo_code') or '').strip().upper()
    tour_pkg = None
    if data.get('tour_package_id'):
        tour_pkg = TourPackage.objects.filter(id=data.get('tour_package_id')).first()

    quote = _compute_quote(
        vehicle=vehicle,
        pickup_date=pickup_date,
        return_date=return_date,
        estimated_km=estimated_km,
        vehicle_count=vehicle_count,
        passengers=passengers,
        promo_code=promo_code,
    )

    booking = Booking.objects.create(
        user=request.user if request.user.is_authenticated else None,
        customer_name=customer_name,
        customer_email=customer_email,
        customer_phone=f"+91-{customer_phone_10}",
        customer_whatsapp=f"+91-{customer_whatsapp_10}" if customer_whatsapp_10 else '',
        kyc_id_type=clean_kyc_type,
        kyc_id_number=clean_kyc_num,
        gst_number=clean_gst,
        trip_type=trip_type,
        pickup_state=pickup_state,
        pickup_city=pickup_city,
        pickup_address=pickup_address,
        drop_state=drop_state,
        drop_city=drop_city,
        pickup_date=pickup_date,
        return_date=return_date,
        passengers=passengers,
        vehicle_count=vehicle_count,
        estimated_km=estimated_km,
        special_requests=str(data.get('special_requests', '')).strip(),
        vehicle=vehicle,
        tour_package=tour_pkg,
        applied_offer=quote['applied_offer'],
        promo_code=quote['applied_offer'].promo_code if quote['applied_offer'] else '',
        base_amount=quote['base_amount'],
        discount_amount=quote['discount_amount'],
        gst_amount=quote['gst_amount'],
        total_amount=quote['total_amount'],
        payment_method=payment_method,
        payment_status='cod_confirmed' if payment_method == 'cod' else 'pending',
        payment_meta=sanitized_payment_meta,
    )

    # 1. Notify Travels (Email + SMS) immediately when booking is submitted
    submit_notifications = dispatch_travels_notifications(booking, 'booking_submitted')

    razorpay_order = None
    if payment_method == 'cod':
        # COD is immediately confirmed -> also send confirmation alert
        cod_notifications = dispatch_travels_notifications(booking, 'payment_completed')
        submit_notifications.extend(cod_notifications)
    else:
        razorpay_order = create_razorpay_order(booking)
        booking.razorpay_order_id = razorpay_order['order_id']
        booking.save(update_fields=['razorpay_order_id', 'updated_at'])
        _attach_sandbox_hint(razorpay_order)

    return Response({
        'booking': BookingSerializer(booking).data,
        'razorpay_order': razorpay_order,
        'notifications_triggered': submit_notifications,
    }, status=status.HTTP_201_CREATED)


@api_view(['POST'])
def api_verify_payment(request):
    """Verify Razorpay payment signature and notify Travels via Email & SMS on payment completion."""
    data = request.data
    booking_ref = str(data.get('booking_ref', '')).strip()
    order_id = str(data.get('razorpay_order_id', '')).strip()
    payment_id = str(data.get('razorpay_payment_id', '')).strip()
    signature = str(data.get('razorpay_signature', '')).strip()
    mode = str(data.get('mode', 'sandbox')).strip()

    booking = get_object_or_404(Booking, booking_ref=booking_ref)
    if booking.razorpay_order_id and order_id != booking.razorpay_order_id:
        return Response({'error': 'Razorpay order ID mismatch.'}, status=status.HTTP_400_BAD_REQUEST)

    if not verify_razorpay_payment(order_id, payment_id, signature, mode=mode):
        booking.payment_status = 'failed'
        booking.save(update_fields=['payment_status', 'updated_at'])
        return Response({'error': 'Razorpay payment signature verification failed.'}, status=status.HTTP_400_BAD_REQUEST)

    booking.payment_status = 'paid'
    booking.razorpay_payment_id = payment_id
    booking.razorpay_signature = signature
    booking.save(update_fields=['payment_status', 'razorpay_payment_id', 'razorpay_signature', 'updated_at'])

    # 2. Notify Travels (Email + SMS) on payment completion
    payment_notifications = []
    if not booking.travels_notified_on_payment:
        payment_notifications = dispatch_travels_notifications(booking, 'payment_completed')

    return Response({
        'verified': True,
        'booking': BookingSerializer(booking).data,
        'notifications_triggered': payment_notifications,
    })


@api_view(['GET'])
def api_booking_detail(request, booking_ref):
    booking = get_object_or_404(Booking, booking_ref=booking_ref)
    return Response(BookingSerializer(booking).data)


@api_view(['POST'])
def api_auth_register(request):
    """Register a new customer account with Phone, WhatsApp, Email & Password."""
    data = request.data
    errors = {}
    full_name = str(data.get('full_name', '')).strip()
    email = str(data.get('email', '')).strip().lower()
    phone_10 = _normalize_indian_mobile(data.get('phone', ''))
    raw_wa = str(data.get('whatsapp_number', '')).strip()
    wa_10 = _normalize_indian_mobile(raw_wa) if raw_wa else phone_10
    default_city = str(data.get('default_city', '')).strip()
    gst_num = str(data.get('gst_number', '')).strip().upper()
    password = str(data.get('password', '')).strip()

    if len(full_name) < 2:
        errors['full_name'] = 'Enter your full name.'
    if not re.match(r'^[^@\s]+@[^@\s]+\.[^@\s]+$', email):
        errors['email'] = 'Enter a valid email address.'
    elif User.objects.filter(email__iexact=email).exists():
        errors['email'] = 'An account with this email already exists. Please login.'
    if not phone_10:
        errors['phone'] = 'Enter a valid 10-digit Indian mobile number.'
    elif CustomerProfile.objects.filter(phone=f"+91-{phone_10}").exists():
        errors['phone'] = 'An account with this phone number already exists. Please login.'
    if raw_wa and not wa_10:
        errors['whatsapp_number'] = 'Enter a valid 10-digit WhatsApp number.'
    if gst_num and not re.match(r'^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$', gst_num):
        errors['gst_number'] = 'Enter a valid 15-character GSTIN.'
    if len(password) < 6:
        errors['password'] = 'Password must be at least 6 characters.'

    if errors:
        return Response({'errors': errors}, status=status.HTTP_400_BAD_REQUEST)

    username = f"guna_{phone_10}_{uuid.uuid4().hex[:4]}"
    user = User.objects.create_user(
        username=username,
        email=email,
        password=password,
        first_name=full_name,
    )
    formatted_phone = f"+91-{phone_10}"
    formatted_wa = f"+91-{wa_10}" if wa_10 else formatted_phone
    CustomerProfile.objects.create(
        user=user,
        phone=formatted_phone,
        whatsapp_number=formatted_wa,
        default_city=default_city,
        gst_number=gst_num,
    )

    # Link any prior guest bookings with matching email or phone
    Booking.objects.filter(
        user__isnull=True
    ).filter(
        Q(customer_email__iexact=email) | Q(customer_phone=formatted_phone)
    ).update(user=user)

    token, _ = Token.objects.get_or_create(user=user)
    login(request, user)
    return Response({
        'token': token.key,
        'user': _serialize_user_payload(user),
    }, status=status.HTTP_201_CREATED)


@api_view(['POST'])
def api_auth_login(request):
    """Login customer using Email or 10-digit Phone + Password."""
    data = request.data
    identifier = str(data.get('identifier', '')).strip()
    password = str(data.get('password', '')).strip()

    if not identifier or not password:
        return Response({'error': 'Email/Phone and password are required.'}, status=status.HTTP_400_BAD_REQUEST)

    user = None
    phone_10 = _normalize_indian_mobile(identifier)
    if '@' in identifier:
        user = User.objects.filter(email__iexact=identifier).first()
    elif phone_10:
        profile = CustomerProfile.objects.filter(phone=f"+91-{phone_10}").select_related('user').first()
        user = profile.user if profile else None
    else:
        user = User.objects.filter(username=identifier).first()

    if not user or not user.check_password(password):
        return Response({'error': 'Invalid email/phone or password.'}, status=status.HTTP_401_UNAUTHORIZED)

    token, _ = Token.objects.get_or_create(user=user)
    login(request, user)
    return Response({
        'token': token.key,
        'user': _serialize_user_payload(user),
    })


@api_view(['POST'])
def api_auth_logout(request):
    logout(request)
    return Response({'logged_out': True})


@api_view(['GET', 'PATCH'])
def api_auth_me(request):
    if not request.user.is_authenticated:
        return Response({'error': 'Authentication required.'}, status=status.HTTP_401_UNAUTHORIZED)

    if request.method == 'PATCH':
        profile = getattr(request.user, 'customer_profile', None)
        if profile:
            data = request.data
            if 'full_name' in data and str(data['full_name']).strip():
                request.user.first_name = str(data['full_name']).strip()
                request.user.save(update_fields=['first_name'])
            if 'whatsapp_number' in data:
                wa_10 = _normalize_indian_mobile(data['whatsapp_number'])
                if not wa_10:
                    return Response({'error': 'Enter valid 10-digit WhatsApp number.'}, status=status.HTTP_400_BAD_REQUEST)
                profile.whatsapp_number = f"+91-{wa_10}"
            if 'default_city' in data:
                profile.default_city = str(data['default_city']).strip()
            if 'gst_number' in data:
                gst = str(data['gst_number']).strip().upper()
                if gst and not re.match(r'^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$', gst):
                    return Response({'error': 'Enter a valid 15-character GSTIN.'}, status=status.HTTP_400_BAD_REQUEST)
                profile.gst_number = gst
            profile.save()

    return Response({'user': _serialize_user_payload(request.user)})


@api_view(['GET'])
def api_my_bookings(request):
    """Return all bookings belonging to the authenticated customer."""
    if not request.user.is_authenticated:
        return Response({'error': 'Please login to view your bookings.'}, status=status.HTTP_401_UNAUTHORIZED)

    profile = getattr(request.user, 'customer_profile', None)
    q = Q(user=request.user)
    if request.user.email:
        q |= Q(customer_email__iexact=request.user.email)
    if profile and profile.phone:
        q |= Q(customer_phone=profile.phone)

    bookings = Booking.objects.filter(q).distinct().select_related('vehicle')
    return Response({
        'user': _serialize_user_payload(request.user),
        'bookings': BookingSerializer(bookings, many=True).data,
    })


@api_view(['POST'])
def api_booking_lookup(request):
    """Allow any customer to track a booking by Booking Ref + 10-digit Mobile Number."""
    ref = str(request.data.get('booking_ref', '')).strip().upper()
    phone_10 = _normalize_indian_mobile(request.data.get('customer_phone', ''))
    if not ref or not phone_10:
        return Response({'error': 'Enter Booking Reference and 10-digit mobile number.'}, status=status.HTTP_400_BAD_REQUEST)

    booking = Booking.objects.filter(booking_ref__iexact=ref, customer_phone=f"+91-{phone_10}").first()
    if not booking:
        return Response({'error': 'No booking found matching that Reference and Mobile Number.'}, status=status.HTTP_404_NOT_FOUND)

    razorpay_order = None
    if booking.payment_status in ('pending', 'failed') and booking.payment_method != 'cod':
        razorpay_order = create_razorpay_order(booking)
        booking.razorpay_order_id = razorpay_order['order_id']
        booking.save(update_fields=['razorpay_order_id', 'updated_at'])
        _attach_sandbox_hint(razorpay_order)

    return Response({
        'booking': BookingSerializer(booking).data,
        'razorpay_order': razorpay_order,
    })


@api_view(['POST'])
def api_retry_booking_payment(request, booking_ref):
    """Create a fresh Razorpay order for a pending/failed booking belonging to the logged-in user."""
    if not request.user.is_authenticated:
        return Response({'error': 'Login required.'}, status=status.HTTP_401_UNAUTHORIZED)

    booking = get_object_or_404(Booking, booking_ref=booking_ref)
    profile = getattr(request.user, 'customer_profile', None)
    owns = (
        booking.user_id == request.user.id
        or (request.user.email and booking.customer_email.lower() == request.user.email.lower())
        or (profile and booking.customer_phone == profile.phone)
    )
    if not owns:
        return Response({'error': 'Not authorized for this booking.'}, status=status.HTTP_403_FORBIDDEN)
    if booking.payment_status == 'paid' or booking.payment_method == 'cod':
        return Response({'error': 'Booking is already confirmed or paid.'}, status=status.HTTP_400_BAD_REQUEST)

    razorpay_order = create_razorpay_order(booking)
    booking.razorpay_order_id = razorpay_order['order_id']
    booking.save(update_fields=['razorpay_order_id', 'updated_at'])
    _attach_sandbox_hint(razorpay_order)

    return Response({
        'booking': BookingSerializer(booking).data,
        'razorpay_order': razorpay_order,
    })


@api_view(['GET', 'POST'])
@parser_classes([MultiPartParser, FormParser, JSONParser])
def api_reviews(request):
    if request.method == 'GET':
        reviews = CustomerReview.objects.filter(is_approved=True)
        return Response(CustomerReviewSerializer(reviews, many=True, context={'request': request}).data)

    serializer = CustomerReviewSerializer(data=request.data, context={'request': request})
    if serializer.is_valid():
        review = serializer.save(is_approved=True)
        return Response(
            CustomerReviewSerializer(review, context={'request': request}).data,
            status=status.HTTP_201_CREATED,
        )
    return Response({'errors': serializer.errors}, status=status.HTTP_400_BAD_REQUEST)


@api_view(['GET'])
def api_notifications_feed(request):
    logs = NotificationLog.objects.all()[:40]
    return Response(NotificationLogSerializer(logs, many=True).data)


def download_mobile_app(request):
    """
    Redirect to external APK download URL (e.g. GitHub Releases) if configured,
    else serve the compiled APK if present in static/downloads/guna-travels.apk,
    otherwise serve a clean Android App Install Package / Guide bundle.
    """
    external_url = str(getattr(settings, 'ANDROID_APK_DOWNLOAD_URL', '')).strip()
    if external_url.startswith(('http://', 'https://')):
        return redirect(external_url)

    apk_path = settings.BASE_DIR / 'static' / 'downloads' / 'guna-travels.apk'
    if apk_path.exists():
        return FileResponse(open(apk_path, 'rb'), as_attachment=True, filename='Guna-Tour-Travels.apk')

    guide_text = (
        "GUNA TOUR & TRAVELS - ANDROID / MOBILE APP PACKAGE\n"
        "===================================================\n"
        "The React Native source project is located in the /mobile folder.\n"
        "To generate a signed Android APK and place it here automatically:\n"
        "1. cd mobile && npm install\n"
        "2. npx eas build -p android --profile preview\n"
        "3. Download the .apk file and save it as:\n"
        "   backend/static/downloads/guna-travels.apk\n"
        "Once saved, this download button automatically serves your live APK!\n"
    )
    response = HttpResponse(guide_text, content_type='text/plain; charset=utf-8')
    response['Content-Disposition'] = 'attachment; filename="Guna-Tour-Travels-App-Setup.txt"'
    return response
