from rest_framework.routers import DefaultRouter

from .views import NeedViewSet

router = DefaultRouter()
router.register("needs", NeedViewSet, basename="need")

urlpatterns = router.urls
