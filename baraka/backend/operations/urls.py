from rest_framework.routers import DefaultRouter

from .views import MatchViewSet, OperationViewSet

router = DefaultRouter()
router.register("matches", MatchViewSet, basename="match")
router.register("operations", OperationViewSet, basename="operation")

urlpatterns = router.urls
