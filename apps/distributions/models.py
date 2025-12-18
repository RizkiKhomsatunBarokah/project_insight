import uuid
from django.db import models
from apps.respondents.models import Respondent
from apps.surveys.models import Survey

class SurveyDistribution(models.Model):
    STATUS_CHOICES = [
        ("pending", "Pending"),
        ("sent", "Sent"),
        ("delivered", "Delivered"),
        ("failed", "Failed"),
    ]

    respondents = models.ManyToManyField(Respondent, related_name="distributions", through='DistributionRespondent')
    survey = models.ForeignKey(Survey, on_delete=models.CASCADE, related_name="distributions")
    schedule_date = models.DateTimeField(blank=True, null=True)
    sent_at = models.DateTimeField(blank=True, null=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="pending")
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.survey.title} -> Distribution #{self.id}"
    
    def get_respondent_count(self):
        return self.respondents.count()

class DistributionRespondent(models.Model):
    STATUS_CHOICES = [
        ("pending", "Pending"),
        ("sent", "Sent"),
        ("delivered", "Delivered"),
        ("completed", "Completed"),
        ("failed", "Failed"),
    ]
    distribution = models.ForeignKey(SurveyDistribution, on_delete=models.CASCADE)
    respondent = models.ForeignKey(Respondent, on_delete=models.CASCADE)
    token = models.UUIDField(default=uuid.uuid4, editable=False, unique=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="pending")
    sent_at = models.DateTimeField(blank=True, null=True)
    submitted_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        unique_together = ['distribution', 'respondent']
    
    def __str__(self):
        return f"{self.distribution.id} -> {self.respondent.name} ({self.status})"
    
    def get_link(self):
        return f"http://localhost:3000/respond/{self.token}"
    
    def has_submitted(self):
        return self.status == "completed" and self.submitted_at is not None