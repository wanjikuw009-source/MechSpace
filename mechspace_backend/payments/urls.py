from django.urls import path

from .views import (
    PaymentCreateView,
    PaymentDetailView,
    PaymentListView,
    PaymentServicesView,
    mpesa_callback,
)

urlpatterns = [
    path('payments/services/', PaymentServicesView.as_view(), name='payment-services'),
    path('payments/', PaymentListView.as_view(), name='payment-list'),
    path('payments/create/', PaymentCreateView.as_view(), name='payment-create'),
    path('payments/<int:pk>/', PaymentDetailView.as_view(), name='payment-detail'),
    path('payments/callback/', mpesa_callback, name='mpesa-callback'),
]
