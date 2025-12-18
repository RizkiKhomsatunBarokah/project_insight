from django.db import models
from apps.surveys.models import Survey, Question, Option
from apps.users.models import Team
from apps.respondents.models import Respondent

class SurveyResponse(models.Model):
    survey = models.ForeignKey(Survey, on_delete=models.CASCADE)
    respondent = models.ForeignKey(Respondent, on_delete=models.CASCADE, null=True, blank=True, related_name="responses")
    submitted_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Response for {self.survey.title} at {self.submitted_at}"
    
class Answer(models.Model):
    response = models.ForeignKey(SurveyResponse, on_delete=models.CASCADE, related_name="answers")
    question = models.ForeignKey(Question, on_delete=models.CASCADE)
    answer_value = models.TextField(blank=True, null=True)

    def __str__(self):
        return f"Answer Q{self.question.id} - R{self.response.id}"
    
class AnswerOption(models.Model):
    answer = models.ForeignKey(Answer, on_delete=models.CASCADE, related_name="selected_options")
    option = models.ForeignKey(Option, on_delete=models.CASCADE)

    def __str__(self):
        return f"{self.answer} -> {self.option.option_text}"