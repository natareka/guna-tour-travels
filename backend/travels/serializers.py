"""DRF Serializers for Guna Tour & Travels Booking."""

from rest_framework import serializers
from .models import Booking, BulkOffer, CustomerProfile, CustomerReview, NotificationLog, TourPackage, Vehicle


class CustomerProfileSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(source='user.first_name', read_only=True)
    email = serializers.EmailField(source='user.email', read_only=True)

    class Meta:
        model = CustomerProfile
        fields = ['full_name', 'email', 'phone', 'whatsapp_number', 'default_city', 'gst_number']


class VehicleSerializer(serializers.ModelSerializer):
    features_list = serializers.SerializerMethodField()
    category_display = serializers.CharField(source='get_category_display', read_only=True)

    class Meta:
        model = Vehicle
        fields = [
            'id', 'name', 'category', 'category_display', 'seats', 'ac_type',
            'rate_per_km', 'base_day_rate', 'driver_allowance', 'image_url',
            'features', 'features_list', 'all_india_permit', 'is_available',
        ]

    def get_features_list(self, obj):
        return obj.feature_list()


class BulkOfferSerializer(serializers.ModelSerializer):
    is_valid_now = serializers.SerializerMethodField()

    class Meta:
        model = BulkOffer
        fields = [
            'id', 'title', 'promo_code', 'badge_text', 'discount_percent',
            'min_vehicles', 'min_days', 'min_passengers', 'valid_until',
            'description', 'is_active', 'is_valid_now',
        ]

    def get_is_valid_now(self, obj):
        return obj.is_currently_valid()


class TourPackageSerializer(serializers.ModelSerializer):
    class Meta:
        model = TourPackage
        fields = [
            'id', 'title', 'states_covered', 'duration_days',
            'starting_price', 'highlights', 'best_for', 'is_popular',
        ]


class CustomerReviewSerializer(serializers.ModelSerializer):
    video_url = serializers.SerializerMethodField()

    class Meta:
        model = CustomerReview
        fields = [
            'id', 'customer_name', 'city', 'route_taken', 'rating',
            'title', 'comment', 'video', 'video_url', 'created_at',
        ]
        extra_kwargs = {
            'video': {'write_only': True, 'required': False},
        }

    def get_video_url(self, obj):
        if not obj.video:
            return None
        request = self.context.get('request')
        url = obj.video.url
        return request.build_absolute_uri(url) if request else url

    def validate_video(self, value):
        if not value:
            return value
        allowed_ext = ('.mp4', '.webm', '.mov', '.m4v', '.avi')
        name_lower = value.name.lower()
        if not any(name_lower.endswith(ext) for ext in allowed_ext):
            raise serializers.ValidationError('Video must be MP4, WebM, MOV, or M4V format.')
        if value.size > 55 * 1024 * 1024:
            raise serializers.ValidationError('Video file must be under 55 MB.')
        return value


class NotificationLogSerializer(serializers.ModelSerializer):
    booking_ref = serializers.CharField(source='booking.booking_ref', read_only=True)

    class Meta:
        model = NotificationLog
        fields = [
            'id', 'booking_ref', 'channel', 'trigger_event', 'recipient',
            'subject', 'message_body', 'status', 'provider_response', 'created_at',
        ]


class BookingSerializer(serializers.ModelSerializer):
    vehicle_name = serializers.CharField(source='vehicle.name', read_only=True)
    payment_method_display = serializers.CharField(source='get_payment_method_display', read_only=True)
    payment_status_display = serializers.CharField(source='get_payment_status_display', read_only=True)
    notifications = NotificationLogSerializer(many=True, read_only=True)

    class Meta:
        model = Booking
        fields = [
            'id', 'booking_ref', 'customer_name', 'customer_email', 'customer_phone',
            'customer_whatsapp', 'kyc_id_type', 'kyc_id_number', 'gst_number',
            'trip_type', 'pickup_state', 'pickup_city', 'pickup_address',
            'drop_state', 'drop_city', 'pickup_date', 'return_date',
            'passengers', 'vehicle_count', 'estimated_km', 'special_requests',
            'vehicle', 'vehicle_name', 'tour_package', 'applied_offer', 'promo_code',
            'base_amount', 'discount_amount', 'gst_amount', 'total_amount',
            'payment_method', 'payment_method_display', 'payment_status', 'payment_status_display',
            'razorpay_order_id', 'razorpay_payment_id', 'payment_meta',
            'travels_notified_on_submit', 'travels_notified_on_payment',
            'notifications', 'created_at',
        ]
