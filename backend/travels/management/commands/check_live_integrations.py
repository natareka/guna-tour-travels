"""Verify live Razorpay, SMTP Email, and SMS Gateway configuration from backend/.env."""

import smtplib
from django.conf import settings
from django.core.management.base import BaseCommand
from travels.payment_service import is_razorpay_live_configured


class Command(BaseCommand):
    help = 'Check whether live Razorpay, SMTP Email, and SMS Gateway keys in .env are ready'

    def add_arguments(self, parser):
        parser.add_argument(
            '--verify-smtp-login',
            action='store_true',
            help='Attempt an actual SMTP handshake & login using EMAIL_HOST_USER / EMAIL_HOST_PASSWORD',
        )

    def handle(self, *args, **options):
        self.stdout.write('=== Guna Tour & Travels: Live Integration Status ===')
        self.stdout.write(f"Travels Email : {settings.TRAVELS_NOTIFICATION_EMAIL}")
        self.stdout.write(f"Travels Phone : {settings.TRAVELS_NOTIFICATION_PHONE}")

        # 1. Razorpay
        if is_razorpay_live_configured():
            prefix = settings.RAZORPAY_KEY_ID[:11]
            self.stdout.write(self.style.SUCCESS(f"[OK] Razorpay LIVE/TEST SDK configured ({prefix}...)"))
            if '_sg_' in settings.RAZORPAY_KEY_ID.lower():
                self.stdout.write(
                    self.style.WARNING(
                        '[INFO] Singapore Razorpay key (_sg_) detected: Card uses Razorpay Checkout, '
                        'while Indian NetBanking & UPI automatically use the interactive Bank OTP / PhonePe-GPay checkout.'
                    )
                )
        else:
            self.stdout.write(self.style.WARNING('[SANDBOX] RAZORPAY_KEY_ID / SECRET not set -> running built-in sandbox mode'))

        # 2. Email (Brevo xkeysib- API or SMTP)
        if (settings.EMAIL_HOST_PASSWORD or '').startswith('xkeysib-'):
            self.stdout.write(
                self.style.SUCCESS(
                    f"[OK] Brevo Email API key (xkeysib-...) detected (sender: {settings.EMAIL_HOST_USER or 'set EMAIL_HOST_USER'})"
                )
            )
        elif settings.EMAIL_HOST_USER and settings.EMAIL_HOST_PASSWORD:
            self.stdout.write(self.style.SUCCESS(f"[OK] SMTP Email configured ({settings.EMAIL_HOST}:{settings.EMAIL_PORT} as {settings.EMAIL_HOST_USER})"))
            if options['verify_smtp_login']:
                try:
                    with smtplib.SMTP(settings.EMAIL_HOST, settings.EMAIL_PORT, timeout=10) as srv:
                        if settings.EMAIL_USE_TLS:
                            srv.starttls()
                        srv.login(settings.EMAIL_HOST_USER, settings.EMAIL_HOST_PASSWORD)
                    self.stdout.write(self.style.SUCCESS('[OK] SMTP login handshake succeeded!'))
                except Exception as exc:
                    self.stdout.write(self.style.ERROR(f'[FAIL] SMTP login failed: {exc}'))
        else:
            self.stdout.write(self.style.WARNING('[CONSOLE] EMAIL_HOST_USER / PASSWORD not set -> emails print to terminal'))

        # 3. SMS Gateway
        if settings.SMS_PROVIDER == 'fast2sms' and settings.FAST2SMS_API_KEY:
            self.stdout.write(self.style.SUCCESS('[OK] SMS Gateway configured: Fast2SMS'))
        elif settings.SMS_PROVIDER == 'twilio' and settings.TWILIO_ACCOUNT_SID and settings.TWILIO_AUTH_TOKEN:
            self.stdout.write(self.style.SUCCESS('[OK] SMS Gateway configured: Twilio'))
        else:
            self.stdout.write(self.style.WARNING('[CONSOLE] SMS_PROVIDER=console -> SMS alerts log to terminal & DB'))
