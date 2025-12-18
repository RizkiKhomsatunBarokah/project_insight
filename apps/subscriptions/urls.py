from django.urls import path
from .views import SubscriptionDetailView, SubscriptionUpgradeView,SubscriptionRenewView, pay_subscription, TransactionHistoryView, TransactionDetailView
from .webhook_handler import xendit_invoice_webhook, xendit_payment_link_webhook

urlpatterns = [
    path('<int:team_id>/detail/', SubscriptionDetailView.as_view(), name='subscription-detail'),
    path('<int:team_id>/upgrade/', SubscriptionUpgradeView.as_view(), name='subscription-upgrade'),
    path('<int:team_id>/renew/', SubscriptionRenewView.as_view(), name='subscription-renew'),
    path('<int:team_id>/pay/', pay_subscription, name='subscription-pay'),

    path('<int:team_id>/transactions/', TransactionHistoryView.as_view(), name='transaction-history'),
    path('<int:team_id>/transactions/<int:transaction_id>/', TransactionDetailView.as_view(), name='transaction-detail'),

    path('webhook/xendit/invoice/', xendit_invoice_webhook, name='xendit-invoice-webhook'),
    path('webhook/xendit/payment-link/', xendit_payment_link_webhook, name='xendit-payment-link-webhook'),
]