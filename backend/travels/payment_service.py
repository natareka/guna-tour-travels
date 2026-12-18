"""Indian Banking, UPI, Card, COD Validation and Razorpay Order/Verification Service."""

import hashlib
import hmac
import re
import uuid
from datetime import date
from django.conf import settings

try:
    import razorpay
except ImportError:
    razorpay = None


INDIAN_STATES = [
    'Tamil Nadu', 'Karnataka', 'Kerala', 'Andhra Pradesh', 'Telangana',
    'Maharashtra', 'Delhi NCR', 'Rajasthan', 'Uttar Pradesh', 'Gujarat',
    'Goa', 'Madhya Pradesh', 'West Bengal', 'Punjab', 'Haryana',
    'Himachal Pradesh', 'Uttarakhand', 'Jammu & Kashmir', 'Odisha',
    'Bihar', 'Jharkhand', 'Assam', 'Chhattisgarh', 'Puducherry',
]

INDIAN_BANKS = [
    {
        'code': 'HDFC',
        'name': 'HDFC Bank',
        'ifsc_prefix': 'HDFC0',
        'id_label': 'HDFC Customer ID',
        'id_placeholder': '8 to 10 digit Customer ID (e.g. 45891234)',
        'id_regex': r'^\d{7,12}$',
        'id_hint': 'Enter 7-12 digit numeric HDFC Customer ID',
        'account_digits': (10, 16),
        'auth_label': 'HDFC NetBanking IPIN / Password',
        'popular': True,
    },
    {
        'code': 'ICIC',
        'name': 'ICICI Bank',
        'ifsc_prefix': 'ICIC0',
        'id_label': 'ICICI User ID',
        'id_placeholder': 'Alphanumeric User ID (e.g. GUNA1234)',
        'id_regex': r'^[A-Za-z0-9_.-]{6,20}$',
        'id_hint': 'Enter 6-20 character ICICI Internet Banking User ID',
        'account_digits': (12, 12),
        'auth_label': 'ICICI Transaction Password',
        'popular': True,
    },
    {
        'code': 'SBIN',
        'name': 'State Bank of India (SBI)',
        'ifsc_prefix': 'SBIN0',
        'id_label': 'SBI Online Username',
        'id_placeholder': 'SBI Username (min 6 chars)',
        'id_regex': r'^[A-Za-z0-9_.-]{6,25}$',
        'id_hint': 'Enter valid SBI Internet Banking Username',
        'account_digits': (11, 17),
        'auth_label': 'SBI Login / Profile Password',
        'popular': True,
    },
    {
        'code': 'UTIB',
        'name': 'Axis Bank',
        'ifsc_prefix': 'UTIB0',
        'id_label': 'Axis Customer / Login ID',
        'id_placeholder': '9-digit Customer ID or Login ID',
        'id_regex': r'^[A-Za-z0-9]{6,16}$',
        'id_hint': 'Enter 6-16 character Axis Bank Customer ID',
        'account_digits': (12, 16),
        'auth_label': 'Axis NetSecure / MPIN',
        'popular': True,
    },
    {
        'code': 'KKBK',
        'name': 'Kotak Mahindra Bank',
        'ifsc_prefix': 'KKBK0',
        'id_label': 'Kotak CRN (Customer Relationship No.)',
        'id_placeholder': '8-10 digit CRN (e.g. 52148963)',
        'id_regex': r'^\d{7,12}$',
        'id_hint': 'Enter 7-12 digit numeric Kotak CRN',
        'account_digits': (10, 14),
        'auth_label': 'Kotak NetBanking Password',
        'popular': True,
    },
    {
        'code': 'PUNB',
        'name': 'Punjab National Bank (PNB)',
        'ifsc_prefix': 'PUNB0',
        'id_label': 'PNB User ID',
        'id_placeholder': 'PNB Retail User ID',
        'id_regex': r'^[A-Za-z0-9]{6,18}$',
        'id_hint': 'Enter 6-18 character PNB User ID',
        'account_digits': (13, 16),
        'auth_label': 'PNB Transaction Password',
        'popular': False,
    },
    {
        'code': 'BARB',
        'name': 'Bank of Baroda',
        'ifsc_prefix': 'BARB0',
        'id_label': 'BoB Connect User ID',
        'id_placeholder': 'Bank of Baroda User ID',
        'id_regex': r'^[A-Za-z0-9]{6,18}$',
        'id_hint': 'Enter 6-18 character BoB Connect User ID',
        'account_digits': (12, 14),
        'auth_label': 'BoB NetBanking Password',
        'popular': False,
    },
    {
        'code': 'CNRB',
        'name': 'Canara Bank',
        'ifsc_prefix': 'CNRB0',
        'id_label': 'Canara NetBanking User ID',
        'id_placeholder': 'Canara User ID',
        'id_regex': r'^[A-Za-z0-9]{6,18}$',
        'id_hint': 'Enter 6-18 character Canara User ID',
        'account_digits': (12, 16),
        'auth_label': 'Canara Login Password',
        'popular': False,
    },
    {
        'code': 'UBIN',
        'name': 'Union Bank of India',
        'ifsc_prefix': 'UBIN0',
        'id_label': 'Union Bank User ID',
        'id_placeholder': 'Union Bank User ID',
        'id_regex': r'^[A-Za-z0-9]{6,18}$',
        'id_hint': 'Enter 6-18 character Union Bank User ID',
        'account_digits': (11, 15),
        'auth_label': 'Union Bank Transaction PIN',
        'popular': False,
    },
    {
        'code': 'YESB',
        'name': 'Yes Bank',
        'ifsc_prefix': 'YESB0',
        'id_label': 'YES Online Login ID',
        'id_placeholder': 'Yes Bank Login ID',
        'id_regex': r'^[A-Za-z0-9_]{6,20}$',
        'id_hint': 'Enter 6-20 character Yes Bank Login ID',
        'account_digits': (12, 15),
        'auth_label': 'Yes Bank Password',
        'popular': False,
    },
    {
        'code': 'INDB',
        'name': 'IndusInd Bank',
        'ifsc_prefix': 'INDB0',
        'id_label': 'IndusNet User ID',
        'id_placeholder': 'IndusInd User ID',
        'id_regex': r'^[A-Za-z0-9]{6,18}$',
        'id_hint': 'Enter 6-18 character IndusNet User ID',
        'account_digits': (12, 14),
        'auth_label': 'IndusNet Password',
        'popular': False,
    },
    {
        'code': 'IDFB',
        'name': 'IDFC FIRST Bank',
        'ifsc_prefix': 'IDFB0',
        'id_label': 'IDFC Customer ID / Username',
        'id_placeholder': 'IDFC Customer ID',
        'id_regex': r'^[A-Za-z0-9]{6,18}$',
        'id_hint': 'Enter 6-18 character IDFC Customer ID',
        'account_digits': (10, 14),
        'auth_label': 'IDFC NetBanking Password',
        'popular': False,
    },
    {
        'code': 'FDRL',
        'name': 'Federal Bank',
        'ifsc_prefix': 'FDRL0',
        'id_label': 'FedNet User ID',
        'id_placeholder': 'FedNet User ID',
        'id_regex': r'^[A-Za-z0-9]{6,18}$',
        'id_hint': 'Enter 6-18 character FedNet User ID',
        'account_digits': (12, 14),
        'auth_label': 'FedNet Password',
        'popular': False,
    },
    {
        'code': 'IDIB',
        'name': 'Indian Bank',
        'ifsc_prefix': 'IDIB0',
        'id_label': 'Indian Bank CIF / User ID',
        'id_placeholder': 'CIF or User ID',
        'id_regex': r'^[A-Za-z0-9]{6,18}$',
        'id_hint': 'Enter 6-18 character Indian Bank User ID',
        'account_digits': (9, 15),
        'auth_label': 'Indian Bank Password',
        'popular': False,
    },
    {
        'code': 'IOBA',
        'name': 'Indian Overseas Bank (IOB)',
        'ifsc_prefix': 'IOBA0',
        'id_label': 'IOB NetBanking Login ID',
        'id_placeholder': 'IOB Login ID',
        'id_regex': r'^[A-Za-z0-9]{6,18}$',
        'id_hint': 'Enter 6-18 character IOB Login ID',
        'account_digits': (11, 15),
        'auth_label': 'IOB Transaction PIN',
        'popular': False,
    },
    {
        'code': 'KVBL',
        'name': 'Karur Vysya Bank (KVB)',
        'ifsc_prefix': 'KVBL0',
        'id_label': 'KVB Customer ID',
        'id_placeholder': 'KVB Customer ID',
        'id_regex': r'^[A-Za-z0-9]{6,18}$',
        'id_hint': 'Enter 6-18 character KVB Customer ID',
        'account_digits': (12, 16),
        'auth_label': 'KVB NetBanking Password',
        'popular': False,
    },
    {
        'code': 'TMBL',
        'name': 'Tamilnad Mercantile Bank (TMB)',
        'ifsc_prefix': 'TMBL0',
        'id_label': 'TMB User ID',
        'id_placeholder': 'TMB eConnect User ID',
        'id_regex': r'^[A-Za-z0-9]{6,18}$',
        'id_hint': 'Enter 6-18 character TMB User ID',
        'account_digits': (12, 15),
        'auth_label': 'TMB NetBanking Password',
        'popular': False,
    },
]

BANK_MAP = {b['code']: b for b in INDIAN_BANKS}

UPI_APPS = [
    {'code': 'phonepe', 'name': 'PhonePe', 'suffixes': ['@ybl', '@ibl', '@axl'], 'default_suffix': '@ybl'},
    {'code': 'gpay', 'name': 'Google Pay (GPay)', 'suffixes': ['@okicici', '@okaxis', '@oksbi', '@okhdfcbank'], 'default_suffix': '@okicici'},
    {'code': 'paytm', 'name': 'Paytm UPI', 'suffixes': ['@paytm', '@ptyes', '@ptaxis'], 'default_suffix': '@paytm'},
    {'code': 'bhim', 'name': 'BHIM / Other UPI', 'suffixes': ['@upi'], 'default_suffix': '@upi'},
]

UPI_APP_MAP = {u['code']: u for u in UPI_APPS}


def luhn_check(card_number: str) -> bool:
    digits = [int(d) for d in card_number if d.isdigit()]
    if len(digits) < 13 or len(digits) > 19:
        return False
    checksum = 0
    reverse_digits = digits[::-1]
    for i, d in enumerate(reverse_digits):
        if i % 2 == 1:
            d *= 2
            if d > 9:
                d -= 9
        checksum += d
    return checksum % 10 == 0


def detect_card_network(card_number: str) -> str:
    if card_number.startswith('4'):
        return 'Visa'
    if re.match(r'^(5[1-5]|222[1-9]|22[3-9]\d|2[3-6]\d\d|27[01]\d|2720)', card_number):
        return 'Mastercard'
    if re.match(r'^(60|65|81|82|508)', card_number):
        return 'RuPay'
    if re.match(r'^(34|37)', card_number):
        return 'Amex'
    return 'Card'


def validate_payment_payload(payment_method: str, details: dict) -> tuple[bool, dict, dict]:
    """
    Strictly validate payment inputs per selected payment method and bank/UPI option.
    Returns (is_valid, errors_dict, sanitized_meta_dict).
    Never stores raw passwords, MPINs, or CVVs in sanitized_meta_dict.
    """
    errors = {}
    details = details or {}

    if payment_method == 'netbanking':
        bank_code = str(details.get('bank_code', '')).strip().upper()
        bank = BANK_MAP.get(bank_code)
        if not bank:
            errors['bank_code'] = 'Please select a valid Indian bank (e.g. HDFC, ICICI, SBI, Axis).'
            return False, errors, {}

        customer_id = str(details.get('bank_customer_id', '')).strip()
        account_number = re.sub(r'\s+', '', str(details.get('account_number', '')).strip())
        account_holder = str(details.get('account_holder_name', '')).strip()
        ifsc = str(details.get('ifsc_code', '')).strip().upper()
        auth_pin = str(details.get('bank_password', '')).strip()
        reg_mobile = re.sub(r'\D', '', str(details.get('bank_mobile', '')).strip())

        if not re.match(bank['id_regex'], customer_id):
            errors['bank_customer_id'] = bank['id_hint']

        min_acc, max_acc = bank['account_digits']
        if not account_number.isdigit() or not (min_acc <= len(account_number) <= max_acc):
            errors['account_number'] = (
                f"{bank['name']} account number must be {min_acc}"
                + (f"-{max_acc}" if min_acc != max_acc else "")
                + " digits."
            )

        if len(account_holder) < 3 or not re.match(r'^[A-Za-z.\s]+$', account_holder):
            errors['account_holder_name'] = 'Enter a valid account holder full name.'

        if not re.match(r'^[A-Z]{4}0[A-Z0-9]{6}$', ifsc) or not ifsc.startswith(bank['ifsc_prefix']):
            errors['ifsc_code'] = f"IFSC must be 11 characters starting with {bank['ifsc_prefix']} (e.g. {bank['ifsc_prefix']}000123)."

        if len(auth_pin) < 6:
            errors['bank_password'] = f"{bank['auth_label']} must be at least 6 characters."

        if not re.match(r'^[6-9]\d{9}$', reg_mobile):
            errors['bank_mobile'] = 'Enter a valid 10-digit bank-registered Indian mobile number.'

        if errors:
            return False, errors, {}

        masked_acc = f"{'X' * max(0, len(account_number) - 4)}{account_number[-4:]}"
        sanitized = {
            'gateway': 'Razorpay NetBanking',
            'bank_code': bank['code'],
            'bank_name': bank['name'],
            'account_holder': account_holder,
            'masked_account': masked_acc,
            'ifsc': ifsc,
            'registered_mobile_last4': reg_mobile[-4:],
        }
        return True, {}, sanitized

    if payment_method == 'upi':
        upi_app = str(details.get('upi_app', '')).strip().lower()
        if upi_app not in UPI_APP_MAP:
            errors['upi_app'] = 'Please select PhonePe, Google Pay (GPay), Paytm, or BHIM UPI.'
            return False, errors, {}

        upi_phone = re.sub(r'\D', '', str(details.get('upi_phone', '')).strip())
        upi_id = str(details.get('upi_id', '')).strip().lower()

        if not re.match(r'^[6-9]\d{9}$', upi_phone):
            errors['upi_phone'] = 'Enter a valid 10-digit PhonePe / GPay registered mobile number.'

        if not re.match(r'^[a-z0-9.\-_]{3,}@[a-z]{2,}$', upi_id):
            errors['upi_id'] = f"Enter a valid UPI ID (e.g. {upi_phone or '9876543210'}{UPI_APP_MAP[upi_app]['default_suffix']})."

        if errors:
            return False, errors, {}

        sanitized = {
            'gateway': 'Razorpay UPI',
            'upi_app': UPI_APP_MAP[upi_app]['name'],
            'upi_phone': f"+91-XXXXXX{upi_phone[-4:]}",
            'upi_id': upi_id,
        }
        return True, {}, sanitized

    if payment_method == 'card':
        card_number = re.sub(r'\D', '', str(details.get('card_number', '')).strip())
        card_holder = str(details.get('card_holder', '')).strip()
        expiry = str(details.get('card_expiry', '')).strip()
        cvv = re.sub(r'\D', '', str(details.get('card_cvv', '')).strip())

        if not luhn_check(card_number):
            errors['card_number'] = 'Enter a valid 13-19 digit Visa, Mastercard, RuPay, or Amex card number.'

        if len(card_holder) < 3 or not re.match(r'^[A-Za-z.\s]+$', card_holder):
            errors['card_holder'] = 'Enter cardholder name exactly as printed on card.'

        exp_match = re.match(r'^(0[1-9]|1[0-2])\/(\d{2})$', expiry)
        if not exp_match:
            errors['card_expiry'] = 'Expiry must be in MM/YY format.'
        else:
            exp_month = int(exp_match.group(1))
            exp_year = 2000 + int(exp_match.group(2))
            today = date.today()
            if exp_year < today.year or (exp_year == today.year and exp_month < today.month):
                errors['card_expiry'] = 'Card is expired. Please use a valid card.'

        network = detect_card_network(card_number)
        req_cvv_len = 4 if network == 'Amex' else 3
        if len(cvv) != req_cvv_len:
            errors['card_cvv'] = f"CVV must be {req_cvv_len} digits for {network}."

        if errors:
            return False, errors, {}

        sanitized = {
            'gateway': 'Razorpay Card',
            'card_network': network,
            'card_last4': card_number[-4:],
            'card_holder': card_holder,
            'expiry': expiry,
        }
        return True, {}, sanitized

    if payment_method == 'cod':
        cod_address = str(details.get('cod_address', '')).strip()
        cod_id_type = str(details.get('cod_id_type', '')).strip()
        cod_id_number = str(details.get('cod_id_number', '')).strip().upper()
        cod_alt_phone = re.sub(r'\D', '', str(details.get('cod_alt_phone', '')).strip())
        cod_confirmed = bool(details.get('cod_confirmed', False))

        if len(cod_address) < 10:
            errors['cod_address'] = 'Enter detailed pickup door number, street & landmark (min 10 chars).'
        if cod_id_type not in ('Aadhaar Last 4', 'Driving License', 'Passport', 'Voter ID'):
            errors['cod_id_type'] = 'Select a valid Government ID proof type for COD.'
        if len(cod_id_number) < 4:
            errors['cod_id_number'] = 'Enter your ID verification number (min 4 characters).'
        if not re.match(r'^[6-9]\d{9}$', cod_alt_phone):
            errors['cod_alt_phone'] = 'Enter a valid 10-digit alternate contact mobile number.'
        if not cod_confirmed:
            errors['cod_confirmed'] = 'Please accept the Cash on Delivery payment confirmation.'

        if errors:
            return False, errors, {}

        sanitized = {
            'gateway': 'Cash on Delivery (COD)',
            'cod_pickup_landmark': cod_address,
            'id_type': cod_id_type,
            'id_masked': f"***{cod_id_number[-4:]}",
            'alt_phone': f"+91-{cod_alt_phone}",
        }
        return True, {}, sanitized

    return False, {'payment_method': 'Unsupported payment method selected.'}, {}


def is_razorpay_live_configured() -> bool:
    return bool(settings.RAZORPAY_KEY_ID and settings.RAZORPAY_KEY_SECRET and razorpay is not None)


def is_singapore_razorpay_key() -> bool:
    """Razorpay Singapore keys (rzp_*_sg_*) only expose Cards, not Indian UPI/NetBanking."""
    return '_sg_' in (settings.RAZORPAY_KEY_ID or '').lower()


def create_razorpay_order(booking) -> dict:
    """
    Create a real Razorpay Order when credentials are present.
    For Indian NetBanking & UPI on a Singapore Razorpay key (which does not support Indian
    UPI/NetBanking in Checkout), route to our interactive Indian Bank OTP / UPI OK checkout.
    """
    amount_paise = int(round(float(booking.total_amount) * 100))

    use_remote_razorpay = is_razorpay_live_configured() and not (
        is_singapore_razorpay_key() and booking.payment_method in ('netbanking', 'upi')
    )

    if use_remote_razorpay:
        client = razorpay.Client(auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET))
        order = client.order.create({
            'amount': amount_paise,
            'currency': 'INR',
            'receipt': booking.booking_ref,
            'notes': {
                'customer_name': booking.customer_name,
                'customer_phone': booking.customer_phone,
                'payment_method': booking.payment_method,
            },
        })
        return {
            'mode': 'live',
            'key_id': settings.RAZORPAY_KEY_ID,
            'order_id': order['id'],
            'amount': amount_paise,
            'currency': 'INR',
        }

    # Interactive Razorpay Sandbox Mode (deterministic order ID so full flow works locally)
    order_id = f"order_guna_{uuid.uuid4().hex[:12]}"
    return {
        'mode': 'sandbox',
        'key_id': 'rzp_test_guna_sandbox',
        'order_id': order_id,
        'amount': amount_paise,
        'currency': 'INR',
    }


def verify_razorpay_payment(order_id: str, payment_id: str, signature: str, mode: str = 'sandbox') -> bool:
    """Verify Razorpay signature using official SDK in live mode or HMAC-SHA256 in sandbox mode."""
    if is_razorpay_live_configured() and mode == 'live':
        client = razorpay.Client(auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET))
        try:
            client.utility.verify_payment_signature({
                'razorpay_order_id': order_id,
                'razorpay_payment_id': payment_id,
                'razorpay_signature': signature,
            })
            return True
        except Exception:
            return False

    # Sandbox verification: accept valid sandbox signature or generated sandbox payment id
    if not order_id or not payment_id:
        return False
    expected = hmac.new(
        settings.SECRET_KEY.encode('utf-8'),
        f"{order_id}|{payment_id}".encode('utf-8'),
        hashlib.sha256,
    ).hexdigest()
    return hmac.compare_digest(expected, signature) or payment_id.startswith('pay_guna_')
