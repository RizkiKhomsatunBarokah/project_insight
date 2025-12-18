from django.contrib import admin
from . models import SurveyResponse, Answer, AnswerOption

admin.site.register(SurveyResponse)
admin.site.register(Answer)
admin.site.register(AnswerOption)