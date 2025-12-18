from rest_framework.exceptions import ValidationError
from django.utils import timezone
from .models import Subscription
from .constants import SUBSCRIPTION_RULES

def get_subscription_rules(team):
    sub = getattr(team, "subscription", None)
    if not sub or not sub.active:
        return SUBSCRIPTION_RULES["starter"]
    
    # Cek apakah subscription expired
    if sub.expires_at and timezone.now() > sub.expires_at:
        return SUBSCRIPTION_RULES["starter"]
    
    return SUBSCRIPTION_RULES.get(sub.package, SUBSCRIPTION_RULES["starter"])

def can_upgrade(user, team):
    if not(
        team.teammember_set.filter(user=user, role="owner").exists()
        or team.owner == user
    ):
        return False
    return True

# Validasi apakah tim memenuhi syarat downgrade
def validate_downgrade_requirements(team, new_package):
    """
    Validasi apakah tim memenuhi syarat untuk downgrade ke paket baru
    """
    new_rules = SUBSCRIPTION_RULES[new_package]
    errors = []

    # Cek jumlah anggota tim (hanya TeamMember, tidak termasuk owner)
    member_count = team.teammember_set.count()
    if new_rules["max_team_members"] is not None and member_count > new_rules["max_team_members"]:
        required_removal = member_count - new_rules["max_team_members"]
        errors.append(
            f"Tim memiliki {member_count} anggota, paket {new_package.title()} "
            f"hanya mengizinkan maksimal {new_rules['max_team_members']} anggota. "
            f"Hapus {required_removal} anggota terlebih dahulu."
        )
    
    # Cek jumlah survey aktif
    survey_count = team.survey_set.count()
    if new_rules["max_surveys_per_month"] is not None and survey_count > new_rules["max_surveys_per_month"]:
        required_removal = survey_count - new_rules["max_surveys_per_month"]
        errors.append(
            f"Tim memiliki {survey_count} survey, paket {new_package.title()} "
            f"hanya mengizinkan maksimal {new_rules['max_surveys_per_month']} survey per bulan. "
            f"Hapus {required_removal} survey terlebih dahulu."
        )
    
    return errors

def change_subscription(team, new_package, billing_cycle="monthly"):
    subscription = team.subscription
    current_package = subscription.package
    current_billing_cycle = subscription.billing_cycle

    # Cek apakah ada perubahan
    if current_package == new_package and current_billing_cycle == billing_cycle:
        raise ValidationError("Paket yang dipilih sama dengan paket saat ini")
    
    # Jika hanya ganti billing cycle (package nya sama)
    if current_package == new_package and current_billing_cycle != billing_cycle:
        subscription.billing_cycle = billing_cycle
        subscription.renew(reset_start=False)
        return subscription
    
    # Jika ganti package
    package_order = ["starter", "pro", "enterprise"]
    current_index = package_order.index(current_package)
    new_index = package_order.index(new_package)

    direction = "upgrade" if new_index > current_index else "downgrade"

    # Jika downgrade
    if direction == "downgrade":
        # Hanya di izinkan downgrade jika masa aktif paket sebelumnya sudah berakhir
        if subscription.expires_at and timezone.now() < subscription.expires_at:
            raise ValidationError(
                f"Tidak bisa melakukan downgrade karena paket saat ini masih aktif hingga {subscription.expires_at.strftime('%d %B %Y')}"
            )
        
        # Validasi requirements sebelum downgrade
        errors = validate_downgrade_requirements(team, new_package)
        if errors:
            error_message = "Tidak dapat downgrade ke paket " + new_package.title() + ":\n" + "\n".join(f"• {err}" for err in errors)
            raise ValidationError(error_message)
    
    # Jika upgrade
    reset_start = direction == "upgrade"

    # Update subscription
    subscription.package = new_package
    subscription.billing_cycle = billing_cycle
    subscription.renew(reset_start=reset_start)
    return subscription

def check_feature_access(team, feature_key):
    rules = get_subscription_rules(team)
    return rules.get(feature_key, False)