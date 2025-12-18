from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import SurveyAccessView, SurveyDistributionViewSet, SurveySubmitView, verify_survey_email,verify_survey_with_google,check_survey_access

router = DefaultRouter()
router.register(r"distributions", SurveyDistributionViewSet, basename="distribution")
urlpatterns = [
    path("", include(router.urls)),
    path("respond/<uuid:token>/verify/", verify_survey_email, name="verify-survey-email"),
    path("respond/<uuid:token>/", SurveyAccessView.as_view(), name="survey-access"),
    path("respond/", SurveyAccessView.as_view(), name="survey-access-public"),
    path("respond/<uuid:token>/submit/", SurveySubmitView.as_view(), name= "survey-submit"),
    path("respond/submit/", SurveySubmitView.as_view(), name="survey-submit-public"),
    path("respond/<uuid:token>/verify-google/", verify_survey_with_google, name="verify-survey-google"),
path("respond/<uuid:token>/check/", check_survey_access, name="check-survey-access"),
]