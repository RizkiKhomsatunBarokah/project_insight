import uuid
from django.db import models
from apps.users.models import Team

class Webhook(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    EVENT_CHOICES = [
        ("response.new", "Response Created"),
        ("survey.published", "Survey Published"),
        ("survey.closed", "Survey Closed"),
        ("respondent.create", "Respondent Created"),
    ]
    team = models.ForeignKey(Team, on_delete=models.CASCADE, related_name="webhooks")
    url = models.URLField()
    event = models.CharField(max_length=50, choices=EVENT_CHOICES)
    secret = models.CharField(max_length=255)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.team.name_team} -> {self.event}"