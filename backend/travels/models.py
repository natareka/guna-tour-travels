"""Database models for Guna Tour & Travels Booking."""

import uuid
from decimal import Decimal
from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.utils import timezone


class CustomerProfile(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='customer_profile'
    )
    phone = models.CharField(max_length=20, unique=True)
    whatsapp_number = models.CharField(max_length=20, blank=True)
    default_city = models.CharField(max_length=100, blank=True)
    gst_number = models.CharField(max_length=20, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.user.get_full_name() or self.user.username} ({self.phone})"


class Vehicle(models.Model):
    CATEGORY_CHOICES = [
        ('sedan', 'Luxury Sedan'),
        ('suv', 'Premium SUV / MUV'),
        ('tempo', 'Tempo Traveller'),
        ('bus', 'Luxury Tourist Bus'),
        ('luxury', 'Executive Chauffeur'),
    ]

    name = models.CharField(max_length=120)
    category = models.CharField(max_length=20, choices=CATEGORY_CHOICES)
    seats = models.PositiveIntegerField()
    ac_type = models.CharField(max_length=50, default='AC Luxury')
    rate_per_km = models.DecimalField(max_digits=8, decimal_places=2)
    base_day_rate = models.DecimalField(max_digits=10, decimal_places=2)
    driver_allowance = models.DecimalField(max_digits=8, decimal_places=2, default=Decimal('450.00'))
    image_url = models.CharField(max_length=300, blank=True)
    features = models.TextField(help_text='Comma-separated vehicle highlights')
    all_india_permit = models.BooleanField(default=True)
    is_available = models.BooleanField(default=True)

    class Meta:
        ordering = ['seats', 'rate_per_km']

    def __str__(self):
        return f"{self.name} ({self.seats} Seater)"

    def feature_list(self):
        return [f.strip() for f in self.features.split(',') if f.strip()]


class BulkOffer(models.Model):
    title = models.CharField(max_length=150)
    promo_code = models.CharField(max_length=30, unique=True)
    badge_text = models.CharField(max_length=40, default='SPECIAL OFFER')
    discount_percent = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('1.00')), MaxValueValidator(Decimal('60.00'))],
    )
    min_vehicles = models.PositiveIntegerField(default=1)
    min_days = models.PositiveIntegerField(default=1)
    min_passengers = models.PositiveIntegerField(default=1)
    valid_until = models.DateField()
    description = models.TextField()
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ['-discount_percent']

    def __str__(self):
        return f"{self.promo_code} - {self.discount_percent}% OFF"

    def is_currently_valid(self):
        return self.is_active and self.valid_until >= timezone.localdate()


class TourPackage(models.Model):
    title = models.CharField(max_length=150)
    states_covered = models.CharField(max_length=200)
    duration_days = models.PositiveIntegerField()
    starting_price = models.DecimalField(max_digits=10, decimal_places=2)
    highlights = models.TextField()
    best_for = models.CharField(max_length=100, default='Family & Group Tours')
    is_popular = models.BooleanField(default=True)

    class Meta:
        ordering = ['duration_days', 'starting_price']

    def __str__(self):
        return f"{self.title} ({self.duration_days} Days)"


class Booking(models.Model):
    TRIP_TYPE_CHOICES = [
        ('outstation', 'All-India Outstation'),
        ('local', 'Local City Package'),
        ('airport', 'Airport / Railway Transfer'),
        ('package', 'All-India Tour Package'),
        ('bulk', 'Bulk / Wedding / Corporate Fleet'),
    ]

    PAYMENT_METHOD_CHOICES = [
        ('netbanking', 'Razorpay Net Banking'),
        ('upi', 'Razorpay UPI (PhonePe / GPay / Paytm)'),
        ('card', 'Razorpay Credit / Debit Card'),
        ('cod', 'Cash on Delivery (Pay Driver)'),
    ]

    PAYMENT_STATUS_CHOICES = [
        ('pending', 'Pending Payment'),
        ('paid', 'Paid via Razorpay'),
        ('cod_confirmed', 'COD Confirmed'),
        ('failed', 'Payment Failed'),
    ]

    booking_ref = models.CharField(max_length=24, unique=True, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name='bookings'
    )
    customer_name = models.CharField(max_length=120)
    customer_email = models.EmailField()
    customer_phone = models.CharField(max_length=20)
    customer_whatsapp = models.CharField(max_length=20, blank=True)
    kyc_id_type = models.CharField(max_length=20, blank=True)
    kyc_id_number = models.CharField(max_length=32, blank=True)
    gst_number = models.CharField(max_length=20, blank=True)

    trip_type = models.CharField(max_length=20, choices=TRIP_TYPE_CHOICES, default='outstation')
    pickup_state = models.CharField(max_length=80)
    pickup_city = models.CharField(max_length=100)
    pickup_address = models.TextField()
    drop_state = models.CharField(max_length=80)
    drop_city = models.CharField(max_length=100)
    pickup_date = models.DateField()
    return_date = models.DateField()
    passengers = models.PositiveIntegerField(default=4)
    vehicle_count = models.PositiveIntegerField(default=1)
    estimated_km = models.PositiveIntegerField(default=300)
    special_requests = models.TextField(blank=True)

    vehicle = models.ForeignKey(Vehicle, on_delete=models.PROTECT, related_name='bookings')
    tour_package = models.ForeignKey(
        TourPackage, on_delete=models.SET_NULL, null=True, blank=True, related_name='bookings'
    )
    applied_offer = models.ForeignKey(
        BulkOffer, on_delete=models.SET_NULL, null=True, blank=True, related_name='bookings'
    )
    promo_code = models.CharField(max_length=30, blank=True)

    base_amount = models.DecimalField(max_digits=12, decimal_places=2)
    discount_amount = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal('0.00'))
    gst_amount = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal('0.00'))
    total_amount = models.DecimalField(max_digits=12, decimal_places=2)

    payment_method = models.CharField(max_length=20, choices=PAYMENT_METHOD_CHOICES)
    payment_status = models.CharField(max_length=20, choices=PAYMENT_STATUS_CHOICES, default='pending')
    razorpay_order_id = models.CharField(max_length=120, blank=True)
    razorpay_payment_id = models.CharField(max_length=120, blank=True)
    razorpay_signature = models.CharField(max_length=200, blank=True)
    payment_meta = models.JSONField(default=dict, blank=True)

    travels_notified_on_submit = models.BooleanField(default=False)
    travels_notified_on_payment = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    def save(self, *args, **kwargs):
        if not self.booking_ref:
            short = uuid.uuid4().hex[:6].upper()
            self.booking_ref = f"GUNA-{timezone.now().strftime('%y%m')}-{short}"
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.booking_ref} - {self.customer_name} (₹{self.total_amount})"


class CustomerReview(models.Model):
    customer_name = models.CharField(max_length=120)
    city = models.CharField(max_length=100)
    route_taken = models.CharField(max_length=150, blank=True)
    rating = models.PositiveSmallIntegerField(
        default=5, validators=[MinValueValidator(1), MaxValueValidator(5)]
    )
    title = models.CharField(max_length=150)
    comment = models.TextField()
    video = models.FileField(upload_to='review_videos/', null=True, blank=True)
    is_approved = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.customer_name} ({self.rating}★) - {self.title}"


class NotificationLog(models.Model):
    CHANNEL_CHOICES = [
        ('email', 'Email'),
        ('sms', 'SMS'),
    ]
    EVENT_CHOICES = [
        ('booking_submitted', 'Booking Submitted'),
        ('payment_completed', 'Payment Completed'),
    ]
    STATUS_CHOICES = [
        ('sent', 'Sent'),
        ('simulated', 'Logged / Simulated (Local Mode)'),
        ('failed', 'Failed'),
    ]

    booking = models.ForeignKey(Booking, on_delete=models.CASCADE, related_name='notifications')
    channel = models.CharField(max_length=10, choices=CHANNEL_CHOICES)
    trigger_event = models.CharField(max_length=30, choices=EVENT_CHOICES)
    recipient = models.CharField(max_length=160)
    subject = models.CharField(max_length=200, blank=True)
    message_body = models.TextField()
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='simulated')
    provider_response = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"[{self.channel.upper()}] {self.trigger_event} -> {self.recipient} ({self.status})"
