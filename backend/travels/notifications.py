"""Email & SMS notification service for Guna Tour & Travels."""

import logging
import requests
from django.conf import settings
from django.core.mail import send_mail

from .models import NotificationLog

logger = logging.getLogger(__name__)


def _send_email_message(recipient: str, subject: str, body: str) -> tuple[str, str]:
    api_pw = (settings.EMAIL_HOST_PASSWORD or '').strip()
    sender_email = (settings.EMAIL_HOST_USER or '').strip()

    # Support Brevo API key (xkeysib-...) directly over HTTPS API
    if api_pw.startswith('xkeysib-'):
        from_email = sender_email or 'rekamca7@gmail.com'
        try:
            resp = requests.post(
                'https://api.brevo.com/v3/smtp/email',
                headers={
                    'api-key': api_pw,
                    'content-type': 'application/json',
                    'accept': 'application/json',
                },
                json={
                    'sender': {'name': settings.TRAVELS_NAME, 'email': from_email},
                    'to': [{'email': recipient}],
                    'subject': subject,
                    'textContent': body,
                },
                timeout=12,
            )
            if resp.ok:
                return 'sent', f"Brevo API delivered ({resp.status_code})"
            return 'failed', f"Brevo API error ({resp.status_code}): {resp.text[:300]}"
        except Exception as exc:
            logger.exception('Brevo email delivery failed')
            return 'failed', str(exc)

    # Standard SMTP (e.g., Gmail App Password) or console backend
    effective_from = settings.DEFAULT_FROM_EMAIL
    if sender_email and api_pw and 'gunatravels.in' in (effective_from or ''):
        effective_from = f"{settings.TRAVELS_NAME} <{sender_email}>"

    try:
        send_mail(
            subject=subject,
            message=body,
            from_email=effective_from,
            recipient_list=[recipient],
            fail_silently=False,
        )
        if sender_email and api_pw:
            return 'sent', 'SMTP email delivered'
        return 'simulated', 'Logged via Django console email backend (configure SMTP in .env for live inbox delivery)'
    except Exception as exc:
        logger.exception('Email delivery failed')
        return 'failed', str(exc)


def _send_sms_message(recipient_phone: str, message_body: str) -> tuple[str, str]:
    provider = settings.SMS_PROVIDER

    if provider == 'fast2sms' and settings.FAST2SMS_API_KEY:
        try:
            clean_num = ''.join(ch for ch in recipient_phone if ch.isdigit())[-10:]
            resp = requests.post(
                'https://www.fast2sms.com/dev/bulkV2',
                headers={'authorization': settings.FAST2SMS_API_KEY},
                json={
                    'route': 'q',
                    'message': message_body[:160],
                    'language': 'english',
                    'numbers': clean_num,
                },
                timeout=10,
            )
            if resp.ok:
                return 'sent', resp.text[:300]
            return 'failed', resp.text[:300]
        except Exception as exc:
            return 'failed', str(exc)

    if provider == 'twilio' and settings.TWILIO_ACCOUNT_SID and settings.TWILIO_AUTH_TOKEN:
        try:
            from twilio.rest import Client
            client = Client(settings.TWILIO_ACCOUNT_SID, settings.TWILIO_AUTH_TOKEN)
            msg = client.messages.create(
                body=message_body,
                from_=settings.TWILIO_FROM_NUMBER,
                to=recipient_phone,
            )
            return 'sent', f"Twilio SID: {msg.sid}"
        except Exception as exc:
            return 'failed', str(exc)

    # Local / Console SMS fallback
    print(f"\n[SMS -> {recipient_phone}] {message_body}\n")
    return 'simulated', 'Logged to console & DB (configure SMS_PROVIDER=fast2sms or twilio in .env for live SMS)'


def dispatch_travels_notifications(booking, trigger_event: str) -> list[dict]:
    """
    Send BOTH Email and SMS to the Travels owner email & phone number
    when a booking is submitted AND when payment is completed.
    """
    travels_email = settings.TRAVELS_NOTIFICATION_EMAIL
    travels_phone = settings.TRAVELS_NOTIFICATION_PHONE

    payment_summary = (
        f"Method: {booking.get_payment_method_display()} | "
        f"Status: {booking.get_payment_status_display()}"
    )
    if booking.razorpay_payment_id:
        payment_summary += f" | Razorpay Payment ID: {booking.razorpay_payment_id}"

    if trigger_event == 'booking_submitted':
        subject = f"[NEW BOOKING] {booking.booking_ref} - {booking.customer_name} ({booking.pickup_city} to {booking.drop_city})"
        sms_text = (
            f"Guna Travels NEW BOOKING {booking.booking_ref}: {booking.customer_name} ({booking.customer_phone}), "
            f"{booking.pickup_city}->{booking.drop_city} on {booking.pickup_date}, "
            f"{booking.vehicle.name} x{booking.vehicle_count}, Amt Rs.{booking.total_amount} ({booking.payment_method.upper()})."
        )
    else:
        subject = f"[PAYMENT COMPLETED] {booking.booking_ref} - Rs.{booking.total_amount} PAID"
        sms_text = (
            f"Guna Travels PAYMENT RECEIVED for {booking.booking_ref}: Rs.{booking.total_amount} "
            f"via {booking.payment_method.upper()} (ID: {booking.razorpay_payment_id or 'COD'}). "
            f"Customer: {booking.customer_name} ({booking.customer_phone})."
        )

    email_body = (
        f"Guna Tour & Travels - Automated Booking Alert ({trigger_event.replace('_', ' ').upper()})\n"
        f"====================================================================\n"
        f"Booking Reference : {booking.booking_ref}\n"
        f"Customer Name     : {booking.customer_name}\n"
        f"Customer Phone    : {booking.customer_phone}\n"
        f"WhatsApp Number   : {booking.customer_whatsapp or booking.customer_phone}\n"
        f"Customer Email    : {booking.customer_email}\n"
        f"KYC ID Proof      : {f'{booking.kyc_id_type} ({booking.kyc_id_number})' if booking.kyc_id_type else 'Not Provided'}\n"
        f"GSTIN (Invoice)   : {booking.gst_number or 'Not Provided'}\n"
        f"Trip Type         : {booking.get_trip_type_display()}\n"
        f"Route             : {booking.pickup_city}, {booking.pickup_state} -> {booking.drop_city}, {booking.drop_state}\n"
        f"Pickup Address    : {booking.pickup_address}\n"
        f"Dates             : {booking.pickup_date} to {booking.return_date}\n"
        f"Vehicle           : {booking.vehicle.name} x {booking.vehicle_count} ({booking.passengers} passengers)\n"
        f"Promo / Offer     : {booking.promo_code or 'None'}\n"
        f"Total Amount      : Rs. {booking.total_amount}\n"
        f"Payment Details   : {payment_summary}\n"
        f"Payment Meta      : {booking.payment_meta}\n"
        f"====================================================================\n"
    )

    results = []

    # 1. Email to Travels
    email_status, email_resp = _send_email_message(travels_email, subject, email_body)
    email_log = NotificationLog.objects.create(
        booking=booking,
        channel='email',
        trigger_event=trigger_event,
        recipient=travels_email,
        subject=subject,
        message_body=email_body,
        status=email_status,
        provider_response=email_resp,
    )
    results.append({'channel': 'email', 'recipient': travels_email, 'status': email_status, 'id': email_log.id})

    # Also send customer receipt copy on payment completion / COD confirmation
    if trigger_event == 'payment_completed' and booking.customer_email:
        _send_email_message(
            booking.customer_email,
            f"Booking Confirmed - {booking.booking_ref} | Guna Tour & Travels",
            email_body,
        )

    # 2. SMS to Travels
    sms_status, sms_resp = _send_sms_message(travels_phone, sms_text)
    sms_log = NotificationLog.objects.create(
        booking=booking,
        channel='sms',
        trigger_event=trigger_event,
        recipient=travels_phone,
        subject=trigger_event,
        message_body=sms_text,
        status=sms_status,
        provider_response=sms_resp,
    )
    results.append({'channel': 'sms', 'recipient': travels_phone, 'status': sms_status, 'id': sms_log.id})

    if trigger_event == 'booking_submitted':
        booking.travels_notified_on_submit = True
    elif trigger_event == 'payment_completed':
        booking.travels_notified_on_payment = True
    booking.save(update_fields=['travels_notified_on_submit', 'travels_notified_on_payment', 'updated_at'])

    return results
