"""Seed initial All-India fleet, bulk offers, tour packages, and customer reviews."""

from datetime import date, timedelta
from decimal import Decimal
from django.core.management.base import BaseCommand
from travels.models import BulkOffer, CustomerReview, TourPackage, Vehicle


class Command(BaseCommand):
    help = 'Seed Guna Tour & Travels sample fleet, bulk offers, tour packages, and reviews'

    def handle(self, *args, **options):
        vehicles_data = [
            {
                'name': 'Swift Dzire / Etios Luxury Sedan',
                'category': 'sedan',
                'seats': 4,
                'ac_type': 'Dual-Zone Climate AC',
                'rate_per_km': Decimal('14.00'),
                'base_day_rate': Decimal('2800.00'),
                'driver_allowance': Decimal('400.00'),
                'image_url': '/static/images/vehicle-sedan.jpg',
                'features': 'All-India Permit, GPS Live Tracking, USB Fast Charging, Bottled Water, First-Aid Kit',
            },
            {
                'name': 'Toyota Innova Crysta Captain',
                'category': 'suv',
                'seats': 7,
                'ac_type': 'Rear Roof Vent AC',
                'rate_per_km': Decimal('21.00'),
                'base_day_rate': Decimal('4500.00'),
                'driver_allowance': Decimal('500.00'),
                'image_url': '/static/images/hero-banner.jpg',
                'features': 'Captain Leather Seats, All-India Permit, Ample Luggage Carrier, GPS Tracking, Highway Fastag',
            },
            {
                'name': 'Force Urbania 17-Seater Maharaja',
                'category': 'tempo',
                'seats': 17,
                'ac_type': 'Individual Louver AC',
                'rate_per_km': Decimal('34.00'),
                'base_day_rate': Decimal('7500.00'),
                'driver_allowance': Decimal('650.00'),
                'image_url': '/static/images/vehicle-tempo.jpg',
                'features': 'Pushback Maharaja Seats, LED Smart TV, Mood Lighting, Charging Ports, All-India Tourist Permit',
            },
            {
                'name': '21-Seater Luxury Tempo Traveller',
                'category': 'tempo',
                'seats': 21,
                'ac_type': 'Heavy-Duty AC',
                'rate_per_km': Decimal('38.00'),
                'base_day_rate': Decimal('8200.00'),
                'driver_allowance': Decimal('700.00'),
                'image_url': '/static/images/vehicle-tempo.jpg',
                'features': '2x1 Pushback Seating, Music System, Ice Box, Extra Luggage Boot, Experienced Highway Chauffeur',
            },
            {
                'name': 'Volvo 9600 Multi-Axle Luxury Coach',
                'category': 'bus',
                'seats': 45,
                'ac_type': 'Volvo Climate Control AC',
                'rate_per_km': Decimal('68.00'),
                'base_day_rate': Decimal('16500.00'),
                'driver_allowance': Decimal('1200.00'),
                'image_url': '/static/images/vehicle-volvo.jpg',
                'features': 'Air Suspension, Calf-Support Recliners, Wi-Fi, Washroom Option, Dual Chauffeur, All-India Permit',
            },
            {
                'name': 'Mercedes-Benz E-Class Executive',
                'category': 'luxury',
                'seats': 4,
                'ac_type': '4-Zone Luxury Climate',
                'rate_per_km': Decimal('65.00'),
                'base_day_rate': Decimal('14000.00'),
                'driver_allowance': Decimal('1000.00'),
                'image_url': '/static/images/vehicle-sedan.jpg',
                'features': 'VIP Uniformed Chauffeur, Panoramic Sunroof, Leather Lounge, Airport Concierge, Wi-Fi',
            },
        ]

        for v in vehicles_data:
            Vehicle.objects.update_or_create(name=v['name'], defaults=v)

        offers_data = [
            {
                'title': 'Royal Wedding & Family Bulk Fleet Deal',
                'promo_code': 'GUNABULK20',
                'badge_text': 'FLAT 20% OFF',
                'discount_percent': Decimal('20.00'),
                'min_vehicles': 2,
                'min_days': 2,
                'min_passengers': 6,
                'valid_until': date.today() + timedelta(days=180),
                'description': 'Book 2 or more vehicles for 2+ days for weddings, family reunions, or group tours across India and get instant 20% OFF!',
            },
            {
                'title': 'Corporate All-India Retreat Special',
                'promo_code': 'CORP15',
                'badge_text': '15% CORP SAVE',
                'discount_percent': Decimal('15.00'),
                'min_vehicles': 3,
                'min_days': 1,
                'min_passengers': 12,
                'valid_until': date.today() + timedelta(days=180),
                'description': 'GST invoice ready! Book 3+ Tempo Travellers or Coaches for corporate offsites anywhere in India.',
            },
            {
                'title': 'All-India Pilgrimage & Yatra Group Offer',
                'promo_code': 'YATRA18',
                'badge_text': '18% YATRA OFF',
                'discount_percent': Decimal('18.00'),
                'min_vehicles': 1,
                'min_days': 2,
                'min_passengers': 6,
                'valid_until': date.today() + timedelta(days=180),
                'description': 'Ideal for Sabarimala Ayyappan, Melmaruvathur Om Sakthi, Palani, Tirupati & Rameswaram yatras (2+ days, 6+ devotees).',
            },
            {
                'title': 'School & College Holiday Tour Special',
                'promo_code': 'SCHOOL15',
                'badge_text': '15% SCHOOL TRIP',
                'discount_percent': Decimal('15.00'),
                'min_vehicles': 1,
                'min_days': 1,
                'min_passengers': 10,
                'valid_until': date.today() + timedelta(days=365),
                'description': 'GPS-tracked AC buses & coaches for school picnics, college IV & educational tours (10+ students).',
            },
            {
                'title': 'Summer Holiday Hill-Station Family Deal',
                'promo_code': 'SUMMER12',
                'badge_text': '12% SUMMER OFF',
                'discount_percent': Decimal('12.00'),
                'min_vehicles': 1,
                'min_days': 2,
                'min_passengers': 4,
                'valid_until': date.today() + timedelta(days=365),
                'description': 'Cool summer escapes to Ooty, Kodaikanal, Munnar, Coorg, Wayanad & North India hills (2+ days).',
            },
            {
                'title': 'First-Time Pan-India Welcome Discount',
                'promo_code': 'INDIA10',
                'badge_text': '10% WELCOME',
                'discount_percent': Decimal('10.00'),
                'min_vehicles': 1,
                'min_days': 1,
                'min_passengers': 1,
                'valid_until': date.today() + timedelta(days=180),
                'description': 'Instant 10% discount on any single-day or outstation booking anywhere in India.',
            },
        ]

        for o in offers_data:
            BulkOffer.objects.get_or_create(promo_code=o['promo_code'], defaults=o)

        packages_data = [
            {
                'title': 'Grand South India Temple & Heritage Circuit',
                'states_covered': 'Tamil Nadu • Puducherry • Kerala',
                'duration_days': 7,
                'starting_price': Decimal('28500.00'),
                'highlights': 'Chennai, Mahabalipuram, Thanjavur, Madurai Meenakshi, Rameswaram & Kanyakumari sunrise.',
                'best_for': 'Families & Pilgrims',
            },
            {
                'title': 'Royal Golden Triangle Luxury Tour',
                'states_covered': 'Delhi NCR • Uttar Pradesh • Rajasthan',
                'duration_days': 5,
                'starting_price': Decimal('24900.00'),
                'highlights': 'Red Fort, Taj Mahal sunrise, Fatehpur Sikri, Jaipur Amber Fort & Hawa Mahal.',
                'best_for': 'Couples & Cultural Travelers',
            },
            {
                'title': 'Munnar, Alleppey & Kochi Backwater Escape',
                'states_covered': 'Kerala • Tamil Nadu',
                'duration_days': 4,
                'starting_price': Decimal('17800.00'),
                'highlights': 'Tea plantations, Eravikulam, Alleppey houseboat cruise & Fort Kochi heritage walk.',
                'best_for': 'Honeymoon & Family',
            },
            {
                'title': 'Himalayan Chardham & Kashmir Crown Yatra',
                'states_covered': 'Uttarakhand • Himachal • Jammu & Kashmir',
                'duration_days': 10,
                'starting_price': Decimal('46000.00'),
                'highlights': 'Haridwar Ganga Aarti, Rishikesh, Shimla-Manali or Srinagar Dal Lake Shikara.',
                'best_for': 'Group & Bulk Bookings',
            },
        ]

        for p in packages_data:
            TourPackage.objects.get_or_create(title=p['title'], defaults=p)

        reviews_data = [
            {
                'customer_name': 'Karthikeyan Sundaram',
                'city': 'Chennai, Tamil Nadu',
                'route_taken': 'Chennai → Madurai → Rameswaram → Kanyakumari',
                'rating': 5,
                'title': 'Booked 3 Innova Crystas for Wedding Family Trip!',
                'comment': 'Used GUNABULK20 and saved 20% immediately. Drivers were punctual, vehicles smelled fresh, and HDFC Razorpay checkout worked smoothly.',
            },
            {
                'customer_name': 'Priya Nair',
                'city': 'Bengaluru, Karnataka',
                'route_taken': 'Bengaluru → Ooty → Coorg',
                'rating': 5,
                'title': 'Clean Force Urbania & Instant GPay Confirmation',
                'comment': 'Paid using PhonePe UPI inside their Razorpay flow and got instant booking alert. Highly recommend Guna Tour & Travels for outstation trips.',
            },
            {
                'customer_name': 'Rajeshwar Sharma',
                'city': 'Jaipur, Rajasthan',
                'route_taken': 'Delhi → Agra → Jaipur → Udaipur',
                'rating': 5,
                'title': 'All-India Permit Volvo Coach for Corporate Offsite',
                'comment': 'We booked a 45-seater Volvo with CORP15 promo. Transparent billing, polite dual chauffeurs, and zero hidden charges.',
            },
        ]

        for r in reviews_data:
            CustomerReview.objects.get_or_create(customer_name=r['customer_name'], title=r['title'], defaults=r)

        self.stdout.write(self.style.SUCCESS('Successfully seeded Guna Tour & Travels database!'))
