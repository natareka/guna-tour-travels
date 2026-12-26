"""In-App LLM Trip Itinerary Assistant with live Django catalog grounding."""

from __future__ import annotations

import json
import logging
import re
from datetime import date, timedelta

import requests
from django.conf import settings

from .models import BulkOffer, TourPackage, Vehicle
from .payment_service import INDIAN_STATES
from .pricing import compute_quote

logger = logging.getLogger(__name__)

# City -> State lookup for accurate origin/destination grounding across India
CITY_STATE_MAP = {
    'chennai': 'Tamil Nadu',
    'madurai': 'Tamil Nadu',
    'rameswaram': 'Tamil Nadu',
    'rameshwaram': 'Tamil Nadu',
    'coimbatore': 'Tamil Nadu',
    'trichy': 'Tamil Nadu',
    'tiruchirappalli': 'Tamil Nadu',
    'salem': 'Tamil Nadu',
    'ooty': 'Tamil Nadu',
    'kodaikanal': 'Tamil Nadu',
    'kanyakumari': 'Tamil Nadu',
    'palani': 'Tamil Nadu',
    'tiruchendur': 'Tamil Nadu',
    'velankanni': 'Tamil Nadu',
    'melmaruvathur': 'Tamil Nadu',
    'thanjavur': 'Tamil Nadu',
    'pondicherry': 'Puducherry',
    'puducherry': 'Puducherry',
    'bengaluru': 'Karnataka',
    'bangalore': 'Karnataka',
    'mysuru': 'Karnataka',
    'mysore': 'Karnataka',
    'coorg': 'Karnataka',
    'mangalore': 'Karnataka',
    'kochi': 'Kerala',
    'cochin': 'Kerala',
    'munnar': 'Kerala',
    'alleppey': 'Kerala',
    'wayanad': 'Kerala',
    'sabarimala': 'Kerala',
    'thiruvananthapuram': 'Kerala',
    'trivandrum': 'Kerala',
    'tirupati': 'Andhra Pradesh',
    'visakhapatnam': 'Andhra Pradesh',
    'vijayawada': 'Andhra Pradesh',
    'hyderabad': 'Telangana',
    'mumbai': 'Maharashtra',
    'pune': 'Maharashtra',
    'shirdi': 'Maharashtra',
    'nashik': 'Maharashtra',
    'panaji': 'Goa',
    'goa': 'Goa',
    'delhi': 'Delhi',
    'new delhi': 'Delhi',
    'agra': 'Uttar Pradesh',
    'varanasi': 'Uttar Pradesh',
    'ayodhya': 'Uttar Pradesh',
    'jaipur': 'Rajasthan',
    'udaipur': 'Rajasthan',
    'jodhpur': 'Rajasthan',
    'haridwar': 'Uttarakhand',
    'rishikesh': 'Uttarakhand',
    'shimla': 'Himachal Pradesh',
    'manali': 'Himachal Pradesh',
    'srinagar': 'Jammu and Kashmir',
    'kashmir': 'Jammu and Kashmir',
    'kolkata': 'West Bengal',
    'darjeeling': 'West Bengal',
    'ahmedabad': 'Gujarat',
    'dwarka': 'Gujarat',
    'somnath': 'Gujarat',
}

# Tamil city name normalization for bilingual Tamil prompts
TAMIL_CITY_ALIASES = {
    'சென்னை': 'Chennai',
    'மதுரை': 'Madurai',
    'ராமேஸ்வரம்': 'Rameswaram',
    'இராமேஸ்வரம்': 'Rameswaram',
    'கோவை': 'Coimbatore',
    'கோயம்புத்தூர்': 'Coimbatore',
    'திருச்சி': 'Trichy',
    'ஊட்டி': 'Ooty',
    'கொடைக்கானல்': 'Kodaikanal',
    'கன்னியாகுமரி': 'Kanyakumari',
    'பழனி': 'Palani',
    'திருச்செந்தூர்': 'Tiruchendur',
    'திருப்பதி': 'Tirupati',
    'சபரிமலை': 'Sabarimala',
    'பெங்களூரு': 'Bengaluru',
    'மைசூர்': 'Mysuru',
    'மூணாறு': 'Munnar',
    'கோவா': 'Goa',
}

# Approximate one-way distances (km) between popular corridors
ROUTE_ONE_WAY_KM = {
    ('chennai', 'rameswaram'): 560,
    ('chennai', 'rameshwaram'): 560,
    ('chennai', 'madurai'): 465,
    ('chennai', 'ooty'): 555,
    ('chennai', 'kodaikanal'): 525,
    ('chennai', 'kanyakumari'): 705,
    ('chennai', 'tirupati'): 135,
    ('chennai', 'sabarimala'): 690,
    ('chennai', 'bengaluru'): 345,
    ('chennai', 'munnar'): 590,
    ('chennai', 'pondicherry'): 155,
    ('madurai', 'rameswaram'): 175,
    ('madurai', 'kodaikanal'): 120,
    ('madurai', 'coimbatore'): 215,
    ('bengaluru', 'ooty'): 275,
    ('bengaluru', 'mysuru'): 145,
    ('bengaluru', 'coorg'): 255,
    ('bengaluru', 'munnar'): 475,
    ('bengaluru', 'goa'): 560,
    ('coimbatore', 'ooty'): 85,
    ('coimbatore', 'munnar'): 160,
    ('kochi', 'munnar'): 130,
    ('kochi', 'sabarimala'): 165,
    ('delhi', 'jaipur'): 280,
    ('delhi', 'agra'): 230,
    ('mumbai', 'goa'): 585,
    ('mumbai', 'shirdi'): 245,
    ('mumbai', 'pune'): 150,
}


def resolve_llm_provider() -> str:
    """Determine which LLM backend is active based on settings."""
    configured = (getattr(settings, 'LLM_PROVIDER', 'auto') or 'auto').strip().lower()
    has_gemini = bool(getattr(settings, 'GEMINI_API_KEY', '').strip())
    has_openai = bool(getattr(settings, 'OPENAI_API_KEY', '').strip())

    if configured == 'gemini' and has_gemini:
        return 'gemini'
    if configured in ('openai', 'openai_compatible') and has_openai:
        return 'openai'
    if configured in ('local', 'fallback', 'smart_fallback'):
        return 'smart_fallback'
    if has_gemini:
        return 'gemini'
    if has_openai:
        return 'openai'
    return 'smart_fallback'


def is_llm_configured() -> bool:
    """Return True when a live external LLM API key (Gemini or OpenAI) is set."""
    return resolve_llm_provider() in ('gemini', 'openai')


def _build_catalog_context() -> tuple[list[Vehicle], list[BulkOffer], str]:
    """Serialize live database Vehicles, BulkOffers, and TourPackages for LLM prompt grounding."""
    vehicles = list(Vehicle.objects.filter(is_available=True).order_by('seats', 'rate_per_km'))
    offers = [o for o in BulkOffer.objects.filter(is_active=True) if o.is_currently_valid()]
    packages = list(TourPackage.objects.all()[:8])

    context_payload = {
        'vehicles': [
            {
                'id': v.id,
                'name': v.name,
                'category': v.category,
                'seats': v.seats,
                'rate_per_km_inr': str(v.rate_per_km),
                'base_day_rate_inr': str(v.base_day_rate),
                'driver_allowance_per_day_inr': str(v.driver_allowance),
            }
            for v in vehicles
        ],
        'bulk_offers': [
            {
                'promo_code': o.promo_code,
                'title': o.title,
                'discount_percent': str(o.discount_percent),
                'min_vehicles': o.min_vehicles,
                'min_days': o.min_days,
                'min_passengers': o.min_passengers,
                'description': o.description,
            }
            for o in offers
        ],
        'popular_packages': [
            {
                'title': p.title,
                'states_covered': p.states_covered,
                'duration_days': p.duration_days,
                'highlights': p.highlights,
            }
            for p in packages
        ],
    }
    return vehicles, offers, json.dumps(context_payload, ensure_ascii=False)


def _strip_json_fences(raw_text: str) -> dict:
    cleaned = (raw_text or '').strip()
    if cleaned.startswith('```'):
        cleaned = re.sub(r'^```(?:json)?\s*', '', cleaned, flags=re.IGNORECASE)
        cleaned = re.sub(r'\s*```$', '', cleaned)
    return json.loads(cleaned)


def _build_system_prompt(catalog_json: str, language: str) -> str:
    lang_note = 'Tamil (with English promo codes & place names clearly kept)' if language == 'ta' else 'English'
    return (
        'You are the AI Trip Itinerary Assistant for Guna Tour & Travels (All-India Fleet & Tour Operator). '
        'Given a traveler request, return ONLY a single valid JSON object grounded strictly in the live inventory below.\n'
        f'LIVE_INVENTORY_JSON:\n{catalog_json}\n\n'
        'RULES:\n'
        '1. Pick a real vehicle_id from LIVE_INVENTORY_JSON whose (seats * vehicle_count) >= passengers.\n'
        '2. Pick a real promo_code from bulk_offers ONLY when vehicle_count >= min_vehicles, days >= min_days, '
        'and passengers >= min_passengers. Note: GUNABULK20 gives FLAT 20% OFF when vehicle_count >= 2, days >= 2, passengers >= 6 '
        '(for example, 2x Toyota Innova Crysta for 10-14 people).\n'
        '3. If a single Tempo Traveller/Bus is ideal AND a 2-vehicle Innova bulk convoy also fits, explain why both work.\n'
        '4. Estimate realistic round-trip total km in India including local sightseeing.\n'
        '5. Produce exactly `days` day-by-day itinerary items.\n'
        f'6. Write human-readable text fields in {lang_note}.\n\n'
        'REQUIRED JSON SCHEMA:\n'
        '{\n'
        '  "pickup_city": "string",\n'
        '  "pickup_state": "string (valid Indian state/UT)",\n'
        '  "drop_city": "string",\n'
        '  "drop_state": "string (valid Indian state/UT)",\n'
        '  "trip_type": "outstation | bulk | package | local | airport",\n'
        '  "days": integer (1-20),\n'
        '  "passengers": integer (1-500),\n'
        '  "estimated_km": integer (100-20000),\n'
        '  "recommended_vehicle_id": integer,\n'
        '  "vehicle_count": integer (1-20),\n'
        '  "promo_code": "string or empty",\n'
        '  "summary": "2-sentence friendly recommendation mentioning vehicle & savings",\n'
        '  "vehicle_reasoning": "Why this vehicle & seat capacity fits cleanly",\n'
        '  "discount_reasoning": "How the promo code / GUNABULK20 applies",\n'
        '  "itinerary": [\n'
        '    {"day": 1, "title": "string", "route": "string", "highlights": "string", "approx_km": integer}\n'
        '  ],\n'
        '  "travel_tips": ["tip 1", "tip 2", "tip 3"]\n'
        '}'
    )


def _call_gemini_json(system_prompt: str, user_prompt: str) -> tuple[dict, str]:
    api_key = settings.GEMINI_API_KEY.strip()
    model = getattr(settings, 'GEMINI_MODEL', 'gemini-2.5-flash').strip() or 'gemini-2.5-flash'
    timeout = int(getattr(settings, 'LLM_TIMEOUT', 15))
    url = f'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent'

    resp = requests.post(
        url,
        params={'key': api_key},
        json={
            'systemInstruction': {'parts': [{'text': system_prompt}]},
            'contents': [{'role': 'user', 'parts': [{'text': user_prompt}]}],
            'generationConfig': {
                'temperature': 0.35,
                'responseMimeType': 'application/json',
            },
        },
        timeout=timeout,
    )
    resp.raise_for_status()
    data = resp.json()
    text = data['candidates'][0]['content']['parts'][0]['text']
    return _strip_json_fences(text), model


def _call_openai_compatible_json(system_prompt: str, user_prompt: str) -> tuple[dict, str]:
    api_key = settings.OPENAI_API_KEY.strip()
    model = getattr(settings, 'OPENAI_MODEL', 'gpt-4o-mini').strip() or 'gpt-4o-mini'
    base_url = getattr(settings, 'LLM_BASE_URL', 'https://api.openai.com/v1').rstrip('/')
    timeout = int(getattr(settings, 'LLM_TIMEOUT', 15))

    resp = requests.post(
        f'{base_url}/chat/completions',
        headers={
            'Authorization': f'Bearer {api_key}',
            'Content-Type': 'application/json',
        },
        json={
            'model': model,
            'temperature': 0.35,
            'response_format': {'type': 'json_object'},
            'messages': [
                {'role': 'system', 'content': system_prompt},
                {'role': 'user', 'content': user_prompt},
            ],
        },
        timeout=timeout,
    )
    resp.raise_for_status()
    data = resp.json()
    text = data['choices'][0]['message']['content']
    return _strip_json_fences(text), model


def _city_to_state(city: str, fallback_state: str = 'Tamil Nadu') -> str:
    clean = (city or '').strip().lower()
    if clean in CITY_STATE_MAP:
        return CITY_STATE_MAP[clean]
    for known_city, st in CITY_STATE_MAP.items():
        if known_city in clean:
            return st
    return fallback_state


def _estimate_distance_km(pickup_city: str, drop_city: str, days: int) -> int:
    c1 = (pickup_city or '').strip().lower()
    c2 = (drop_city or '').strip().lower()
    one_way = ROUTE_ONE_WAY_KM.get((c1, c2)) or ROUTE_ONE_WAY_KM.get((c2, c1))
    if one_way:
        local_sightseeing = max(60, days * 35)
        return max(250 * days, (one_way * 2) + local_sightseeing)
    return max(300, days * 320)


def _extract_route_and_counts(prompt_text: str) -> dict:
    """Parse origin, destination, passenger count, duration days, and trip intent from natural language."""
    raw = (prompt_text or '').strip()
    lower = raw.lower()

    # Days extraction
    days = 3
    m_days = re.search(r'(\d+)\s*(?:day|days|night|nights|நாள்|நாட்கள்)\b', lower)
    if m_days:
        days = max(1, min(20, int(m_days.group(1))))

    # Passengers extraction
    passengers = 4
    m_pax = re.search(
        r'(\d+)\s*(?:people|persons|pax|passengers|guests|members|devotees|students|adults|பேர்|நபர்கள்)\b',
        lower,
    )
    if m_pax:
        passengers = max(1, min(500, int(m_pax.group(1))))

    # Origin / destination extraction ("from X to Y")
    pickup_city = ''
    drop_city = ''
    m_route = re.search(
        r'\bfrom\s+([A-Za-z][A-Za-z\s]{1,28}?)\s+to\s+([A-Za-z][A-Za-z\s&]{1,35}?)(?=\s+(?:for|with|in|on|under|\d|,|$))',
        raw,
        flags=re.IGNORECASE,
    )
    if m_route:
        pickup_city = m_route.group(1).strip(' ,.')
        drop_city = m_route.group(2).strip(' ,.')
    else:
        mentioned = []
        for ta_name, en_name in TAMIL_CITY_ALIASES.items():
            if ta_name in raw and en_name not in mentioned:
                mentioned.append((raw.index(ta_name), en_name))
        for known in CITY_STATE_MAP:
            m_city = re.search(r'\b' + re.escape(known) + r'\b', lower)
            if m_city:
                en_title = known.title()
                if en_title not in [c for _, c in mentioned]:
                    mentioned.append((m_city.start(), en_title))
        mentioned.sort(key=lambda pair: pair[0])
        ordered_cities = [c for _, c in mentioned]
        if len(ordered_cities) >= 2:
            pickup_city, drop_city = ordered_cities[0], ordered_cities[1]
        elif len(ordered_cities) == 1:
            pickup_city = 'Chennai'
            drop_city = ordered_cities[0]

    pickup_city = pickup_city or 'Chennai'
    drop_city = drop_city or 'Madurai'
    pickup_state = _city_to_state(pickup_city, 'Tamil Nadu')
    drop_state = _city_to_state(drop_city, pickup_state)

    if any(k in lower for k in ('wedding', 'marriage', 'corporate', 'convoy', 'bulk')):
        trip_type = 'bulk'
    elif any(k in lower for k in ('temple', 'yatra', 'rameswaram', 'sabarimala', 'tirupati', 'package', 'pilgrimage')):
        trip_type = 'package'
    elif any(k in lower for k in ('airport', 'railway')):
        trip_type = 'airport'
    elif days == 1 and pickup_city.lower() == drop_city.lower():
        trip_type = 'local'
    else:
        trip_type = 'outstation'

    return {
        'pickup_city': pickup_city,
        'pickup_state': pickup_state,
        'drop_city': drop_city,
        'drop_state': drop_state,
        'days': days,
        'passengers': passengers,
        'trip_type': trip_type,
        'estimated_km': _estimate_distance_km(pickup_city, drop_city, days),
    }


def _default_day_by_day(pickup_city: str, drop_city: str, days: int, total_km: int, language: str) -> list[dict]:
    d_lower = drop_city.lower()
    per_day_km = max(120, total_km // max(1, days))

    if 'rameswaram' in d_lower or 'rameshwaram' in d_lower:
        if days == 3:
            if language == 'ta':
                return [
                    {
                        'day': 1,
                        'title': f'{pickup_city} புறப்பாடு & ராமேஸ்வரம் வருகை',
                        'route': f'{pickup_city} → திருச்சி / மதுரை → பாம்பன் பாலம் → ராமேஸ்வரம்',
                        'highlights': 'காலை புறப்பாடு, நெடுஞ்சாலை உணவு இடைவேளை, பாம்பன் பாலம் காட்சி & அக்னி தீர்த்தம் மாலை தரிசனம்.',
                        'approx_km': max(480, total_km // 2),
                    },
                    {
                        'day': 2,
                        'title': 'ராமேஸ்வரம் கோவில் தரிசனம் & தனுஷ்கோடி',
                        'route': 'ராமநாதசுவாமி கோவில் (22 தீர்த்தம்) → அப்துல் கலாம் நினைவகம் → தனுஷ்கோடி → ராமர் பாதம்',
                        'highlights': 'அதிகாலை ஸ்படிக லிங்க தரிசனம், 22 தீர்த்த நீராடல், தனுஷ்கோடி அரிசல்முனை கடற்கரை & கோதண்டராமர் கோவில்.',
                        'approx_km': 110,
                    },
                    {
                        'day': 3,
                        'title': f'{pickup_city} திரும்பும் பயணம்',
                        'route': f'ராமேஸ்வரம் → மதுரை மீனாட்சி அம்மன் தரிசனம் / திருச்சி → {pickup_city}',
                        'highlights': 'காலை சிற்றுண்டிக்குப் பின் புறப்பாடு, மதுரை வழியாக {pickup_city} பாதுகாப்பாக வந்து சேர்தல்.',
                        'approx_km': max(480, total_km - max(480, total_km // 2) - 110),
                    },
                ]
            return [
                {
                    'day': 1,
                    'title': f'Departure from {pickup_city} & Pamban Bridge Arrival',
                    'route': f'{pickup_city} → Trichy / Madurai Highway → Pamban Bridge → Rameswaram',
                    'highlights': 'Early morning pickup, comfortable highway breaks, scenic Pamban Bridge view & evening Agni Theertham visit.',
                    'approx_km': max(480, total_km // 2),
                },
                {
                    'day': 2,
                    'title': 'Ramanathaswamy Temple & Dhanushkodi Sightseeing',
                    'route': 'Ramanathaswamy Temple (22 Kunds) → Dr. APJ Abdul Kalam Memorial → Dhanushkodi → Ramar Padam',
                    'highlights': 'Morning Spatika Lingam darshan, holy 22-well bath, Ram Setu tip at Dhanushkodi & sunset viewpoint.',
                    'approx_km': 110,
                },
                {
                    'day': 3,
                    'title': f'Return Journey to {pickup_city}',
                    'route': f'Rameswaram → Madurai Meenakshi Temple / Highway Stop → {pickup_city}',
                    'highlights': f'Morning darshan & shopping, optional Madurai stopover, and smooth evening drop-off in {pickup_city}.',
                    'approx_km': max(480, total_km - max(480, total_km // 2) - 110),
                },
            ]

    itinerary = []
    for d in range(1, days + 1):
        if d == 1:
            itinerary.append({
                'day': d,
                'title': f'{pickup_city} to {drop_city} Departure' if language != 'ta' else f'{pickup_city} – {drop_city} புறப்பாடு',
                'route': f'{pickup_city} → {drop_city}',
                'highlights': (
                    'Doorstep pickup, highway comfort stops, hotel check-in & evening local exploration.'
                    if language != 'ta'
                    else 'வீட்டு வாசலில் பிக்அப், பாதுகாப்பான நெடுஞ்சாலை பயணம் & மாலை உள்ளூர் சுற்றிப்பார்த்தல்.'
                ),
                'approx_km': per_day_km,
            })
        elif d == days and days > 1:
            itinerary.append({
                'day': d,
                'title': f'{drop_city} to {pickup_city} Return' if language != 'ta' else f'{drop_city} – {pickup_city} திரும்புதல்',
                'route': f'{drop_city} → {pickup_city}',
                'highlights': (
                    f'Morning local sightseeing/shopping, highway return & evening drop-off at {pickup_city}.'
                    if language != 'ta'
                    else f'காலை சுற்றிப்பார்த்தல், மாலை {pickup_city} பாதுகாப்பான திரும்புதல்.'
                ),
                'approx_km': per_day_km,
            })
        else:
            itinerary.append({
                'day': d,
                'title': f'{drop_city} Full-Day Sightseeing (Day {d})' if language != 'ta' else f'{drop_city} முழு நாள் சுற்றுலா (நாள் {d})',
                'route': f'{drop_city} Local Circuit & Landmarks',
                'highlights': (
                    f'Full-day AC chauffeur tour covering major attractions, temples & viewpoints around {drop_city}.'
                    if language != 'ta'
                    else f'{drop_city} முக்கிய சுற்றுலா தலங்கள் & கோவில்கள் முழு நாள் AC சுற்றுலா.'
                ),
                'approx_km': 120,
            })
    return itinerary


def _pick_best_vehicle(vehicles: list[Vehicle], passengers: int, preferred_id: int | None = None) -> tuple[Vehicle, int]:
    """Pick the most suitable vehicle & count from DB so seats >= passengers."""
    if preferred_id:
        match = next((v for v in vehicles if v.id == preferred_id), None)
        if match:
            cnt = max(1, (passengers + match.seats - 1) // match.seats)
            return match, cnt

    single_fit = [v for v in vehicles if v.seats >= passengers]
    if single_fit:
        chosen = sorted(single_fit, key=lambda v: (v.seats, v.base_day_rate))[0]
        return chosen, 1

    largest = sorted(vehicles, key=lambda v: (-v.seats, v.base_day_rate))[0]
    cnt = max(1, (passengers + largest.seats - 1) // largest.seats)
    return largest, cnt


def _pick_eligible_offer(offers: list[BulkOffer], count: int, days: int, passengers: int, preferred_code: str = '') -> BulkOffer | None:
    if preferred_code:
        cand = next((o for o in offers if o.promo_code.upper() == preferred_code.upper()), None)
        if cand and count >= cand.min_vehicles and days >= cand.min_days and passengers >= cand.min_passengers:
            return cand
    eligible = [
        o for o in offers
        if count >= o.min_vehicles and days >= o.min_days and passengers >= o.min_passengers
    ]
    if not eligible:
        return None
    return sorted(eligible, key=lambda o: o.discount_percent, reverse=True)[0]


def _build_smart_fallback_plan(prompt_text: str, language: str, vehicles: list[Vehicle], offers: list[BulkOffer]) -> dict:
    parsed = _extract_route_and_counts(prompt_text)
    vehicle, v_count = _pick_best_vehicle(vehicles, parsed['passengers'])
    offer = _pick_eligible_offer(offers, v_count, parsed['days'], parsed['passengers'])
    promo_code = offer.promo_code if offer else ''

    # Check if 2x Innova Crysta unlocks GUNABULK20 for medium groups (6-14 pax, 2+ days)
    innova = next((v for v in vehicles if 'innova' in v.name.lower()), None)
    gunabulk = next((o for o in offers if o.promo_code == 'GUNABULK20'), None)
    has_gunabulk_alt = bool(innova and gunabulk and parsed['days'] >= 2 and 6 <= parsed['passengers'] <= 14)

    if language == 'ta':
        summary = (
            f"{parsed['passengers']} பயணிகளுக்கு {parsed['days']}-நாள் {parsed['pickup_city']} → {parsed['drop_city']} "
            f"பயணத்திற்கு {v_count}x {vehicle.name} ({vehicle.seats} இருக்கைகள்) சிறந்த தேர்வாகும்."
        )
        v_reason = f"{vehicle.name} ({vehicle.seats} இருக்கைகள், {vehicle.ac_type}) அனைத்துப் பயணிகளுக்கும் வசதியான இருக்கை மற்றும் லக்கேஜ் இடவசதி வழங்குகிறது."
        d_reason = (
            f"{promo_code} ({offer.discount_percent}% தள்ளுபடி) இந்தப் பயணத்திற்குப் பொருந்தும்."
            if offer
            else "சிறந்த தள்ளுபடிக்கு சலுகை குறியீடு சரிபார்க்கப்பட்டது."
        )
        if has_gunabulk_alt:
            d_reason += f" மேலும் 2x {innova.name} தேர்வு செய்தால் GUNABULK20 (FLAT 20% OFF) சலுகையையும் பெறலாம்."
        tips = [
            'பாம்பன் பாலம் & கோவில் அதிகாலை தரிசனத்திற்கு காலை 5:00 மணிக்குள் புறப்படவும்.',
            'நெடுஞ்சாலை டோல் (FASTag) மற்றும் பார்க்கிங் கட்டணங்களுக்கு தேவையான வசதிகள் வண்டியில் தயார்.',
            '2x Innova Crysta அல்லது 2+ வாகனங்களுக்கு GUNABULK20 மூலம் Flat 20% தள்ளுபடி கிடைக்கும்.',
        ]
    else:
        summary = (
            f"For {parsed['passengers']} travelers on a {parsed['days']}-day {parsed['pickup_city']} to {parsed['drop_city']} trip, "
            f"we recommend {v_count}x {vehicle.name} ({vehicle.seats} seats)"
            + (f" with {promo_code} ({offer.discount_percent}% OFF)." if offer else ".")
        )
        v_reason = (
            f"{vehicle.name} offers {vehicle.seats} comfortable seats with {vehicle.ac_type} and All-India Tourist Permit, "
            f"fitting all {parsed['passengers']} passengers + luggage easily."
        )
        d_reason = (
            f"{promo_code} applies {offer.discount_percent}% OFF ({offer.title})."
            if offer
            else "Standard transparent per-km & day billing applied."
        )
        if has_gunabulk_alt:
            d_reason += f" Want maximum 20% bulk savings? Switch to 2x {innova.name} (14 seats) to unlock GUNABULK20 (FLAT 20% OFF)!"
        tips = [
            'Start early (around 5:00 AM) to cover highway distance smoothly and catch temple/landmark timings.',
            'Share GSTIN or Aadhaar/PAN (optional) during checkout if you need a corporate invoice or permit check.',
            'Book 2+ vehicles (e.g., 2x Innova Crysta) for 2+ days with 6+ passengers to unlock GUNABULK20 (FLAT 20% OFF).',
        ]

    return {
        'pickup_city': parsed['pickup_city'],
        'pickup_state': parsed['pickup_state'],
        'drop_city': parsed['drop_city'],
        'drop_state': parsed['drop_state'],
        'trip_type': parsed['trip_type'],
        'days': parsed['days'],
        'passengers': parsed['passengers'],
        'estimated_km': parsed['estimated_km'],
        'recommended_vehicle_id': vehicle.id,
        'vehicle_count': v_count,
        'promo_code': promo_code,
        'summary': summary,
        'vehicle_reasoning': v_reason,
        'discount_reasoning': d_reason,
        'itinerary': _default_day_by_day(parsed['pickup_city'], parsed['drop_city'], parsed['days'], parsed['estimated_km'], language),
        'travel_tips': tips,
    }


def _ground_and_price_plan(
    raw_plan: dict,
    prompt_text: str,
    language: str,
    vehicles: list[Vehicle],
    offers: list[BulkOffer],
    pickup_date: date,
    provider_used: str,
    model_used: str,
    fallback_reason: str = '',
) -> dict:
    """Validate LLM output against real DB objects and compute exact INR quotes."""
    parsed_defaults = _extract_route_and_counts(prompt_text)

    pickup_city = str(raw_plan.get('pickup_city') or parsed_defaults['pickup_city']).strip()[:80]
    drop_city = str(raw_plan.get('drop_city') or parsed_defaults['drop_city']).strip()[:80]

    p_state = str(raw_plan.get('pickup_state') or '').strip()
    if p_state not in INDIAN_STATES:
        p_state = _city_to_state(pickup_city, parsed_defaults['pickup_state'])

    d_state = str(raw_plan.get('drop_state') or '').strip()
    if d_state not in INDIAN_STATES:
        d_state = _city_to_state(drop_city, parsed_defaults['drop_state'])

    try:
        days = max(1, min(20, int(raw_plan.get('days') or parsed_defaults['days'])))
    except (TypeError, ValueError):
        days = parsed_defaults['days']

    try:
        passengers = max(1, min(500, int(raw_plan.get('passengers') or parsed_defaults['passengers'])))
    except (TypeError, ValueError):
        passengers = parsed_defaults['passengers']

    try:
        estimated_km = max(100, min(20000, int(raw_plan.get('estimated_km') or parsed_defaults['estimated_km'])))
    except (TypeError, ValueError):
        estimated_km = parsed_defaults['estimated_km']
    estimated_km = max(estimated_km, days * 250)

    trip_type = str(raw_plan.get('trip_type') or parsed_defaults['trip_type']).strip().lower()
    if trip_type not in ('outstation', 'bulk', 'package', 'local', 'airport'):
        trip_type = parsed_defaults['trip_type']

    try:
        pref_vid = int(raw_plan.get('recommended_vehicle_id')) if raw_plan.get('recommended_vehicle_id') else None
    except (TypeError, ValueError):
        pref_vid = None

    vehicle, min_count_for_vehicle = _pick_best_vehicle(vehicles, passengers, pref_vid)
    try:
        requested_count = int(raw_plan.get('vehicle_count') or min_count_for_vehicle)
    except (TypeError, ValueError):
        requested_count = min_count_for_vehicle
    vehicle_count = max(min_count_for_vehicle, min(50, requested_count))

    raw_promo = str(raw_plan.get('promo_code') or '').strip().upper()
    offer = _pick_eligible_offer(offers, vehicle_count, days, passengers, raw_promo)
    promo_code = offer.promo_code if offer else ''

    return_date = pickup_date + timedelta(days=days - 1)
    quote = compute_quote(
        vehicle=vehicle,
        pickup_date=pickup_date,
        return_date=return_date,
        estimated_km=estimated_km,
        vehicle_count=vehicle_count,
        passengers=passengers,
        promo_code=promo_code,
    )

    primary_option = {
        'label': 'Recommended Primary Fleet' if language != 'ta' else 'பரிந்துரைக்கப்பட்ட முதன்மை வாகனம்',
        'vehicle_id': vehicle.id,
        'vehicle_name': vehicle.name,
        'seats_each': vehicle.seats,
        'total_seats': vehicle.seats * vehicle_count,
        'vehicle_count': vehicle_count,
        'trip_type': 'bulk' if vehicle_count >= 2 else trip_type,
        'promo_code': promo_code,
        'discount_percent': str(offer.discount_percent) if offer else '0',
        'base_amount': str(quote['base_amount']),
        'discount_amount': str(quote['discount_amount']),
        'gst_amount': str(quote['gst_amount']),
        'total_amount': str(quote['total_amount']),
        'offer_message': quote['offer_message'],
    }

    # Build a GUNABULK20 2x Innova Crysta comparison option whenever it fits the passenger count (<= 14) & days >= 2
    bulk_alternative = None
    innova = next((v for v in vehicles if 'innova' in v.name.lower()), None)
    gunabulk = next((o for o in offers if o.promo_code == 'GUNABULK20'), None)
    if innova and gunabulk and days >= gunabulk.min_days and passengers >= gunabulk.min_passengers:
        alt_count = max(gunabulk.min_vehicles, (passengers + innova.seats - 1) // innova.seats)
        if not (vehicle.id == innova.id and vehicle_count == alt_count):
            alt_quote = compute_quote(
                vehicle=innova,
                pickup_date=pickup_date,
                return_date=return_date,
                estimated_km=estimated_km,
                vehicle_count=alt_count,
                passengers=passengers,
                promo_code='GUNABULK20',
            )
            bulk_alternative = {
                'label': (
                    f'Bulk Convoy Option — Unlock GUNABULK20 ({gunabulk.discount_percent}% OFF)'
                    if language != 'ta'
                    else f'குழு சலுகை — GUNABULK20 ({gunabulk.discount_percent}% தள்ளுபடி)'
                ),
                'vehicle_id': innova.id,
                'vehicle_name': innova.name,
                'seats_each': innova.seats,
                'total_seats': innova.seats * alt_count,
                'vehicle_count': alt_count,
                'trip_type': 'bulk',
                'promo_code': 'GUNABULK20',
                'discount_percent': str(gunabulk.discount_percent),
                'base_amount': str(alt_quote['base_amount']),
                'discount_amount': str(alt_quote['discount_amount']),
                'gst_amount': str(alt_quote['gst_amount']),
                'total_amount': str(alt_quote['total_amount']),
                'offer_message': alt_quote['offer_message'],
            }

    itinerary_raw = raw_plan.get('itinerary')
    if not isinstance(itinerary_raw, list) or not itinerary_raw:
        itinerary = _default_day_by_day(pickup_city, drop_city, days, estimated_km, language)
    else:
        itinerary = []
        for idx, item in enumerate(itinerary_raw[:days], start=1):
            if not isinstance(item, dict):
                continue
            itinerary.append({
                'day': int(item.get('day') or idx),
                'title': str(item.get('title') or f'Day {idx}').strip(),
                'route': str(item.get('route') or f'{pickup_city} ↔ {drop_city}').strip(),
                'highlights': str(item.get('highlights') or '').strip(),
                'approx_km': int(item.get('approx_km') or (estimated_km // days)),
            })
        if not itinerary:
            itinerary = _default_day_by_day(pickup_city, drop_city, days, estimated_km, language)

    tips = raw_plan.get('travel_tips')
    if not isinstance(tips, list) or not tips:
        tips = ['Carry valid photo ID; All-India permit & GPS tracking included.']
    tips = [str(t).strip() for t in tips[:4] if str(t).strip()]

    return {
        'llm_used': provider_used in ('gemini', 'openai'),
        'provider': provider_used,
        'model': model_used,
        'fallback_reason': fallback_reason,
        'prompt': prompt_text,
        'language': language,
        'trip': {
            'pickup_city': pickup_city,
            'pickup_state': p_state,
            'drop_city': drop_city,
            'drop_state': d_state,
            'pickup_date': pickup_date.isoformat(),
            'return_date': return_date.isoformat(),
            'days': days,
            'passengers': passengers,
            'estimated_km': estimated_km,
            'billable_km': quote['billable_km'],
        },
        'summary': str(raw_plan.get('summary') or '').strip(),
        'vehicle_reasoning': str(raw_plan.get('vehicle_reasoning') or '').strip(),
        'discount_reasoning': str(raw_plan.get('discount_reasoning') or '').strip(),
        'primary_option': primary_option,
        'bulk_alternative': bulk_alternative,
        'itinerary': itinerary,
        'travel_tips': tips,
    }


def generate_ai_trip_plan(prompt_text: str, language: str = 'en', pickup_date: date | None = None) -> dict:
    """
    Generate a grounded AI Trip Itinerary & Vehicle recommendation.
    Uses Gemini / OpenAI with live DB catalog context when configured,
    and falls back cleanly to the deterministic smart planner otherwise.
    """
    clean_prompt = (prompt_text or '').strip()
    if len(clean_prompt) < 6:
        raise ValueError('Please describe your trip (e.g., "Family trip from Chennai to Rameswaram for 12 people, 3 days").')

    lang = 'ta' if str(language or '').strip().lower() == 'ta' else 'en'
    start_date = pickup_date or date.today()

    vehicles, offers, catalog_json = _build_catalog_context()
    if not vehicles:
        raise ValueError('Fleet inventory is empty. Please run seed_guna_data first.')

    provider = resolve_llm_provider()
    system_prompt = _build_system_prompt(catalog_json, lang)

    raw_plan = None
    used_provider = 'smart_fallback'
    used_model = 'guna-smart-planner-v1'
    fallback_reason = ''

    if provider == 'gemini':
        try:
            raw_plan, used_model = _call_gemini_json(system_prompt, clean_prompt)
            used_provider = 'gemini'
        except Exception as exc:
            logger.warning('Gemini LLM call failed, falling back cleanly: %s', exc)
            fallback_reason = f'Gemini API fallback: {exc}'
    elif provider == 'openai':
        try:
            raw_plan, used_model = _call_openai_compatible_json(system_prompt, clean_prompt)
            used_provider = 'openai'
        except Exception as exc:
            logger.warning('OpenAI LLM call failed, falling back cleanly: %s', exc)
            fallback_reason = f'OpenAI API fallback: {exc}'

    if not isinstance(raw_plan, dict):
        raw_plan = _build_smart_fallback_plan(clean_prompt, lang, vehicles, offers)

    return _ground_and_price_plan(
        raw_plan=raw_plan,
        prompt_text=clean_prompt,
        language=lang,
        vehicles=vehicles,
        offers=offers,
        pickup_date=start_date,
        provider_used=used_provider,
        model_used=used_model,
        fallback_reason=fallback_reason,
    )
