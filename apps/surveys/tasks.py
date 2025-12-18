from celery import shared_task
from django.utils import timezone
from .models import Survey
from apps.webhooks.models import Webhook
from apps.webhooks.utils import send_webhook

@shared_task
def update_survey_status():
    now = timezone.now()
    surveys = Survey.objects.all()
    print(f"[DEBUG] Running update_survey_status at {now}, total surveys={surveys.count()}")

    for survey in surveys:
        old_status = survey.status
        new_status = survey.status

        print(f"[DEBUG] Survey {survey.id} ({survey.title}) | current={old_status} | start={survey.start_date} | end={survey.end_date}")

        if not survey.start_date:
            new_status = "draft"
        elif survey.start_date and now < survey.start_date:
            new_status = "draft"
        elif survey.end_date and now > survey.end_date:
            new_status = "closed"
        else:
            new_status = "active"

        print(f"[DEBUG] Survey {survey.id} | evaluated new_status={new_status}")

        if old_status != new_status:
            print(f"[DEBUG] Status CHANGED! {old_status} -> {new_status}")
            survey.status = new_status
            survey.save(update_fields=["status"])

            event_map = {
                "active": ("survey.published", "published_at"),
                "closed": ("survey.closed", "closed_at"),
            }

            event_info = event_map.get(new_status)
            if event_info:
                event_name, timestamp_key = event_info
                webhooks = Webhook.objects.filter(team=survey.team, event=event_name)
                print(f"[DEBUG] Triggering {event_name} to {webhooks.count()} webhooks")
                for wb in webhooks:
                    print(f"[DEBUG] Sending to {wb.url}")
                    send_webhook(wb, {
                        "event": event_name,
                        "survey_id": str(survey.id),
                        "title": survey.title,
                        timestamp_key: now.isoformat(),
                    })
