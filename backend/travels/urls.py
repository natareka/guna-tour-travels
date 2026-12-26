"""URL routes for Guna Tour & Travels Booking."""

from django.urls import path
from . import views

urlpatterns = [
    path('', views.home_page, name='home'),
    path('my-bookings/', views.my_bookings_page, name='my_bookings'),
    path('api/bootstrap/', views.api_bootstrap, name='api_bootstrap'),
    path('api/quote/', views.api_calculate_quote, name='api_quote'),
    path('api/bookings/', views.api_create_booking, name='api_create_booking'),
    path('api/bookings/lookup/', views.api_booking_lookup, name='api_booking_lookup'),
    path('api/bookings/<str:booking_ref>/', views.api_booking_detail, name='api_booking_detail'),
    path('api/bookings/<str:booking_ref>/retry-payment/', views.api_retry_booking_payment, name='api_retry_booking_payment'),
    path('api/payments/verify/', views.api_verify_payment, name='api_verify_payment'),
    path('api/auth/register/', views.api_auth_register, name='api_auth_register'),
    path('api/auth/login/', views.api_auth_login, name='api_auth_login'),
    path('api/auth/logout/', views.api_auth_logout, name='api_auth_logout'),
    path('api/auth/me/', views.api_auth_me, name='api_auth_me'),
    path('api/my-bookings/', views.api_my_bookings, name='api_my_bookings'),
    path('api/reviews/', views.api_reviews, name='api_reviews'),
    path('api/notifications/', views.api_notifications_feed, name='api_notifications_feed'),
    path('api/ai-trip-assistant/', views.api_ai_trip_assistant, name='api_ai_trip_assistant'),
    path('api/app/download/', views.download_mobile_app, name='download_mobile_app'),
]
