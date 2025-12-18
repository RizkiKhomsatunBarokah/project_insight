from rest_framework.routers import DefaultRouter
from .views import RespondentViewSet

router = DefaultRouter()
router.register(r"", RespondentViewSet, basename="respondent")

urlpatterns=router.urls