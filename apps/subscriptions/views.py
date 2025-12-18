from rest_framework import generics, permissions, status
from rest_framework.response import Response
from .models import Subscription, SubscriptionTransaction
from .serializers import SubscriptionSerializer, SubscriptionTransactionSerializer, SubscriptionWithTransactionSerializer
from .transaction_helper import create_transaction, complete_transaction, get_package_price
from .services import change_subscription, validate_downgrade_requirements
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied, ValidationError
from .xendit_service import create_xendit_invoice
from .constants import SUBSCRIPTION_RULES
from dateutil.relativedelta import relativedelta

class SubscriptionDetailView(generics.RetrieveAPIView):
    serializer_class = SubscriptionWithTransactionSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_object(self):
        team_id = self.kwargs.get("team_id")
        subscription = Subscription.objects.get(team_id=team_id)
        team = subscription.team

        if team.owner != self.request.user:
            raise PermissionDenied("Hanya owner tim yang bisa melihat detail subscription")
        return subscription

class TransactionHistoryView(generics.ListAPIView):
    serializer_class = SubscriptionTransactionSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        team_id = self.kwargs.get("team_id")
        subscription = Subscription.objects.get(team_id = team_id)
        team = subscription.team

        if team.owner != self.request.user:
            raise PermissionDenied("Hanya owner tim yang bisa melihat riwayat transaksi.")
        return SubscriptionTransaction.objects.filter(subscription=subscription)

class TransactionDetailView(generics.RetrieveAPIView):
    serializer_class = SubscriptionTransactionSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_object(self):
        team_id = self.kwargs.get("team_id")
        transaction_id = self.kwargs.get("transaction_id")
        transaction = SubscriptionTransaction.objects.get(id=transaction_id)
        subscription = transaction.subscription

        if subscription.team_id != team_id:
            raise PermissionDenied("Transaksi tidak ditemukan untuk tim ini.")
        
        if subscription.team.owner != self.request.user:
            raise PermissionDenied("Hanya owner tim yang bisa melihat detail transaksi.")
        return transaction

class SubscriptionUpgradeView(generics.UpdateAPIView):
    serializer_class = SubscriptionSerializer
    permission_classes = [permissions.IsAuthenticated]

    def update(self, request, *args, **kwargs):
        team_id = self.kwargs.get("team_id")
        subscription = Subscription.objects.get(team_id=team_id)
        team = subscription.team
        
        if team.owner != request.user:
            raise PermissionDenied("Hanya owner tim yang bisa mengubah subscription")
        
        package = request.data.get("package")
        cycle = request.data.get("billing_cycle", "monthly")

        if not package:
            raise ValidationError("Paket baru harus ditentukan")
        
        current_package = subscription.package
        current_cycle = subscription.billing_cycle

        valid_packages = ["starter", "pro", "enterprise"]
        if package not in valid_packages:
            raise ValidationError(f"Paket tidak valid. Pilih salah satu: {', '.join(valid_packages)}")
        
        now = timezone.now()
        is_expired = subscription.expires_at and subscription.expires_at <= now
        
        # CASE 1: Paket sama + billing sama
        if current_package == package and current_cycle == cycle:
            if not is_expired:
                return Response(
                    {
                        "message": "Tidak ada perubahan. Paket dan billing cycle sudah sama",
                        "subscription": SubscriptionSerializer(subscription).data
                    },
                    status=status.HTTP_200_OK
                )
            
            # Jika expired, perpanjang dari sekarang
            subscription.started_at = now
            subscription.last_payment_at = now
            subscription.active = True
            #hitung expiration langsung
            if subscription.billing_cycle == "monthly":
                subscription.expires_at = now + relativedelta(months=1)
            elif subscription.billing_cycle == "yearly":
                subscription.expires_at = now + relativedelta(years=1)
            subscription.next_billing_at = subscription.expires_at

            subscription.save()
            
            # Catat transaksi renewal
            amount = get_package_price(package, cycle)
            create_transaction(
                subscription=subscription,
                transaction_type="renewal",
                new_package=package,
                new_billing_cycle=cycle,
                previous_package=current_package,
                previous_billing_cycle=current_cycle,
                amount=amount,
                status="pending",
                description=f"Perpanjangan paket {package.title()} ({cycle})"
            )
            
            return Response(
                {
                    "message": f"Paket {package.title()} berhasil diperpanjang ({cycle})",
                    "change_type": "renewal",
                    "subscription": SubscriptionSerializer(subscription).data
                }, 
                status=status.HTTP_200_OK
            )
        
        package_order = ["starter", "pro", "enterprise"]
        current_index = package_order.index(current_package)
        new_index = package_order.index(package)

        # CASE 2: Hanya ganti billing cycle
        if current_package == package:
            #validasi starter tidak perlu ganti billing
            if package == "starter":
                raise ValidationError({
                    "detail": "Paket Starter tidak memerlukan billing cycle",
                    "message": "Paket Starter selalu gratis dan tidak ada pilihan billing cycle. Silakan upgrade ke paket Pro atau Enterprise jika ingin memilih billing cycle."
                })
            
            #cek apakah masih aktif
            is_still_active = subscription.expires_at and subscription.expires_at > now
            
            #tidak bisa downgrade dari yearly ke monthly jika masih aktif
            if current_cycle == "yearly" and cycle == "monthly" and is_still_active:
                raise ValidationError(
                    f"Tidak dapat mengganti ke bulanan sebelum paket tahunan habis. "
                    f"Paket tahunan aktif hingga {subscription.expires_at.strftime('%d %B %Y')}"
                )
            
            subscription.billing_cycle = cycle
            subscription.last_payment_at = now

            if is_still_active:
                #jika masih aktif, perpenjang dari expires yang ada
                base_date = subscription.expires_at

                if cycle == "monthly":
                    subscription.expires_at = base_date + relativedelta(months=1)
                elif cycle == "yearly":
                    subscription.expires_at = base_date + relativedelta(years=1)
                
                subscription.next_billing_at = subscription.expires_at
                subscription.active = True
                subscription.save()

                message = f"Billing cycle berhasil diubah ke {cycle} dan paket diperpanjang dari {base_date.strftime('%d %B %Y')}"
            else:
                # Jika expired → mulai dari sekarang
                subscription.started_at = now
                subscription.active = True

                #hitung expiration
                if cycle == "monthly":
                    subscription.expires_at = now + relativedelta(months=1)
                elif cycle == "yearly":
                    subscription.expires_at = now + relativedelta(years=1)
                subscription.next_billing_at = subscription.expires_at

                subscription.save()

                message = f"Billing cycle berhasil diubah ke {cycle} dan paket diaktifkan"
            
            # Catat transaksi
            amount = get_package_price(package, cycle)
            create_transaction(
                subscription=subscription,
                transaction_type="billing_cycle_change",
                new_package=package,
                new_billing_cycle=cycle,
                previous_package=current_package,
                previous_billing_cycle=current_cycle,
                amount=amount,
                status="pending",
                description=f"Perubahan billing cycle dari {current_cycle} ke {cycle}"
            )
            
            change_type = "billing_cycle_change"
        
        # CASE 3: Upgrade
        elif new_index > current_index:
            subscription.package = package
            subscription.billing_cycle = cycle
            subscription.activate_new_package()
            
            # Catat transaksi upgrade
            amount = get_package_price(package, cycle)
            create_transaction(
                subscription=subscription,
                transaction_type="upgrade",
                new_package=package,
                new_billing_cycle=cycle,
                previous_package=current_package,
                previous_billing_cycle=current_cycle,
                amount=amount,
                status="pending",
                description=f"Upgrade dari {current_package.title()} ke {package.title()}"
            )
            
            message = f"Upgrade berhasil ke paket {package.title()}"
            change_type = "upgrade"
        
        # CASE 4: Downgrade
        elif new_index < current_index:
            if subscription.expires_at and subscription.expires_at > now:
                expires_date = subscription.expires_at.strftime('%d %B %Y')
                raise ValidationError({
                    "detail": f"Tidak dapat downgrade ke paket {package.title()}",
                    "requirements": [
                        f"Paket {current_package.title()} Anda masih aktif hingga {expires_date}.",
                        "Downgrade hanya dapat dilakukan setelah masa aktif paket berakhir."
                    ]
                })
            
            #validasi
            errors = validate_downgrade_requirements(team, package)
            if errors:
                raise ValidationError({
                    "detail": f"Tidak dapat downgrade ke paket {package.title()}",
                    "requirements": errors
                })
            
            #downgrade = reset starter at
            subscription.package = package
            subscription.billing_cycle = cycle
            subscription.activate_new_package()
            
            # Catat transaksi downgrade
            amount = get_package_price(package, cycle)
            create_transaction(
                subscription=subscription,
                transaction_type="downgrade",
                new_package=package,
                new_billing_cycle=cycle,
                previous_package=current_package,
                previous_billing_cycle=current_cycle,
                amount=amount,
                status="pending",
                description=f"Downgrade dari {current_package.title()} ke {package.title()}"
            )
            
            message = f"Downgrade berhasil ke paket {package.title()}"
            change_type = "downgrade"
        
        else:
            message = f"Paket {package.title()} sudah aktif"
            change_type = "same"
        
        return Response(
            {
                "message": message,
                "change_type": change_type,
                "subscription": SubscriptionSerializer(subscription).data
            },
            status=status.HTTP_200_OK
        )
    
class SubscriptionRenewView(generics.UpdateAPIView):
    serializer_class = SubscriptionSerializer
    permission_classes = [permissions.IsAuthenticated]

    def update(self, request, *args, **kwargs):
        team_id = self.kwargs.get("team_id")
        subscription = Subscription.objects.get(team_id=team_id)
        team = subscription.team

        if team.owner != request.user:
            raise PermissionDenied("Hanya owner tim yang bisa memperpanjang paket")

        # Pastikan paket sebelumnya sudah habis
        if subscription.expires_at and subscription.expires_at > timezone.now():
            raise ValidationError("Paket masih aktif. Tidak perlu diperpanjang sekarang.")

        # Perpanjang dengan reset tanggal mulai
        subscription.activate_new_package()  # Gunakan method baru

        return Response(
            {
                "message": f"Paket {subscription.package.title()} berhasil diperpanjang ({subscription.billing_cycle})",
                "subscription": SubscriptionSerializer(subscription).data,
            },
            status=status.HTTP_200_OK,
        )
    
@api_view(["POST"])
@permission_classes([IsAuthenticated])
def pay_subscription(request, team_id):
    subscription = Subscription.objects.get(team_id=team_id)
    team = subscription.team

    if team.owner != request.user:
        raise PermissionDenied("Hanya owner tim yang bisa melakukan pembayaran")
    
    package = subscription.package
    billing_cycle = subscription.billing_cycle or "monthly"
    amount = get_package_price(package, billing_cycle)

    if amount == 0:
        if not subscription.active:
            subscription.active = True
            subscription.save()
        
        # Catat transaksi gratis (hanya jika belum ada transaksi pending untuk subscription ini)
        existing_transaction = SubscriptionTransaction.objects.filter(
            subscription=subscription,
            new_package=package,
            status="pending"
        ).first()
        
        if existing_transaction:
            # Update transaksi yang sudah ada
            complete_transaction(existing_transaction)
            transaction = existing_transaction
        else:
            # Buat transaksi baru
            transaction = create_transaction(
                subscription=subscription,
                transaction_type="activation",
                new_package=package,
                new_billing_cycle=billing_cycle,
                amount=0,
                status="completed",
                description=f"Aktivasi paket {package.title()} (gratis)"
            )
            complete_transaction(transaction)
        
        return Response({
            "status": "free_plan_activated",
            "message": f"Paket {package.title()} aktif tanpa pembayaran",
            "expires_at": subscription.expires_at,
            "transaction_id": transaction.id,
        })
    
    # Cek apakah sudah ada transaksi pending untuk subscription ini
    existing_transaction = SubscriptionTransaction.objects.filter(
        subscription=subscription,
        new_package=package,
        new_billing_cycle=billing_cycle,
        status="pending"
    ).first()
    
    if existing_transaction:
        # Jika sudah ada transaksi pending (dari upgrade/downgrade/renewal), update dengan invoice info
        external_id = f"subscription-{team_id}-{subscription.id}-{timezone.now().timestamp()}"
        
        invoice = create_xendit_invoice(
            external_id=external_id,
            amount=amount,
            payer_email=request.user.email,
            description=f"Pembayaran paket {package.title()} ({billing_cycle}) untuk tim {team.name_team}",
        )

        # Update transaksi yang sudah ada dengan invoice info
        existing_transaction.invoice_id = invoice["id"]
        existing_transaction.invoice_url = invoice["invoice_url"]
        existing_transaction.external_id = external_id
        existing_transaction.save()

        subscription.invoice_id = invoice["id"]
        subscription.invoice_url = invoice["invoice_url"]
        subscription.save()

        return Response({
            "status": "invoice_created",
            "invoice_url": invoice["invoice_url"],
            "amount": invoice["amount"],
            "invoice_id": invoice["id"],
            "transaction_id": existing_transaction.id,
        })
    
    # Jika belum ada transaksi pending, buat transaksi payment baru
    external_id = f"subscription-{team_id}-{subscription.id}-{timezone.now().timestamp()}"
    
    invoice = create_xendit_invoice(
        external_id=external_id,
        amount=amount,
        payer_email=request.user.email,
        description=f"Pembayaran paket {package.title()} ({billing_cycle}) untuk tim {team.name_team}",
    )

    subscription.invoice_id = invoice["id"]
    subscription.invoice_url = invoice["invoice_url"]
    subscription.save()

    # Catat transaksi payment
    transaction = create_transaction(
        subscription=subscription,
        transaction_type="payment",
        new_package=package,
        new_billing_cycle=billing_cycle,
        amount=amount,
        invoice_id=invoice["id"],
        invoice_url=invoice["invoice_url"],
        external_id=external_id,
        status="pending",
        description=f"Pembayaran paket {package.title()} ({billing_cycle})"
    )

    return Response({
        "status": "invoice_created",
        "invoice_url": invoice["invoice_url"],
        "amount": invoice["amount"],
        "invoice_id": invoice["id"],
        "transaction_id": transaction.id,
    })