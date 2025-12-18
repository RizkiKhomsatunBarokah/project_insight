from rest_framework.routers import DefaultRouter
from django.urls import path
from .views import SurveyViewSet, QuestionViewSet, OptionViewSet, SurveyThemeDetailView, set_question_condition, get_conditional_questions, check_order_conflict

router = DefaultRouter()
router.register(r"surveys", SurveyViewSet, basename="survey")
router.register(r"questions", QuestionViewSet, basename="question")
router.register(r"options", OptionViewSet, basename="option")

urlpatterns = [
    path("surveys/<int:survey_id>/theme/", SurveyThemeDetailView.as_view(), name="survey-theme"),
    path("questions/<int:question_id>/condition/", set_question_condition, name="set-question-condition"),
    path("surveys/<int:survey_id>/conditional-questions/", get_conditional_questions, name="get-conditional-questions"),
    path("surveys/<int:survey_id>/check-order/", check_order_conflict, name="check-order-conflict"),
]

urlpatterns += router.urls