from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import (
    AdminAssociationViewSet,
    AdminUserViewSet,
    ChangePasswordView,
    LoginView,
    MeView,
    RefreshView,
    RegisterView,
)

router = DefaultRouter()
router.register("admin/users", AdminUserViewSet, basename="admin-user")
router.register("admin/associations", AdminAssociationViewSet, basename="admin-association")

urlpatterns = [
    path("register/", RegisterView.as_view(), name="register"),
    path("token/", LoginView.as_view(), name="token"),
    path("token/refresh/", RefreshView.as_view(), name="token-refresh"),
    path("me/", MeView.as_view(), name="me"),
    path("me/password/", ChangePasswordView.as_view(), name="change-password"),
    *router.urls,
]
