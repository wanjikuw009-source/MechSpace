from rest_framework import serializers

from .models import Payment
from .services import DEMO_SERVICES, normalize_phone_number


class PaymentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Payment
        fields = [
            'id',
            'service_key',
            'service_name',
            'amount',
            'phone_number',
            'checkout_request_id',
            'merchant_request_id',
            'receipt_number',
            'status',
            'result_code',
            'created_at',
            'updated_at',
            'completed_at',
        ]
        read_only_fields = fields


class PaymentCreateSerializer(serializers.Serializer):
    service_key = serializers.ChoiceField(
        choices=[service['key'] for service in DEMO_SERVICES],
    )
    phone_number = serializers.CharField(max_length=20)

    def validate_phone_number(self, value):
        normalized = normalize_phone_number(value)
        if normalized is None:
            raise serializers.ValidationError(
                'Enter a valid Kenyan mobile number, such as 0712345678.'
            )
        return normalized

    def create(self, validated_data):
        service = next(
            service
            for service in DEMO_SERVICES
            if service['key'] == validated_data['service_key']
        )
        return Payment.objects.create(
            user=self.context['request'].user,
            service_key=service['key'],
            service_name=service['name'],
            amount=service['amount'],
            phone_number=validated_data['phone_number'],
            callback_token_hash=self.context['callback_token_hash'],
        )
