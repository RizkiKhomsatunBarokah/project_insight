from rest_framework.routers import DefaultRouter
from .views import SurveyResponseViewSet

router = DefaultRouter()
router.register(r"", SurveyResponseViewSet, basename="response")

urlpatterns = router.urls