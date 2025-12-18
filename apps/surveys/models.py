from django.db import models
from apps.users.models import Team
from django.utils import timezone
from django.conf import settings

class Survey(models.Model):
    STATUS_CHOICES = [
        ("draft", "Draft"),
        ("active", "Active"),
        ("closed", "Closed"),
    ]
    team = models.ForeignKey(Team, on_delete=models.CASCADE)
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True, null=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="draft")
    distribution_type = models.CharField(max_length=20, choices=[("private", "Private"), ("public", "Public")], default="private")
    start_date = models.DateTimeField(null=True, blank=True)
    end_date = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.title
    
    def get_status(self):
        now = timezone.now()
        if not self.start_date:
            return "draft"
        if self.start_date and now < self.start_date:
            return "draft"
        if self.end_date and now > self.end_date:
            return "closed"
        return "active"
    
    def is_active(self):
        return self.get_status() == "active"

class Question(models.Model):
    QUESTION_TYPE_CHOICES = [
        ("short_text", "Short Text"),
        ("long_text", "Long Text"),
        ("multiple_choice", "Multiple Choice"),
        ("checkbox", "Checkbox"),
        ("rating", "Rating"),
    ]
    survey = models.ForeignKey(Survey, on_delete=models.CASCADE, related_name="questions")
    question_text = models.TextField()
    question_type = models.CharField(max_length=30, choices=QUESTION_TYPE_CHOICES)
    order = models.IntegerField()
    #conditional logik
    has_condition = models.BooleanField(default=False)
    condition_question = models.ForeignKey('self', on_delete=models.SET_NULL, null=True, blank=True, related_name='dependent_questions', help_text="Pertanyaan yang menjadi kondisi untuk menampilkan pertanyaan ini")
    condition_operator = models.CharField(
        max_length=20,
        choices=[
            ("equals", "Sama dengan"),
            ("not_equals", "Tidak sama dengan"),
            ("contains", "Mengandung"),
        ],
        null=True, blank=True
    )
    condition_value = models.JSONField(null=True, blank=True, help_text="Nilai yang harus dipenuhi")

    def __str__(self):
        return self.question_text[:50]
    
    #fungsi untuk menampilkan pertanyaan tergantung dengan jawaban respondent
    def should_display(self, respondent_answers):
        if not self.has_condition or not self.condition_question:
            return True
        
        condition_q_id = self.condition_question.id

        #jika pertanyaan kondisi belum dijawab, jangan ditampilkan
        if condition_q_id not in respondent_answers:
            return False
        
        user_answer = respondent_answers[condition_q_id]
        condition_val = self.condition_value

        if self.condition_operator == "equals":
            if isinstance(condition_val, list):
                #untuk multiple/checkbox
                return user_answer in condition_val
            else:
                #untuk texr/string
                return str(user_answer) == str(condition_val)
        elif self.condition_operator == "not_equals":
            if isinstance(condition_val, list):
                return user_answer not in condition_val
            else:
                return str(user_answer) != str(condition_val)
        elif self.condition_operator == "contains":
            return str(condition_val).lower() in str(user_answer).lower()
        return True
    
    @staticmethod
    def reorder_questions(survey, new_order, old_order=None, exclude_question_id=None):

        #insert baru (tidak ada old_order)
        if old_order is None:
            question_to_shift = Question.objects.filter(survey=survey, order__gte= new_order)

            for q in question_to_shift.order_by('-order'):
                q.order += 1
                q.save(update_fields=['order'])
        
        elif new_order < old_order:
            question_to_shift = Question.objects.filter(survey=survey, order__gte=new_order, order__lt = old_order)
            #exclude pertanyaan yang sedang di pindahkan
            if exclude_question_id:
                question_to_shift = question_to_shift.exclude(id=exclude_question_id)

            for q in question_to_shift.order_by('-order'):
                q.order += 1
                q.save(update_fields=['order'])
        
        elif new_order > old_order:
            question_to_shift = Question.objects.filter(survey=survey, order__gt=old_order, order__lte=new_order)

            #exclude pertanyaan yang sedang di pindahkan
            if exclude_question_id:
                question_to_shift = question_to_shift.exclude(id=exclude_question_id)
            
            for q in question_to_shift.order_by('order'):
                q.order -= 1
                q.save(update_fields=['order'])
                
    def has_dependent_questions(self):
        """Check if this question is used as condition by other questions"""
        return self.dependent_questions.exists()
    
    def get_max_dependent_order(self):
        """Get maximum order from questions that depend on this question"""
        if not self.has_dependent_questions():
            return None
        return self.dependent_questions.aggregate(
            max_order=models.Max('order')
        )['max_order']

class Option(models.Model):
    question = models.ForeignKey(Question, on_delete=models.CASCADE, related_name="options")
    option_text = models.CharField(max_length=255)

    def __str__(self):
        return self.option_text

class SurveyTheme(models.Model):
    survey = models.OneToOneField("surveys.Survey", on_delete=models.CASCADE, related_name="theme")
    primary_color = models.CharField(max_length=20, default="#4f46e5")
    background_color = models.CharField(max_length=20, default="#ffffff")
    text_color = models.CharField(max_length=20, default="#000000")
    logo = models.ImageField(upload_to="survey_logos/", blank=True, null=True)
    font_family = models.CharField(max_length=50, default="Inter")

    def __str__(self):
        return f"Theme for {self.survey.title}"