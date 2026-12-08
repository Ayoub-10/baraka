from rest_framework.routers import DefaultRouter

from .views import StatusHistoryViewSet

router = DefaultRouter()
router.register("history", StatusHistoryViewSet, basename="history")

urlpatterns = router.urls
