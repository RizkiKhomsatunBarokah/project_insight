from django.utils import timezone
from .models import SubscriptionTransaction

def create_transaction(
    subscription,
    transaction_type,
    new_package,
    new_billing_cycle,
    previous_package=None,
    previous_billing_cycle=None,
    amount=0,
    invoice_id=None,
    invoice_url=None,
    external_id=None,
    payment_method=None,
    description=None,
    status="pending",
    metadata=None
):
    """
    Helper function untuk membuat transaksi baru
    """
    transaction = SubscriptionTransaction.objects.create(
        subscription=subscription,
        transaction_type=transaction_type,
        status=status,
        previous_package=previous_package,
        new_package=new_package,
        previous_billing_cycle=previous_billing_cycle,
        new_billing_cycle=new_billing_cycle,
        amount=amount,
        invoice_id=invoice_id,
        invoice_url=invoice_url,
        external_id=external_id,
        payment_method=payment_method,
        description=description,
        metadata=metadata or {},
        expires_at=subscription.expires_at,
    )
    
    return transaction


def complete_transaction(transaction, payment_method=None):
    """
    Tandai transaksi sebagai completed
    """
    transaction.status = "completed"
    transaction.completed_at = timezone.now()
    if payment_method:
        transaction.payment_method = payment_method
    transaction.save()
    return transaction


def fail_transaction(transaction, reason=None):
    """
    Tandai transaksi sebagai failed
    """
    transaction.status = "failed"
    if reason:
        transaction.metadata["failure_reason"] = reason
    transaction.save()
    return transaction


def expire_transaction(transaction):
    """
    Tandai transaksi sebagai expired
    """
    transaction.status = "expired"
    transaction.save()
    return transaction


def get_package_price(package, billing_cycle):
    """
    Get harga paket berdasarkan package dan billing cycle
    """
    package_prices = {
        "starter": {"monthly": 0, "yearly": 0},
        "pro": {"monthly": 100000, "yearly": 1000000},
        "enterprise": {"monthly": 200000, "yearly": 2000000},
    }
    return package_prices.get(package, {}).get(billing_cycle, 0)