import base64
import hashlib
import ipaddress
import json
import re
import secrets
from datetime import timedelta, timezone as datetime_timezone
from decimal import Decimal
from urllib.error import URLError
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit
from urllib.request import Request, urlopen

from django.conf import settings
from django.core.exceptions import ImproperlyConfigured
from django.db import transaction
from django.utils import timezone

from .models import Payment


SANDBOX_BASE_URL = 'https://sandbox.safaricom.co.ke'

DEMO_SERVICES = (
    {
        'key': 'cad-review',
        'name': 'CAD Model Review',
        'description': 'A demonstration review of a mechanical CAD model.',
        'amount': Decimal('300.00'),
    },
    {
        'key': 'design-consultation',
        'name': 'Engineering Design Consultation',
        'description': 'A demonstration design consultation session.',
        'amount': Decimal('500.00'),
    },
    {
        'key': 'calculation-report',
        'name': 'Engineering Calculation Report',
        'description': 'A demonstration report for a saved engineering calculation.',
        'amount': Decimal('200.00'),
    },
)


class DarajaError(Exception):
    pass


def normalize_phone_number(value):
    if not isinstance(value, str) or not re.fullmatch(r'[+0-9()\s-]+', value):
        return None

    phone = ''.join(character for character in value if character.isdigit())
    if phone.startswith('0') and len(phone) == 10:
        phone = f'254{phone[1:]}'
    elif phone.startswith('7') or phone.startswith('1'):
        if len(phone) == 9:
            phone = f'254{phone}'

    if len(phone) != 12 or not phone.startswith(('2547', '2541')):
        return None
    return phone


def _validated_callback_url():
    callback_url = settings.MPESA_CALLBACK_URL
    parts = urlsplit(callback_url)
    if parts.scheme != 'https' or not parts.hostname:
        raise ImproperlyConfigured(
            'MPESA_CALLBACK_URL must be a public HTTPS URL.'
        )

    hostname = parts.hostname.lower()
    if hostname == 'localhost' or hostname.endswith(('.localhost', '.local')):
        raise ImproperlyConfigured(
            'MPESA_CALLBACK_URL must be publicly reachable, not localhost.'
        )
    try:
        address = ipaddress.ip_address(hostname)
    except ValueError:
        address = None
    if address and (
        address.is_private or address.is_loopback or address.is_link_local
    ):
        raise ImproperlyConfigured(
            'MPESA_CALLBACK_URL must use a public host.'
        )
    return parts


def _callback_url_with_token(token):
    parts = _validated_callback_url()
    query = [
        (key, value)
        for key, value in parse_qsl(parts.query, keep_blank_values=True)
        if key != 'token'
    ]
    query.append(('token', token))
    return urlunsplit((
        parts.scheme,
        parts.netloc,
        parts.path,
        urlencode(query),
        parts.fragment,
    ))


def _require_sandbox_configuration():
    if settings.MPESA_ENVIRONMENT != 'sandbox':
        raise ImproperlyConfigured(
            'MPESA_ENVIRONMENT must be set to sandbox. '
            'Live payment environments are not supported.'
        )
    required_settings = (
        ('MPESA_CONSUMER_KEY', settings.MPESA_CONSUMER_KEY),
        ('MPESA_CONSUMER_SECRET', settings.MPESA_CONSUMER_SECRET),
        ('MPESA_SHORTCODE', settings.MPESA_SHORTCODE),
        ('MPESA_PASSKEY', settings.MPESA_PASSKEY),
        ('MPESA_CALLBACK_URL', settings.MPESA_CALLBACK_URL),
    )
    missing_settings = [
        name for name, value in required_settings if not value
    ]
    if missing_settings:
        raise ImproperlyConfigured(
            'Missing Daraja sandbox settings: '
            + ', '.join(missing_settings)
            + '. Configure them in the backend .env before initiating a payment.'
        )
    if not settings.MPESA_SHORTCODE.isdigit():
        raise ImproperlyConfigured('MPESA_SHORTCODE must contain digits only.')


def _post_json(url, payload, headers):
    request = Request(
        url,
        data=json.dumps(payload).encode('utf-8'),
        headers={**headers, 'Content-Type': 'application/json'},
        method='POST',
    )
    try:
        with urlopen(request, timeout=15) as response:
            response_body = response.read()
    except (URLError, TimeoutError, OSError) as error:
        raise DarajaError('Daraja could not be reached.') from error

    try:
        data = json.loads(response_body)
    except (json.JSONDecodeError, UnicodeDecodeError) as error:
        raise DarajaError('Daraja returned an invalid response.') from error
    if not isinstance(data, dict):
        raise DarajaError('Daraja returned an invalid response.')
    return data


def _get_access_token():
    _require_sandbox_configuration()
    credentials = (
        f'{settings.MPESA_CONSUMER_KEY}:'
        f'{settings.MPESA_CONSUMER_SECRET}'
    ).encode('utf-8')
    authorization = base64.b64encode(credentials).decode('ascii')
    request = Request(
        f'{SANDBOX_BASE_URL}/oauth/v1/generate'
        '?grant_type=client_credentials',
        headers={'Authorization': f'Basic {authorization}'},
        method='GET',
    )
    try:
        with urlopen(request, timeout=15) as response:
            response_body = response.read()
    except (URLError, TimeoutError, OSError) as error:
        raise DarajaError('Daraja authentication failed.') from error

    try:
        data = json.loads(response_body)
    except (json.JSONDecodeError, UnicodeDecodeError) as error:
        raise DarajaError('Daraja authentication failed.') from error
    token = data.get('access_token') if isinstance(data, dict) else None
    if not isinstance(token, str) or not token:
        raise DarajaError('Daraja authentication failed.')
    return token


def initiate_stk_push(payment, callback_token):
    _require_sandbox_configuration()
    callback_url = _callback_url_with_token(callback_token)
    token = _get_access_token()
    timestamp = timezone.localtime(
        timezone.now(),
        datetime_timezone(timedelta(hours=3)),
    ).strftime('%Y%m%d%H%M%S')
    password = base64.b64encode(
        (
            f'{settings.MPESA_SHORTCODE}'
            f'{settings.MPESA_PASSKEY}'
            f'{timestamp}'
        ).encode('utf-8')
    ).decode('ascii')
    payload = {
        'BusinessShortCode': settings.MPESA_SHORTCODE,
        'Password': password,
        'Timestamp': timestamp,
        'TransactionType': 'CustomerPayBillOnline',
        'Amount': int(payment.amount),
        'PartyA': payment.phone_number,
        'PartyB': settings.MPESA_SHORTCODE,
        'PhoneNumber': payment.phone_number,
        'CallBackURL': callback_url,
        'AccountReference': f'MS{payment.pk}'[-12:],
        'TransactionDesc': payment.service_name[:13],
    }
    data = _post_json(
        f'{SANDBOX_BASE_URL}/mpesa/stkpush/v1/processrequest',
        payload,
        {
            'Authorization': f'Bearer {token}',
            'Accept': 'application/json',
        },
    )
    if data.get('ResponseCode') != '0':
        raise DarajaError('Daraja did not accept the payment request.')

    checkout_request_id = data.get('CheckoutRequestID')
    merchant_request_id = data.get('MerchantRequestID')
    if (
        not isinstance(checkout_request_id, str)
        or not checkout_request_id
        or len(checkout_request_id) > 100
        or not isinstance(merchant_request_id, str)
        or not merchant_request_id
        or len(merchant_request_id) > 100
    ):
        raise DarajaError('Daraja returned an invalid payment response.')

    payment.checkout_request_id = checkout_request_id
    payment.merchant_request_id = merchant_request_id
    payment.save(update_fields=[
        'checkout_request_id',
        'merchant_request_id',
        'updated_at',
    ])
    return payment


def new_callback_token():
    token = secrets.token_urlsafe(32)
    return token, hashlib.sha256(token.encode('utf-8')).hexdigest()


def callback_token_hash(token):
    if not isinstance(token, str) or len(token) < 32 or len(token) > 128:
        return None
    return hashlib.sha256(token.encode('utf-8')).hexdigest()


def _callback_metadata(callback):
    metadata = callback.get('CallbackMetadata')
    items = metadata.get('Item') if isinstance(metadata, dict) else None
    if not isinstance(items, list):
        return None

    values = {}
    for item in items:
        if not isinstance(item, dict):
            return None
        name = item.get('Name')
        if not isinstance(name, str) or name in values:
            return None
        values[name] = item.get('Value')
    return values


def _valid_success_metadata(payment, callback):
    values = _callback_metadata(callback)
    if values is None:
        return None

    amount = values.get('Amount')
    phone = values.get('PhoneNumber')
    receipt = values.get('MpesaReceiptNumber')
    try:
        amount_value = Decimal(str(amount))
    except (ArithmeticError, TypeError, ValueError):
        return None
    if amount_value != payment.amount:
        return None
    normalized_phone = normalize_phone_number(str(phone))
    if normalized_phone != payment.phone_number:
        return None
    if (
        not isinstance(receipt, str)
        or not re.fullmatch(r'[A-Za-z0-9]{1,32}', receipt)
    ):
        return None
    return receipt


def process_callback(payload, token):
    token_hash = callback_token_hash(token)
    body = payload.get('Body') if isinstance(payload, dict) else None
    callback = body.get('stkCallback') if isinstance(body, dict) else None
    if not isinstance(callback, dict):
        return False

    checkout_request_id = callback.get('CheckoutRequestID')
    merchant_request_id = callback.get('MerchantRequestID')
    result_code = callback.get('ResultCode')
    if (
        not token_hash
        or not isinstance(checkout_request_id, str)
        or not checkout_request_id
        or len(checkout_request_id) > 100
        or not isinstance(merchant_request_id, str)
        or not merchant_request_id
        or len(merchant_request_id) > 100
        or not isinstance(callback.get('ResultDesc'), str)
        or len(callback['ResultDesc']) > 256
        or isinstance(result_code, bool)
        or not isinstance(result_code, int)
    ):
        return False

    with transaction.atomic():
        payment = Payment.objects.select_for_update().filter(
            callback_token_hash=token_hash,
            checkout_request_id=checkout_request_id,
            merchant_request_id=merchant_request_id,
        ).first()
        if payment is None:
            return False
        if payment.status != Payment.Status.PENDING:
            return True

        if result_code == 0:
            receipt = _valid_success_metadata(payment, callback)
            if receipt is None:
                return False
            if Payment.objects.exclude(pk=payment.pk).filter(
                receipt_number=receipt,
            ).exists():
                return False
            payment.status = Payment.Status.SUCCESSFUL
            payment.receipt_number = receipt
        else:
            payment.status = (
                Payment.Status.CANCELLED
                if result_code == 1032
                else Payment.Status.FAILED
            )
        payment.result_code = result_code
        payment.completed_at = timezone.now()
        payment.save(update_fields=[
            'status',
            'receipt_number',
            'result_code',
            'completed_at',
            'updated_at',
        ])
    return True
