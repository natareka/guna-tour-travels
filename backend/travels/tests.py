"""Comprehensive automated tests for Guna Tour & Travels Booking."""

import hashlib
import hmac
import json
from datetime import date, timedelta
from unittest.mock import MagicMock, patch
from django.conf import settings
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from travels.models import Booking, CustomerReview, NotificationLog, Vehicle


@override_settings(
    RAZORPAY_KEY_ID='',
    RAZORPAY_KEY_SECRET='',
    EMAIL_HOST_PASSWORD='',
    SMS_PROVIDER='console',
)
class GunaTravelsEndToEndTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command('seed_guna_data')

    def setUp(self):
        self.client = APIClient()
        self.vehicle = Vehicle.objects.first()
        self.pickup_date = date.today().isoformat()
        self.return_date = (date.today() + timedelta(days=2)).isoformat()

    def test_home_and_bootstrap_and_app_download(self):
        home_res = self.client.get('/')
        self.assertEqual(home_res.status_code, 200)
        self.assertContains(home_res, 'Guna Tour &amp; Travels')
        self.assertContains(home_res, 'murugan-vel-logo.jpg')
        self.assertContains(home_res, 'season-devotional.jpg')
        self.assertContains(home_res, 'hero-banner.jpg')
        self.assertContains(home_res, 'app-mockup.jpg')

        boot_res = self.client.get('/api/bootstrap/')
        self.assertEqual(boot_res.status_code, 200)
        data = boot_res.json()
        bank_codes = [b['code'] for b in data['indian_banks']]
        self.assertIn('HDFC', bank_codes)
        self.assertIn('ICIC', bank_codes)
        self.assertIn('SBIN', bank_codes)
        self.assertGreaterEqual(len(data['vehicles']), 6)
        self.assertGreaterEqual(len(data['bulk_offers']), 6)
        self.assertEqual(len(data.get('seasonal_campaigns', [])), 4)

        dl_res = self.client.get('/api/app/download/')
        self.assertEqual(dl_res.status_code, 200)

    def test_bulk_quote_calculation(self):
        res = self.client.post('/api/quote/', {
            'vehicle_id': self.vehicle.id,
            'pickup_date': self.pickup_date,
            'return_date': self.return_date,
            'estimated_km': 600,
            'vehicle_count': 2,
            'passengers': 8,
            'promo_code': 'GUNABULK20',
        }, format='json')
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data['applied_promo_code'], 'GUNABULK20')
        self.assertGreater(float(data['discount_amount']), 0)
        self.assertGreater(float(data['total_amount']), 0)

    def test_netbanking_validation_blocks_invalid_icici_ifsc(self):
        res = self.client.post('/api/bookings/', {
            'trip_type': 'outstation',
            'vehicle_id': self.vehicle.id,
            'pickup_state': 'Tamil Nadu',
            'pickup_city': 'Chennai',
            'pickup_address': '12 Anna Salai, Chennai',
            'drop_state': 'Karnataka',
            'drop_city': 'Bengaluru',
            'pickup_date': self.pickup_date,
            'return_date': self.return_date,
            'vehicle_count': 1,
            'passengers': 4,
            'estimated_km': 350,
            'customer_name': 'Suresh Babu',
            'customer_phone': '9876543210',
            'customer_email': 'suresh@example.com',
            'payment_method': 'netbanking',
            'payment_details': {
                'bank_code': 'ICIC',
                'bank_customer_id': 'SURESH99',
                'account_holder_name': 'Suresh Babu',
                'account_number': '123456789012',
                'ifsc_code': 'HDFC0000123',  # Wrong bank prefix for ICICI!
                'bank_password': 'secret123',
                'bank_mobile': '9876543210',
            },
        }, format='json')
        self.assertEqual(res.status_code, 400)
        self.assertIn('ifsc_code', res.json()['errors'])

    def test_valid_icici_netbanking_and_razorpay_verify_triggers_travels_alerts(self):
        create_res = self.client.post('/api/bookings/', {
            'trip_type': 'outstation',
            'vehicle_id': self.vehicle.id,
            'pickup_state': 'Tamil Nadu',
            'pickup_city': 'Chennai',
            'pickup_address': '12 Anna Salai, Guindy, Chennai',
            'drop_state': 'Tamil Nadu',
            'drop_city': 'Madurai',
            'pickup_date': self.pickup_date,
            'return_date': self.return_date,
            'vehicle_count': 2,
            'passengers': 8,
            'estimated_km': 900,
            'promo_code': 'GUNABULK20',
            'customer_name': 'Meenakshi Sundaram',
            'customer_phone': '9876501234',
            'customer_email': 'meenakshi@example.com',
            'payment_method': 'netbanking',
            'payment_details': {
                'bank_code': 'ICIC',
                'bank_customer_id': 'MEENA1234',
                'account_holder_name': 'Meenakshi Sundaram',
                'account_number': '123456789012',
                'ifsc_code': 'ICIC0000456',
                'bank_password': 'MySecureBankPass1',
                'bank_mobile': '9876501234',
            },
        }, format='json')
        self.assertEqual(create_res.status_code, 201)
        payload = create_res.json()
        booking_ref = payload['booking']['booking_ref']
        order = payload['razorpay_order']

        # Submit alerts (Email + SMS) must exist
        self.assertEqual(
            NotificationLog.objects.filter(booking__booking_ref=booking_ref, trigger_event='booking_submitted').count(),
            2,
        )

        # Verify Razorpay Payment
        verify_res = self.client.post('/api/payments/verify/', {
            'booking_ref': booking_ref,
            'razorpay_order_id': order['order_id'],
            'razorpay_payment_id': order['sandbox_payment_id'],
            'razorpay_signature': order['sandbox_signature'],
            'mode': 'sandbox',
        }, format='json')
        self.assertEqual(verify_res.status_code, 200)
        self.assertTrue(verify_res.json()['verified'])

        booking = Booking.objects.get(booking_ref=booking_ref)
        self.assertEqual(booking.payment_status, 'paid')
        self.assertTrue(booking.travels_notified_on_submit)
        self.assertTrue(booking.travels_notified_on_payment)
        self.assertEqual(booking.notifications.count(), 4)  # 2 on submit + 2 on payment

    def test_phonepe_upi_and_cod_flows(self):
        # PhonePe UPI
        upi_res = self.client.post('/api/bookings/', {
            'trip_type': 'outstation',
            'vehicle_id': self.vehicle.id,
            'pickup_state': 'Kerala',
            'pickup_city': 'Kochi',
            'pickup_address': 'MG Road Metro Pillar 12, Kochi',
            'drop_state': 'Kerala',
            'drop_city': 'Munnar',
            'pickup_date': self.pickup_date,
            'return_date': self.return_date,
            'customer_name': 'Anand Raj',
            'customer_phone': '9840012345',
            'customer_email': 'anand@example.com',
            'payment_method': 'upi',
            'payment_details': {
                'upi_app': 'phonepe',
                'upi_phone': '9840012345',
                'upi_id': '9840012345@ybl',
            },
        }, format='json')
        self.assertEqual(upi_res.status_code, 201)

        # COD
        cod_res = self.client.post('/api/bookings/', {
            'trip_type': 'local',
            'vehicle_id': self.vehicle.id,
            'pickup_state': 'Maharashtra',
            'pickup_city': 'Mumbai',
            'pickup_address': 'Bandra West Linking Road, Mumbai',
            'drop_state': 'Maharashtra',
            'drop_city': 'Pune',
            'pickup_date': self.pickup_date,
            'return_date': self.return_date,
            'customer_name': 'Vikram Desai',
            'customer_phone': '9820012345',
            'customer_email': 'vikram@example.com',
            'payment_method': 'cod',
            'payment_details': {
                'cod_address': 'Flat 402, Sea Breeze Apt, Bandra West',
                'cod_id_type': 'Aadhaar Last 4',
                'cod_id_number': '8492',
                'cod_alt_phone': '9820099999',
                'cod_confirmed': True,
            },
        }, format='json')
        self.assertEqual(cod_res.status_code, 201)
        self.assertEqual(cod_res.json()['booking']['payment_status'], 'cod_confirmed')

    def test_upi_validation_and_card_luhn_and_expiry(self):
        bad_upi = self.client.post('/api/bookings/', {
            'trip_type': 'outstation',
            'vehicle_id': self.vehicle.id,
            'pickup_state': 'Tamil Nadu',
            'pickup_city': 'Chennai',
            'pickup_address': '12 Anna Salai, Chennai',
            'drop_state': 'Tamil Nadu',
            'drop_city': 'Coimbatore',
            'pickup_date': self.pickup_date,
            'return_date': self.return_date,
            'customer_name': 'Ravi Kumar',
            'customer_phone': '9840011223',
            'customer_email': 'ravi@example.com',
            'payment_method': 'upi',
            'payment_details': {
                'upi_app': 'gpay',
                'upi_phone': '12345',  # Invalid phone
                'upi_id': 'badupi',    # Invalid UPI ID
            },
        }, format='json')
        self.assertEqual(bad_upi.status_code, 400)
        self.assertIn('upi_phone', bad_upi.json()['errors'])
        self.assertIn('upi_id', bad_upi.json()['errors'])

        bad_card = self.client.post('/api/bookings/', {
            'trip_type': 'outstation',
            'vehicle_id': self.vehicle.id,
            'pickup_state': 'Tamil Nadu',
            'pickup_city': 'Chennai',
            'pickup_address': '12 Anna Salai, Chennai',
            'drop_state': 'Tamil Nadu',
            'drop_city': 'Coimbatore',
            'pickup_date': self.pickup_date,
            'return_date': self.return_date,
            'customer_name': 'Ravi Kumar',
            'customer_phone': '9840011223',
            'customer_email': 'ravi@example.com',
            'payment_method': 'card',
            'payment_details': {
                'card_number': '4111111111111112',  # Fails Luhn
                'card_holder': 'Ravi Kumar',
                'card_expiry': '01/20',             # Expired
                'card_cvv': '12',                   # Too short
            },
        }, format='json')
        self.assertEqual(bad_card.status_code, 400)
        self.assertIn('card_number', bad_card.json()['errors'])
        self.assertIn('card_expiry', bad_card.json()['errors'])
        self.assertIn('card_cvv', bad_card.json()['errors'])

        good_card = self.client.post('/api/bookings/', {
            'trip_type': 'outstation',
            'vehicle_id': self.vehicle.id,
            'pickup_state': 'Tamil Nadu',
            'pickup_city': 'Chennai',
            'pickup_address': '12 Anna Salai, Chennai',
            'drop_state': 'Tamil Nadu',
            'drop_city': 'Coimbatore',
            'pickup_date': self.pickup_date,
            'return_date': self.return_date,
            'customer_name': 'Ravi Kumar',
            'customer_phone': '9840011223',
            'customer_email': 'ravi@example.com',
            'payment_method': 'card',
            'payment_details': {
                'card_number': '4111111111111111',
                'card_holder': 'Ravi Kumar',
                'card_expiry': '12/30',
                'card_cvv': '123',
            },
        }, format='json')
        self.assertEqual(good_card.status_code, 201)
        order = good_card.json()['razorpay_order']
        verify = self.client.post('/api/payments/verify/', {
            'booking_ref': good_card.json()['booking']['booking_ref'],
            'razorpay_order_id': order['order_id'],
            'razorpay_payment_id': order['sandbox_payment_id'],
            'razorpay_signature': order['sandbox_signature'],
            'mode': 'sandbox',
        }, format='json')
        self.assertEqual(verify.status_code, 200)
        self.assertTrue(verify.json()['verified'])

    def test_whatsapp_kyc_gst_and_customer_auth_my_bookings(self):
        # 1. Invalid PAN & GSTIN should be rejected
        bad_kyc = self.client.post('/api/bookings/', {
            'trip_type': 'bulk',
            'vehicle_id': self.vehicle.id,
            'pickup_state': 'Tamil Nadu',
            'pickup_city': 'Chennai',
            'pickup_address': '12 Anna Salai, Chennai',
            'drop_state': 'Tamil Nadu',
            'drop_city': 'Trichy',
            'pickup_date': self.pickup_date,
            'return_date': self.return_date,
            'customer_name': 'Kiran Raj',
            'customer_phone': '9840055566',
            'customer_whatsapp': '9840055577',
            'customer_email': 'kiran@example.com',
            'kyc_id_type': 'PAN',
            'kyc_id_number': 'INVALID12',
            'gst_number': 'BADGST',
            'payment_method': 'upi',
            'payment_details': {
                'upi_app': 'phonepe',
                'upi_phone': '9840055566',
                'upi_id': '9840055566@ybl',
            },
        }, format='json')
        self.assertEqual(bad_kyc.status_code, 400)
        self.assertIn('kyc_id_number', bad_kyc.json()['errors'])
        self.assertIn('gst_number', bad_kyc.json()['errors'])

        # 2. Valid Aadhaar (masked) + GSTIN + WhatsApp booking before registration
        good_kyc = self.client.post('/api/bookings/', {
            'trip_type': 'bulk',
            'vehicle_id': self.vehicle.id,
            'pickup_state': 'Tamil Nadu',
            'pickup_city': 'Chennai',
            'pickup_address': '12 Anna Salai, Chennai',
            'drop_state': 'Tamil Nadu',
            'drop_city': 'Trichy',
            'pickup_date': self.pickup_date,
            'return_date': self.return_date,
            'customer_name': 'Kiran Raj',
            'customer_phone': '9840055566',
            'customer_whatsapp': '9840055577',
            'customer_email': 'kiran@example.com',
            'kyc_id_type': 'Aadhaar',
            'kyc_id_number': '123456789012',
            'gst_number': '33AABCU9603R1ZM',
            'payment_method': 'upi',
            'payment_details': {
                'upi_app': 'phonepe',
                'upi_phone': '9840055566',
                'upi_id': '9840055566@ybl',
            },
        }, format='json')
        self.assertEqual(good_kyc.status_code, 201)
        b_data = good_kyc.json()['booking']
        self.assertEqual(b_data['customer_whatsapp'], '+91-9840055577')
        self.assertEqual(b_data['kyc_id_number'], 'XXXX-XXXX-9012')
        self.assertEqual(b_data['gst_number'], '33AABCU9603R1ZM')

        # 3. Register customer -> auto-links prior booking & exposes /my-bookings/
        reg_res = self.client.post('/api/auth/register/', {
            'full_name': 'Kiran Raj',
            'email': 'kiran@example.com',
            'phone': '9840055566',
            'whatsapp_number': '9840055577',
            'gst_number': '33AABCU9603R1ZM',
            'password': 'Password123',
        }, format='json')
        self.assertEqual(reg_res.status_code, 201)
        token = reg_res.json()['token']

        # 4. My Bookings page HTML + API + Retry pending Razorpay payment
        page_res = self.client.get('/my-bookings/')
        self.assertEqual(page_res.status_code, 200)

        api_client = APIClient()
        api_client.credentials(HTTP_AUTHORIZATION=f'Token {token}')
        my_res = api_client.get('/api/my-bookings/')
        self.assertEqual(my_res.status_code, 200)
        self.assertEqual(len(my_res.json()['bookings']), 1)

        retry_res = api_client.post(f"/api/bookings/{b_data['booking_ref']}/retry-payment/")
        self.assertEqual(retry_res.status_code, 200)
        self.assertIn('order_id', retry_res.json()['razorpay_order'])

        # 5. Guest lookup by Booking Ref + Mobile
        lookup_res = self.client.post('/api/bookings/lookup/', {
            'booking_ref': b_data['booking_ref'],
            'customer_phone': '9840055566',
        }, format='json')
        self.assertEqual(lookup_res.status_code, 200)
        self.assertEqual(lookup_res.json()['booking']['booking_ref'], b_data['booking_ref'])

    def test_singapore_razorpay_key_routes_upi_and_netbanking_to_interactive_checkout(self):
        with override_settings(RAZORPAY_KEY_ID='rzp_test_sg_demo123', RAZORPAY_KEY_SECRET='secret123'):
            upi_res = self.client.post('/api/bookings/', {
                'trip_type': 'outstation',
                'vehicle_id': self.vehicle.id,
                'pickup_state': 'Tamil Nadu',
                'pickup_city': 'Chennai',
                'pickup_address': '12 Anna Salai, Chennai',
                'drop_state': 'Tamil Nadu',
                'drop_city': 'Salem',
                'pickup_date': self.pickup_date,
                'return_date': self.return_date,
                'customer_name': 'Senthil Nathan',
                'customer_phone': '9840077788',
                'customer_whatsapp': '9840077788',
                'customer_email': 'senthil@example.com',
                'payment_method': 'upi',
                'payment_details': {
                    'upi_app': 'gpay',
                    'upi_phone': '9840077788',
                    'upi_id': '9840077788@okicici',
                },
            }, format='json')
            self.assertEqual(upi_res.status_code, 201)
            self.assertEqual(upi_res.json()['razorpay_order']['mode'], 'sandbox')

    @patch('travels.notifications.requests.post')
    def test_brevo_xkeysib_email_dispatch(self, mock_post):
        mock_resp = MagicMock(ok=True, status_code=201)
        mock_post.return_value = mock_resp

        with override_settings(
            EMAIL_HOST_USER='rekamca7@gmail.com',
            EMAIL_HOST_PASSWORD='xkeysib-test-key-value',
        ):
            from travels.notifications import _send_email_message
            status_val, resp_msg = _send_email_message('rekamca7@gmail.com', 'Test Subject', 'Hello')
            self.assertEqual(status_val, 'sent')
            self.assertIn('Brevo API', resp_msg)
            mock_post.assert_called_once()
            _, kwargs = mock_post.call_args
            self.assertEqual(kwargs['json']['sender']['email'], 'rekamca7@gmail.com')

    def test_video_review_upload(self):
        fake_video = SimpleUploadedFile('trip_review.mp4', b'ftypmp42fakevideobytes', content_type='video/mp4')
        res = self.client.post('/api/reviews/', {
            'customer_name': 'Deepa Lakshmi',
            'city': 'Trichy',
            'route_taken': 'Trichy -> Kodaikanal',
            'rating': 5,
            'title': 'Smooth hill drive!',
            'comment': 'Loved the Innova Crysta and driver support.',
            'video': fake_video,
        }, format='multipart')
        self.assertEqual(res.status_code, 201)
        self.assertIsNotNone(res.json()['video_url'])
        self.assertTrue(CustomerReview.objects.filter(customer_name='Deepa Lakshmi').exists())

    def test_ai_trip_assistant_chennai_rameswaram_fallback_and_gunabulk20(self):
        res = self.client.post('/api/ai-trip-assistant/', {
            'prompt': 'Family trip from Chennai to Rameswaram for 12 people, 3 days',
            'language': 'en',
        }, format='json')
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data['trip']['pickup_city'], 'Chennai')
        self.assertEqual(data['trip']['drop_city'], 'Rameswaram')
        self.assertEqual(data['trip']['pickup_state'], 'Tamil Nadu')
        self.assertEqual(data['trip']['drop_state'], 'Tamil Nadu')
        self.assertEqual(data['trip']['days'], 3)
        self.assertEqual(data['trip']['passengers'], 12)
        self.assertGreaterEqual(data['primary_option']['total_seats'], 12)
        self.assertEqual(len(data['itinerary']), 3)
        # Bulk alternative must suggest 2x Innova Crysta unlocking GUNABULK20
        self.assertIsNotNone(data['bulk_alternative'])
        self.assertEqual(data['bulk_alternative']['promo_code'], 'GUNABULK20')
        self.assertGreaterEqual(data['bulk_alternative']['vehicle_count'], 2)
        self.assertGreater(float(data['bulk_alternative']['discount_amount']), 0)

    @patch('travels.llm_assistant.requests.post')
    def test_ai_trip_assistant_live_gemini_llm_grounding(self, mock_post):
        innova = Vehicle.objects.filter(name__icontains='Innova').first()
        llm_json = {
            'pickup_city': 'Chennai',
            'pickup_state': 'Tamil Nadu',
            'drop_city': 'Rameswaram',
            'drop_state': 'Tamil Nadu',
            'trip_type': 'bulk',
            'days': 3,
            'passengers': 12,
            'estimated_km': 1220,
            'recommended_vehicle_id': innova.id,
            'vehicle_count': 2,
            'promo_code': 'GUNABULK20',
            'summary': 'Book 2x Toyota Innova Crysta for 12 people and unlock FLAT 20% OFF with GUNABULK20.',
            'vehicle_reasoning': 'Two 7-seater Innovas seat 14 comfortably for family luggage.',
            'discount_reasoning': '2 vehicles for 3 days qualifies for GUNABULK20.',
            'itinerary': [
                {'day': 1, 'title': 'Chennai to Rameswaram', 'route': 'Chennai -> Trichy -> Pamban', 'highlights': 'Pamban Bridge sunset', 'approx_km': 560},
                {'day': 2, 'title': 'Temple & Dhanushkodi', 'route': 'Ramanathaswamy -> Dhanushkodi', 'highlights': '22 Theerthams & Ram Setu', 'approx_km': 100},
                {'day': 3, 'title': 'Return to Chennai', 'route': 'Rameswaram -> Madurai -> Chennai', 'highlights': 'Highway return drop', 'approx_km': 560},
            ],
            'travel_tips': ['Leave Chennai by 5 AM.'],
        }
        mock_resp = MagicMock()
        mock_resp.raise_for_status = MagicMock()
        mock_resp.json.return_value = {
            'candidates': [{'content': {'parts': [{'text': json.dumps(llm_json)}]}}]
        }
        mock_post.return_value = mock_resp

        with override_settings(
            LLM_PROVIDER='gemini',
            GEMINI_API_KEY='AIzaTestDummyKey123',
            GEMINI_MODEL='gemini-2.5-flash',
        ):
            res = self.client.post('/api/ai-trip-assistant/', {
                'prompt': 'Family trip from Chennai to Rameswaram for 12 people, 3 days',
                'language': 'en',
            }, format='json')

        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertTrue(data['llm_used'])
        self.assertEqual(data['provider'], 'gemini')
        self.assertEqual(data['primary_option']['promo_code'], 'GUNABULK20')
        self.assertEqual(data['primary_option']['vehicle_count'], 2)
        self.assertGreater(float(data['primary_option']['discount_amount']), 0)
        # Ensure live DB inventory context was grounded in the system prompt
        _, kwargs = mock_post.call_args
        sys_text = kwargs['json']['systemInstruction']['parts'][0]['text']
        self.assertIn('GUNABULK20', sys_text)
        self.assertIn('LIVE_INVENTORY_JSON', sys_text)

    @patch('travels.llm_assistant.requests.post', side_effect=RuntimeError('Simulated API timeout'))
    def test_ai_trip_assistant_validation_and_timeout_fallback(self, _mock_post):
        bad_res = self.client.post('/api/ai-trip-assistant/', {'prompt': 'hi'}, format='json')
        self.assertEqual(bad_res.status_code, 400)

        bad_date = self.client.post('/api/ai-trip-assistant/', {
            'prompt': 'Chennai to Ooty 4 days 6 people',
            'pickup_date': '26-12-2026',
        }, format='json')
        self.assertEqual(bad_date.status_code, 400)

        with override_settings(LLM_PROVIDER='gemini', GEMINI_API_KEY='AIzaTestDummyKey123'):
            res = self.client.post('/api/ai-trip-assistant/', {
                'prompt': 'பயணம் சென்னை முதல் ராமேஸ்வரம் 12 பேர் 3 நாட்கள்',
                'language': 'ta',
            }, format='json')
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertFalse(data['llm_used'])
        self.assertEqual(data['provider'], 'smart_fallback')
        self.assertIn('Gemini API fallback', data['fallback_reason'])
