import json
from unittest.mock import MagicMock, patch
from urllib.parse import parse_qs, urlsplit

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import override_settings
from rest_framework.test import APITestCase

from .models import Payment
from .services import new_callback_token


def daraja_response(data):
    response = MagicMock()
    response.__enter__.return_value = response
    response.read.return_value = json.dumps(data).encode('utf-8')
    return response


@override_settings(
    ALLOWED_HOSTS=['localhost', '127.0.0.1', 'testserver'],
    MPESA_ENVIRONMENT='sandbox',
    MPESA_CONSUMER_KEY='sandbox-key',
    MPESA_CONSUMER_SECRET='sandbox-secret',
    MPESA_SHORTCODE='174379',
    MPESA_PASSKEY='sandbox-passkey',
    MPESA_CALLBACK_URL='https://payments.example.net/api/payments/callback/',
)
class PaymentAPITests(APITestCase):
    def setUp(self):
        cache.clear()
        self.user = get_user_model().objects.create_user(
            username='payment-user',
            password='test-password',
        )
        self.other_user = get_user_model().objects.create_user(
            username='other-payment-user',
            password='test-password',
        )
        self.client.force_authenticate(user=self.user)

    def test_services_and_history_require_authentication(self):
        self.assertEqual(self.client.get('/api/payments/services/').status_code, 200)
        self.assertEqual(self.client.get('/api/payments/').status_code, 200)

        self.client.force_authenticate(user=None)
        self.assertEqual(self.client.get('/api/payments/services/').status_code, 403)
        self.assertEqual(self.client.get('/api/payments/').status_code, 403)

    def test_services_and_empty_history_work_without_daraja_credentials(self):
        with override_settings(
            MPESA_ENVIRONMENT='sandbox',
            MPESA_CONSUMER_KEY='',
            MPESA_CONSUMER_SECRET='',
            MPESA_SHORTCODE='',
            MPESA_PASSKEY='',
            MPESA_CALLBACK_URL='',
        ):
            services_response = self.client.get('/api/payments/services/')
            history_response = self.client.get('/api/payments/')

        self.assertEqual(services_response.status_code, 200)
        self.assertEqual(len(services_response.data), 3)
        self.assertEqual(history_response.status_code, 200)
        self.assertEqual(history_response.data, [])

    def test_payment_creation_uses_server_price_and_keeps_daraja_secrets_private(self):
        stk_response = {
            'ResponseCode': '0',
            'CheckoutRequestID': 'ws_CO_12345',
            'MerchantRequestID': 'merchant_12345',
        }
        with patch(
            'payments.services.urlopen',
            side_effect=[
                daraja_response({'access_token': 'private-sandbox-token'}),
                daraja_response(stk_response),
            ],
        ) as mocked_urlopen:
            response = self.client.post(
                '/api/payments/create/',
                {
                    'service_key': 'cad-review',
                    'phone_number': '0712 345 678',
                    'amount': 1,
                    'status': 'successful',
                },
                format='json',
            )

        self.assertEqual(response.status_code, 201)
        payment = Payment.objects.get()
        self.assertEqual(payment.user, self.user)
        self.assertEqual(str(payment.amount), '300.00')
        self.assertEqual(payment.phone_number, '254712345678')
        self.assertEqual(payment.status, Payment.Status.PENDING)
        self.assertEqual(payment.checkout_request_id, 'ws_CO_12345')
        self.assertEqual(payment.merchant_request_id, 'merchant_12345')
        self.assertNotIn('private-sandbox-token', response.content.decode())
        self.assertNotIn('callback_token_hash', response.data)

        oauth_request = mocked_urlopen.call_args_list[0].args[0]
        stk_request = mocked_urlopen.call_args_list[1].args[0]
        self.assertEqual(
            oauth_request.full_url,
            'https://sandbox.safaricom.co.ke/oauth/v1/generate'
            '?grant_type=client_credentials',
        )
        self.assertEqual(
            stk_request.full_url,
            'https://sandbox.safaricom.co.ke/mpesa/stkpush/v1/processrequest',
        )
        stk_payload = json.loads(stk_request.data)
        self.assertEqual(stk_payload['Amount'], 300)
        self.assertEqual(stk_payload['PartyA'], '254712345678')
        self.assertEqual(stk_payload['PartyB'], '174379')
        self.assertEqual(stk_payload['TransactionType'], 'CustomerPayBillOnline')
        self.assertTrue(stk_payload['CallBackURL'].startswith(
            'https://payments.example.net/api/payments/callback/?token='
        ))

    def test_invalid_service_or_phone_does_not_create_payment(self):
        for data in (
            {'service_key': 'custom-price', 'phone_number': '0712345678'},
            {'service_key': 'cad-review', 'phone_number': '071abc345678'},
            {'service_key': 'cad-review', 'phone_number': '0201234567'},
        ):
            with self.subTest(data=data):
                response = self.client.post(
                    '/api/payments/create/',
                    data,
                    format='json',
                )
                self.assertEqual(response.status_code, 400)
        self.assertFalse(Payment.objects.exists())

    def test_missing_sandbox_configuration_returns_a_visible_failed_payment(self):
        with override_settings(MPESA_CONSUMER_SECRET=''):
            with patch('payments.services.urlopen') as mocked_urlopen:
                response = self.client.post(
                    '/api/payments/create/',
                    {
                        'service_key': 'cad-review',
                        'phone_number': '0712345678',
                    },
                    format='json',
                )

        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.data['payment']['status'], Payment.Status.FAILED)
        self.assertIn('MPESA_CONSUMER_SECRET', response.data['detail'])
        self.assertNotIn('sandbox-secret', response.content.decode())
        self.assertEqual(Payment.objects.get().status, Payment.Status.FAILED)
        mocked_urlopen.assert_not_called()

    def test_payment_initiation_is_rate_limited(self):
        with override_settings(MPESA_CONSUMER_SECRET=''):
            responses = [
                self.client.post(
                    '/api/payments/create/',
                    {
                        'service_key': 'cad-review',
                        'phone_number': '0712345678',
                    },
                    format='json',
                )
                for _ in range(6)
            ]

        self.assertEqual([response.status_code for response in responses[:5]], [503] * 5)
        self.assertEqual(responses[5].status_code, 429)

    def test_payment_history_and_detail_are_scoped_to_the_owner(self):
        payment = Payment.objects.create(
            user=self.other_user,
            service_key='cad-review',
            service_name='CAD Model Review',
            amount='300.00',
            phone_number='254712345678',
            callback_token_hash='a' * 64,
        )

        self.assertEqual(self.client.get('/api/payments/').data, [])
        self.assertEqual(
            self.client.get(f'/api/payments/{payment.pk}/').status_code,
            404,
        )

    def test_client_cannot_change_payment_status(self):
        payment = Payment.objects.create(
            user=self.user,
            service_key='cad-review',
            service_name='CAD Model Review',
            amount='300.00',
            phone_number='254712345678',
            callback_token_hash='b' * 64,
        )

        response = self.client.patch(
            f'/api/payments/{payment.pk}/',
            {'status': 'successful'},
            format='json',
        )

        self.assertEqual(response.status_code, 405)
        payment.refresh_from_db()
        self.assertEqual(payment.status, Payment.Status.PENDING)


@override_settings(
    ALLOWED_HOSTS=['localhost', '127.0.0.1', 'testserver'],
)
class PaymentCallbackTests(APITestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user(username='callback-user')
        self.token, token_hash = new_callback_token()
        self.payment = Payment.objects.create(
            user=self.user,
            service_key='cad-review',
            service_name='CAD Model Review',
            amount='300.00',
            phone_number='254712345678',
            checkout_request_id='ws_CO_callback',
            merchant_request_id='merchant_callback',
            callback_token_hash=token_hash,
        )
        self.callback_url = (
            f'/api/payments/callback/?token={self.token}'
        )

    def success_callback(self, amount=300, phone=254712345678):
        return {
            'Body': {
                'stkCallback': {
                    'MerchantRequestID': self.payment.merchant_request_id,
                    'CheckoutRequestID': self.payment.checkout_request_id,
                    'ResultCode': 0,
                    'ResultDesc': 'The service request is processed successfully.',
                    'CallbackMetadata': {
                        'Item': [
                            {'Name': 'Amount', 'Value': amount},
                            {'Name': 'MpesaReceiptNumber', 'Value': 'ABC123XYZ0'},
                            {'Name': 'PhoneNumber', 'Value': phone},
                        ],
                    },
                },
            },
        }

    def test_valid_success_callback_updates_once_and_duplicate_is_idempotent(self):
        callback = self.success_callback()
        first_response = self.client.post(
            self.callback_url,
            callback,
            format='json',
        )
        self.assertEqual(first_response.status_code, 200)
        self.payment.refresh_from_db()
        self.assertEqual(self.payment.status, Payment.Status.SUCCESSFUL)
        self.assertEqual(self.payment.receipt_number, 'ABC123XYZ0')

        duplicate = self.client.post(
            self.callback_url,
            {
                'Body': {
                    'stkCallback': {
                        'MerchantRequestID': self.payment.merchant_request_id,
                        'CheckoutRequestID': self.payment.checkout_request_id,
                        'ResultCode': 1032,
                        'ResultDesc': 'Request cancelled by user.',
                    },
                },
            },
            format='json',
        )
        self.assertEqual(duplicate.status_code, 200)
        self.payment.refresh_from_db()
        self.assertEqual(self.payment.status, Payment.Status.SUCCESSFUL)
        self.assertEqual(self.payment.receipt_number, 'ABC123XYZ0')

    def test_callback_requires_matching_token_ids_amount_and_phone(self):
        invalid_callbacks = [
            (self.success_callback(), '/api/payments/callback/?token=wrong-token'),
            (
                {
                    **self.success_callback(),
                    'Body': {
                        'stkCallback': {
                            **self.success_callback()['Body']['stkCallback'],
                            'CheckoutRequestID': 'another-checkout',
                        },
                    },
                },
                self.callback_url,
            ),
            (self.success_callback(amount=299), self.callback_url),
            (self.success_callback(phone=254722345678), self.callback_url),
        ]
        for callback, callback_url in invalid_callbacks:
            with self.subTest(callback_url=callback_url):
                response = self.client.post(
                    callback_url,
                    callback,
                    format='json',
                )
                self.assertEqual(response.status_code, 400)
                self.payment.refresh_from_db()
                self.assertEqual(self.payment.status, Payment.Status.PENDING)

    def test_cancelled_callback_sets_cancelled_state(self):
        response = self.client.post(
            self.callback_url,
            {
                'Body': {
                    'stkCallback': {
                        'MerchantRequestID': self.payment.merchant_request_id,
                        'CheckoutRequestID': self.payment.checkout_request_id,
                        'ResultCode': 1032,
                        'ResultDesc': 'Request cancelled by user.',
                    },
                },
            },
            format='json',
        )

        self.assertEqual(response.status_code, 200)
        self.payment.refresh_from_db()
        self.assertEqual(self.payment.status, Payment.Status.CANCELLED)
        self.assertEqual(self.payment.result_code, 1032)
