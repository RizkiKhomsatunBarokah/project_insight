from celery import shared_task
from django.utils import timezone
from .models import SurveyDistribution, DistributionRespondent
from .views import send_survey_invitation

@shared_task
def update_distribution_status():
    now = timezone.now()

    # ambil distributions yg waktunya sudah tiba
    due_dists = SurveyDistribution.objects.filter(
        status="pending",
        schedule_date__isnull=False,
        schedule_date__lte=now
    )

    for dist in due_dists:
        dist.status = "sent"
        dist.save(update_fields=["status"])

        for dr in dist.distributionrespondent_set.filter(status="pending"):
            dr.status = "sent"
            dr.sent_at = now
            dr.save (update_fields = ["status", 'sent_at'])
            send_survey_invitation(dr)

    # tandai distribusi yang expired jadi failed
    DistributionRespondent.objects.filter(
        status="sent",
        sent_at__lte=now - timezone.timedelta(days=1)
    ).exclude(
        status="completed"
    ).update(status="failed")
