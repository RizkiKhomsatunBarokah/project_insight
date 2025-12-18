from django.db.models.signals import post_save
from django.dispatch import receiver
from apps.users.models import Team
from .models import Subscription

@receiver(post_save, sender=Team)
def create_default_subscription(sender, instance, created, **kwargs):
    if created:
        Subscription.objects.create(team=instance, package="starter")