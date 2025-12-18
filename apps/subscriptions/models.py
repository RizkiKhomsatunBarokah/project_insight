from django.db import models
from apps.users.models import Team
from django.utils import timezone
from dateutil.relativedelta import relativedelta

class Subscription(models.Model):
    PACKAGE_CHOICES = [
        ("starter", "Starter"),
        ("pro", "Pro"),
        ("enterprise", "Enterprise"),
    ]
    BILLING_CYCLE_CHOICES = [
        ("monthly", "Monthly"),
        ("yearly", "Yearly"),
    ]

    team = models.OneToOneField(Team, on_delete=models.CASCADE, related_name="subscription")
    package = models.CharField(max_length=20, choices=PACKAGE_CHOICES, default="starter")
    billing_cycle = models.CharField(max_length=20, choices=BILLING_CYCLE_CHOICES, default="monthly")
    active = models.BooleanField(default=True)
    started_at = models.DateTimeField(default=timezone.now)
    expires_at = models.DateTimeField(null=True, blank=True)
    last_payment_at = models.DateTimeField(null=True, blank=True)
    next_billing_at = models.DateTimeField(null=True, blank=True)
    invoice_id = models.CharField(max_length=100, null=True, blank=True)
    invoice_url = models.URLField(null=True, blank=True)

    def __str__(self):
        return f"{self.team.name} - {self.get_package_display()}"
    
    def is_active(self):
        if not self.active:
            return False
        if self.expires_at and timezone.now() > self.expires_at:
            return False
        return True
    
    def renew(self, reset_start=False):
        """Renew subscription based on billing cycle"""
        now = timezone.now()

        # Starter package has no expiration
        if self.package == "starter":
            self.expires_at = None
            self.next_billing_at = None
            self.last_payment_at = now
            self.started_at = now
            self.active = True
            self.save()
            return

        # If reset_start \(upgarde ke paket yang berbeda), start new cycle from now
        if reset_start:
            self.started_at = now
            base_date = now
        else:
            #jika subscription expired maka mulai dari sekarang
            if not self.expires_at or self.expires_at < now:
                self.started_at = now
                base_date = now
            else:
                #jika masih aktif, extend dari current expiration date
                base_date = self.expires_at
        
        # Calculate new expiration date
        if self.billing_cycle == "monthly":
            self.expires_at = base_date + relativedelta(months=1)
        elif self.billing_cycle == "yearly":
            self.expires_at = base_date + relativedelta(years=1)

        self.last_payment_at = now
        self.next_billing_at = self.expires_at
        self.active = True
        self.save()
    
    def save(self, *args, **kwargs):
        """Override save to ensure proper defaults"""
        # Hanya set default untuk new subscription (belum pernah di save)
        if not self.pk:
            if not self.started_at:
                self.started_at = timezone.now()
            
            # set expiration hanya jika belum ada
            if self.package != "starter" and not self.expires_at:
                if self.billing_cycle == "monthly":
                    self.expires_at = self.started_at + relativedelta(months=1)
                elif self.billing_cycle == "yearly":
                    self.expires_at = self.started_at + relativedelta(years=1)
                self.next_billing_at = self.expires_at
        
        super().save(*args, **kwargs)
    
    def activate_new_package(self):
        #mengaktifkan paket baru, reset semua timstamo dan hitung expires dari awal
        now = timezone.now()
        self.started_at = now
        self.last_payment_at = now
        self.active = True

        #hitung expiration
        if self.package == "starter":
            self.expires_at = None
            self.next_billing_at = None
        else:
            if self.billing_cycle == "monthly":
                self.expires_at = now + relativedelta(months=1)
            elif self.billing_cycle == "yearly":
                self.expires_at = now + relativedelta(years=1)
            self.next_billing_at = self.expires_at
        self.save()

class SubscriptionTransaction(models.Model):
    TRANSACTION_TYPE_CHOICES = [
        ("payment", "Payment"),
        ("upgrade", "Upgrade"),
        ("downgrade", "Downgrade"),
        ("renewal", "Renewal"),
        ("billing_cycle_change", "Billing Cycle Change"),
        ("cancellation", "Cancellation"),
        ("activation", "Activation"),
    ]
    STATUS_CHOICES = [
        ("pending", "Pending"),
        ("completed", "Completed"),
        ("failed", "Failed"),
        ("expired", "Expired"),
    ]
    subscription = models.ForeignKey(Subscription, on_delete=models.CASCADE, related_name="transactions")
    transaction_type = models.CharField(max_length=30, choices=TRANSACTION_TYPE_CHOICES)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="pending")
    previous_package = models.CharField(max_length=20, null=True, blank=True)
    new_package = models.CharField(max_length=20, null=True, blank=True)
    previous_billing_cycle = models.CharField(max_length=20, null=True, blank=True)
    new_billing_cycle = models.CharField(max_length=20, null=True, blank=True)
    amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    currency = models.CharField(max_length=3, default="IDR")
    payment_method = models.CharField(max_length=50, null=True, blank=True)
    invoice_id = models.CharField(max_length=100, null=True, blank=True)
    invoice_url = models.URLField(null=True, blank=True)
    external_id = models.CharField(max_length=100, null=True, blank=True)
    created_at = models.DateTimeField(default=timezone.now)
    completed_at = models.DateTimeField(null=True, blank=True)
    expires_at = models.DateTimeField(null=True, blank=True)
    description = models.TextField(null=True, blank=True)
    metadata = models.JSONField(default=dict, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["-created_at"]),
            models.Index(fields=["subscription", "-created_at"]),
            models.Index(fields=["status"]),
        ]
    
    def __str__(self):
        return f"{self.subscription.team.name_team} - {self.transaction_type} - {self.status}"