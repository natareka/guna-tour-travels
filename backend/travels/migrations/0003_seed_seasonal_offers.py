"""Ensure seasonal promo codes (SCHOOL15, SUMMER12) exist in production/local DBs."""

from datetime import date, timedelta
from decimal import Decimal
from django.db import migrations


def seed_seasonal_offers(apps, schema_editor):
    BulkOffer = apps.get_model('travels', 'BulkOffer')
    seasonal_offers = [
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
            'is_active': True,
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
            'is_active': True,
        },
    ]
    for offer in seasonal_offers:
        BulkOffer.objects.get_or_create(promo_code=offer['promo_code'], defaults=offer)


class Migration(migrations.Migration):

    dependencies = [
        ('travels', '0002_booking_customer_whatsapp_booking_gst_number_and_more'),
    ]

    operations = [
        migrations.RunPython(seed_seasonal_offers, migrations.RunPython.noop),
    ]
