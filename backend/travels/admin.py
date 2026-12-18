"""Django Admin configuration for Guna Tour & Travels Booking."""

from django.contrib import admin
from .models import Booking, BulkOffer, CustomerProfile, CustomerReview, NotificationLog, TourPackage, Vehicle


@admin.register(CustomerProfile)
class CustomerProfileAdmin(admin.ModelAdmin):
    list_display = ('user', 'phone', 'whatsapp_number', 'default_city', 'gst_number', 'created_at')
    search_fields = ('user__first_name', 'user__email', 'phone', 'whatsapp_number', 'gst_number')


@admin.register(Vehicle)
class VehicleAdmin(admin.ModelAdmin):
    list_display = ('name', 'category', 'seats', 'rate_per_km', 'base_day_rate', 'is_available')
    list_filter = ('category', 'is_available')
    search_fields = ('name', 'features')


@admin.register(BulkOffer)
class BulkOfferAdmin(admin.ModelAdmin):
    list_display = ('promo_code', 'title', 'discount_percent', 'min_vehicles', 'valid_until', 'is_active')
    list_filter = ('is_active',)
    search_fields = ('promo_code', 'title')


@admin.register(TourPackage)
class TourPackageAdmin(admin.ModelAdmin):
    list_display = ('title', 'states_covered', 'duration_days', 'starting_price', 'is_popular')
    list_filter = ('is_popular',)


@admin.register(Booking)
class BookingAdmin(admin.ModelAdmin):
    list_display = (
        'booking_ref', 'customer_name', 'customer_phone', 'customer_whatsapp',
        'kyc_id_type', 'gst_number', 'pickup_city', 'drop_city',
        'pickup_date', 'vehicle', 'total_amount', 'payment_method', 'payment_status',
        'travels_notified_on_submit', 'travels_notified_on_payment',
    )
    list_filter = ('payment_method', 'payment_status', 'trip_type', 'pickup_state', 'kyc_id_type')
    search_fields = (
        'booking_ref', 'customer_name', 'customer_phone', 'customer_whatsapp',
        'customer_email', 'gst_number', 'razorpay_payment_id',
    )
    readonly_fields = ('booking_ref', 'created_at', 'updated_at')


@admin.register(CustomerReview)
class CustomerReviewAdmin(admin.ModelAdmin):
    list_display = ('customer_name', 'city', 'rating', 'title', 'is_approved', 'created_at')
    list_filter = ('rating', 'is_approved')


@admin.register(NotificationLog)
class NotificationLogAdmin(admin.ModelAdmin):
    list_display = ('booking', 'channel', 'trigger_event', 'recipient', 'status', 'created_at')
    list_filter = ('channel', 'trigger_event', 'status')
    readonly_fields = ('created_at',)
