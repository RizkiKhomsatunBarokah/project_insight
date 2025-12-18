from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods
from rest_framework import status
import json
from .models import Subscription, SubscriptionTransaction
from django.utils import timezone
from .transaction_helper import complete_transaction, fail_transaction, expire_transaction


@csrf_exempt
@require_http_methods(["POST"])
def xendit_invoice_webhook(request):
    """
    Endpoint untuk menerima callback dari Xendit ketika invoice dibayar
    """
    
    try:
        data = json.loads(request.body)
        
        print("=" * 60)
        print("📥 WEBHOOK dari Xendit diterima!")
        print(f"   Invoice ID: {data.get('id')}")
        print(f"   External ID: {data.get('external_id')}")
        print(f"   Status: {data.get('status')}")
        print(f"   Amount: {data.get('paid_amount', data.get('amount'))}")
        print(f"   Paid at: {data.get('paid_at', 'N/A')}")
        print("=" * 60)
        
        external_id = data.get('external_id', '')
        invoice_status = data.get('status', '')
        invoice_id = data.get('id', '')
        
        if not external_id.startswith('subscription-'):
            print("⚠️  Bukan subscription payment, ignored")
            return JsonResponse({
                'status': 'ignored',
                'message': 'Not a subscription payment'
            })
        
        try:
            parts = external_id.split('-')
            team_id = int(parts[1])
            subscription_id = int(parts[2])
        except (IndexError, ValueError):
            print("❌ Invalid external_id format")
            return JsonResponse({
                'status': 'error',
                'message': 'Invalid external_id format'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            subscription = Subscription.objects.get(id=subscription_id, team_id=team_id)
        except Subscription.DoesNotExist:
            print(f"❌ Subscription {subscription_id} tidak ditemukan")
            return JsonResponse({
                'status': 'error',
                'message': 'Subscription not found'
            }, status=status.HTTP_404_NOT_FOUND)
        
        # Cari transaksi terkait
        transaction = SubscriptionTransaction.objects.filter(
            subscription=subscription,
            external_id=external_id,
            status="pending"
        ).first()
        
        if not transaction:
            # Jika tidak ada transaksi dengan external_id, coba cari berdasarkan invoice_id
            transaction = SubscriptionTransaction.objects.filter(
                subscription=subscription,
                invoice_id=invoice_id,
                status="pending"
            ).first()
        
        if invoice_status == 'PAID':
            # ✅ PEMBAYARAN BERHASIL
            from dateutil.relativedelta import relativedelta
            now = timezone.now()
            
            print(f"🔍 Status subscription sebelum webhook:")
            print(f"   expires_at: {subscription.expires_at}")
            print(f"   started_at: {subscription.started_at}")
            print(f"   package: {subscription.package}")
            print(f"   billing_cycle: {subscription.billing_cycle}")
            
            # ⚠️ PERBAIKAN: Cek apakah expires_at sudah di-set dari SubscriptionUpgradeView
            expires_already_set = (
                subscription.expires_at and 
                subscription.expires_at > now
            )
            
            if expires_already_set:
                # ✅ Jika expires_at sudah di-set dan masih valid (dari upgrade/renewal)
                # JANGAN hitung ulang, cukup update status pembayaran
                print(f"✅ expires_at sudah di-set sebelumnya: {subscription.expires_at}")
                print(f"   TIDAK menghitung ulang, hanya update payment status")
                
                subscription.last_payment_at = now
                subscription.active = True
                subscription.next_billing_at = subscription.expires_at
                
            else:
                # ❌ expires_at belum di-set atau sudah expired
                # Ini untuk kasus payment langsung tanpa melalui upgrade flow
                print(f"⚠️  expires_at belum di-set atau expired, hitung dari sekarang")
                
                subscription.started_at = now
                subscription.last_payment_at = now
                subscription.active = True

                # Hitung expiration langsung 
                if subscription.package == "starter":
                    subscription.expires_at = None
                    subscription.next_billing_at = None
                else:
                    if subscription.billing_cycle == "monthly":
                        subscription.expires_at = now + relativedelta(months=1)
                    elif subscription.billing_cycle == "yearly":
                        subscription.expires_at = now + relativedelta(years=1)
                    subscription.next_billing_at = subscription.expires_at
            
            subscription.save()
            
            print(f"✅ Status subscription setelah webhook:")
            print(f"   expires_at: {subscription.expires_at}")
            print(f"   started_at: {subscription.started_at}")
            
            # Update transaksi jika ada
            if transaction:
                payment_method = data.get('payment_method', 'Unknown')
                complete_transaction(transaction, payment_method=payment_method)
                
                # Tambahkan metadata pembayaran
                transaction.metadata.update({
                    'paid_at': data.get('paid_at'),
                    'paid_amount': data.get('paid_amount'),
                    'payment_channel': data.get('payment_channel'),
                    'payment_method': payment_method,
                })
                transaction.save()
            
            print(f"✅ SUCCESS! Subscription {subscription_id} berhasil diproses!")
            print(f"   Team: {subscription.team.name_team}")
            print(f"   Package: {subscription.package}")
            print(f"   Started at: {subscription.started_at}")
            print(f"   Expires at: {subscription.expires_at}")
            print("=" * 60)
            
            return JsonResponse({
                'status': 'success',
                'message': 'Subscription renewed',
                'subscription_id': subscription.id,
                'package': subscription.package,
                'started_at': subscription.started_at.isoformat() if subscription.started_at else None,
                'expires_at': subscription.expires_at.isoformat() if subscription.expires_at else None,
                'transaction_id': transaction.id if transaction else None,
            })
        
        elif invoice_status == 'EXPIRED':
            # ❌ Invoice expired
            print(f"⚠️  Invoice untuk subscription {subscription_id} EXPIRED")
            
            # Update transaksi
            if transaction:
                expire_transaction(transaction)
            
            # Set subscription jadi inactive jika sudah melewati batas waktu
            if subscription.expires_at and timezone.now() > subscription.expires_at:
                subscription.active = False
                subscription.save()
                print(f"   Subscription {subscription_id} diset jadi INACTIVE")
            
            print("=" * 60)
            return JsonResponse({
                'status': 'acknowledged',
                'message': 'Invoice expired',
                'transaction_id': transaction.id if transaction else None,
            })
        
        elif invoice_status == 'PENDING':
            # ⏳ Masih menunggu pembayaran
            print(f"⏳ Invoice untuk subscription {subscription_id} masih PENDING")
            print("=" * 60)
            
            return JsonResponse({
                'status': 'acknowledged',
                'message': 'Payment pending',
                'transaction_id': transaction.id if transaction else None,
            })
        
        elif invoice_status in ['FAILED', 'CANCELLED']:
            # ❌ Payment gagal atau dibatalkan
            if transaction:
                fail_transaction(transaction, reason=invoice_status.lower())
            
            print(f"❌ Invoice {invoice_status} untuk subscription {subscription_id}")
            print("=" * 60)
            
            return JsonResponse({
                'status': 'acknowledged',
                'message': f'Invoice {invoice_status.lower()}',
                'transaction_id': transaction.id if transaction else None,
            })
        
        else:
            print(f"ℹ️  Status: {invoice_status}")
            print("=" * 60)
            return JsonResponse({
                'status': 'acknowledged',
                'message': f'Status {invoice_status} acknowledged'
            })
    
    except json.JSONDecodeError:
        print("❌ Invalid JSON dari Xendit")
        return JsonResponse({
            'status': 'error',
            'message': 'Invalid JSON'
        }, status=status.HTTP_400_BAD_REQUEST)
    
    except Exception as e:
        print(f"❌ ERROR processing webhook: {str(e)}")
        import traceback
        traceback.print_exc()
        
        return JsonResponse({
            'status': 'error',
            'message': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@csrf_exempt
@require_http_methods(["POST"])
def xendit_payment_link_webhook(request):
    """
    Webhook untuk Payment Link
    """
    try:
        data = json.loads(request.body)
        
        print("=" * 60)
        print("📥 Payment Link WEBHOOK dari Xendit!")
        print(f"   Payment ID: {data.get('id')}")
        print(f"   External ID: {data.get('external_id')}")
        print(f"   Status: {data.get('status')}")
        print("=" * 60)
        
        external_id = data.get('external_id', '')
        payment_status = data.get('status', '')
        
        if not external_id.startswith('subscription-'):
            return JsonResponse({'status': 'ignored'})
        
        try:
            parts = external_id.split('-')
            team_id = int(parts[1])
            subscription_id = int(parts[2])
        except (IndexError, ValueError):
            return JsonResponse({
                'status': 'error',
                'message': 'Invalid external_id format'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            subscription = Subscription.objects.get(id=subscription_id, team_id=team_id)
        except Subscription.DoesNotExist:
            return JsonResponse({
                'status': 'error',
                'message': 'Subscription not found'
            }, status=status.HTTP_404_NOT_FOUND)
        
        # Cari transaksi
        transaction = SubscriptionTransaction.objects.filter(
            subscription=subscription,
            external_id=external_id,
            status="pending"
        ).first()
        
        if payment_status == 'COMPLETED':
            # Sama seperti invoice webhook, cek apakah expires_at sudah di-set
            now = timezone.now()
            expires_already_set = (
                subscription.expires_at and 
                subscription.expires_at > now
            )
            
            if expires_already_set:
                subscription.last_payment_at = now
                subscription.active = True
                subscription.next_billing_at = subscription.expires_at
            else:
                subscription.last_payment_at = now
                subscription.renew()
            
            subscription.save()
            
            if transaction:
                payment_method = data.get('payment_method', 'Payment Link')
                complete_transaction(transaction, payment_method=payment_method)
            
            print(f"✅ Subscription {subscription_id} renewed via Payment Link!")
            print("=" * 60)
            
            return JsonResponse({
                'status': 'success',
                'message': 'Subscription renewed',
                'transaction_id': transaction.id if transaction else None,
            })
        
        elif payment_status == 'FAILED':
            if transaction:
                fail_transaction(transaction, reason='payment_failed')
            
            return JsonResponse({
                'status': 'acknowledged',
                'message': 'Payment failed',
                'transaction_id': transaction.id if transaction else None,
            })
        
        return JsonResponse({
            'status': 'acknowledged',
            'message': f'Status {payment_status} acknowledged'
        })
    
    except Exception as e:
        print(f"❌ Error: {str(e)}")
        return JsonResponse({
            'status': 'error',
            'message': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)