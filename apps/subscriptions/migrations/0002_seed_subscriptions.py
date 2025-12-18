from django.db import migrations
from django.utils import timezone

def seed_subscriptions(apps, schema_editor):
    Team = apps.get_model("users", "Team")
    Subscription = apps.get_model("subscriptions", "Subscription")

    for team in Team.objects.all():
        # cek kalau tim belum punya subscription
        if not Subscription.objects.filter(team=team).exists():
            Subscription.objects.create(
                team=team,
                package="starter",   # default untuk semua tim lama
                started_at=timezone.now(),
                expires_at=None,
                active=True,
            )

class Migration(migrations.Migration):

    dependencies = [
        ("subscriptions", "0001_initial"),
        ("users", "0001_initial"),  # sesuaikan dengan migration awal users
    ]

    operations = [
        migrations.RunPython(seed_subscriptions, reverse_code=migrations.RunPython.noop),
    ]
