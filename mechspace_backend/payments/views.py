import json

from django.core.exceptions import ImproperlyConfigured
from django.db import IntegrityError
from django.http import JsonResponse
from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST
from rest_framework import status
from rest_framework.generics import ListAPIView, RetrieveAPIView
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from .models import Payment
from .serializers import PaymentCreateSerializer, PaymentSerializer
from .services import (
    DEMO_SERVICES,
    DarajaError,
    initiate_stk_push,
    new_callback_token,
    process_callback,
)


class PaymentServicesView(APIView):
    def get(self, request):
        return Response([
            {
                **service,
                'amount': str(service['amount']),
                'currency': 'KES',
            }
            for service in DEMO_SERVICES
        ])


class PaymentListView(ListAPIView):
    serializer_class = PaymentSerializer

    def get_queryset(self):
        return Payment.objects.filter(user=self.request.user)


class PaymentDetailView(RetrieveAPIView):
    serializer_class = PaymentSerializer

    def get_queryset(self):
        return Payment.objects.filter(user=self.request.user)


class PaymentCreateView(APIView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'payment_initiation'

    def post(self, request):
        serializer = PaymentCreateSerializer(
            data=request.data,
        )
        serializer.is_valid(raise_exception=True)
        callback_token, token_hash = new_callback_token()
        serializer.context.update({
            'request': request,
            'callback_token_hash': token_hash,
        })
        payment = serializer.save()

        try:
            payment = initiate_stk_push(payment, callback_token)
        except ImproperlyConfigured as error:
            payment.status = Payment.Status.FAILED
            payment.completed_at = timezone.now()
            payment.save(update_fields=[
                'status',
                'completed_at',
                'updated_at',
            ])
            return Response(
                {
                    'detail': str(error),
                    'payment': PaymentSerializer(payment).data,
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        except (DarajaError, IntegrityError):
            payment.status = Payment.Status.FAILED
            payment.completed_at = timezone.now()
            payment.save(update_fields=[
                'status',
                'completed_at',
                'updated_at',
            ])
            return Response(
                {
                    'detail': (
                        'The sandbox payment request could not be started. '
                        'Check the Daraja sandbox configuration and try again.'
                    ),
                    'payment': PaymentSerializer(payment).data,
                },
                status=status.HTTP_502_BAD_GATEWAY,
            )

        return Response(
            PaymentSerializer(payment).data,
            status=status.HTTP_201_CREATED,
        )


@csrf_exempt
@require_POST
def mpesa_callback(request):
    if request.content_type != 'application/json':
        return JsonResponse({'detail': 'Expected JSON.'}, status=400)
    if request.META.get('CONTENT_LENGTH', '').isdigit():
        if int(request.META['CONTENT_LENGTH']) > 65536:
            return JsonResponse({'detail': 'Request is too large.'}, status=413)

    try:
        payload = json.loads(request.body)
    except (json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse({'detail': 'Invalid callback data.'}, status=400)

    if not process_callback(payload, request.GET.get('token')):
        return JsonResponse({'detail': 'Invalid callback data.'}, status=400)
    return JsonResponse({'ResultCode': 0, 'ResultDesc': 'Accepted'})
