from .constants import SUBSCRIPTION_RULES
from rest_framework.exceptions import PermissionDenied
from django.utils import timezone

def get_subscription_rules(team):
    sub = getattr(team, "subscription", None)
    if not sub or not sub.active:
        return SUBSCRIPTION_RULES["starter"]
    
    #cek apakah subscription expires
    if sub.expires_at and timezone.now() > sub.expires_at:
        return SUBSCRIPTION_RULES["starter"]
    
    return SUBSCRIPTION_RULES.get(sub.package, SUBSCRIPTION_RULES["starter"])

def check_subscription_feature(team, feature):
    sub = getattr(team, "subscription", None)
    
    #jika tidak ada subscription maka menggunakan starter rule
    if not sub or not sub.active:
        rules = SUBSCRIPTION_RULES["starter"]
        package_name = "Starter"
    else:
        #cek apakah paket sudah expired
        if sub.expires_at and timezone.now() > sub.expires_at:
            raise PermissionDenied(
                f"Paket {sub.package.title()} Anda telah berakhir pada "
                f"{sub.expires_at.strftime('%d %B %Y')}."
                f"Silahkan perpanjang paket untuk mengakses fitur ini."
            )
        
        rules = SUBSCRIPTION_RULES.get(sub.package, SUBSCRIPTION_RULES["starter"])
        package_name = sub.get_package_display()
    
    #cek apakah fitur tersedia
    if not rules.get(feature, False):
        raise PermissionDenied(
            f"Paket {package_name} tidak memiliki akses ke fitur ini."
            f"Upgrade paket Anda untuk menggunakan fitur ini."
        )

def check_subscription_access(team, allow_expired=False):
    #cek apakah subscription masih aktif untuk akses umu, jika expired maka muncul permissiondenied (kec.allow_expired=true)
    sub = getattr(team, "subscription", None)
    if not sub:
        raise PermissionDenied("Tim tidak memiliki subscription. Silahkan hubungi owner tim.")
    
    #jika subscription tidak aktif
    if not sub.active:
        raise PermissionDenied("Subscription tidak aktif, Silahkan hubungi owner tim.")
    
    #cek apakah expired
    if sub.expires_at and timezone.now() > sub.expires_at:
        if not allow_expired:
            raise PermissionDenied(
                f"Paket {sub.package.title()} Anda telah berakhir pada "
                f"{sub.expires_at.strftime('%d %B %Y')}."
                f"Silahkan perpanjang paket untuk melanjutkan akses."
            )
        return {
            "status": "expired",
            "package": sub.package,
            "expires_at": sub.expires_at,
            "read_only": True
        }
    return {
        "status": "active",
        "package": sub.package,
        "expires_at": sub.expires_at,
        "read_only": False
    }

def is_subscription_active(team):
    #simple cek apakah subscription masih aktif
    sub = getattr(team, "subscription", None)
    if not sub or not sub.active:
        return False
    
    if sub.expires_at and timezone.now() > sub.expires_at:
        return False
    return True