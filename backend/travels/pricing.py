"""Shared fare, distance, and bulk-offer pricing logic for Guna Tour & Travels."""

from datetime import date
from decimal import Decimal, ROUND_HALF_UP

from .models import BulkOffer, Vehicle


def quantize_money(val: Decimal) -> Decimal:
    """Round currency values to 2 decimal places using standard half-up rounding."""
    return val.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)


def compute_quote(
    vehicle: Vehicle,
    pickup_date: date,
    return_date: date,
    estimated_km: int,
    vehicle_count: int,
    passengers: int,
    promo_code: str = '',
) -> dict:
    """Compute base fare, promo discount, 5% GST, and total payable amount."""
    days = max(1, (return_date - pickup_date).days + 1)
    km = max(100, int(estimated_km or 300))
    count = max(1, int(vehicle_count or 1))
    pax = max(1, int(passengers or 1))

    min_km_billable = days * 250
    billable_km = max(km, min_km_billable)
    distance_cost = Decimal(billable_km) * vehicle.rate_per_km
    day_floor = Decimal(days) * vehicle.base_day_rate
    per_vehicle_base = max(distance_cost, day_floor) + (Decimal(days) * vehicle.driver_allowance)
    base_amount = quantize_money(per_vehicle_base * Decimal(count))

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
            discount_amount = quantize_money(base_amount * (offer.discount_percent / Decimal('100')))
            offer_message = f"Applied {offer.promo_code} ({offer.discount_percent}% OFF)"
    else:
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
            discount_amount = quantize_money(base_amount * (auto_offer.discount_percent / Decimal('100')))
            offer_message = f"Auto Bulk Offer Applied: {auto_offer.promo_code} ({auto_offer.discount_percent}% OFF)"

    taxable = max(Decimal('0.00'), base_amount - discount_amount)
    gst_amount = quantize_money(taxable * Decimal('0.05'))
    total_amount = quantize_money(taxable + gst_amount)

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
