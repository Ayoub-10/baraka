from rest_framework import generics, mixins, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from common.permissions import IsAdmin
from notifications.services import notify

from .models import AssociationProfile, User
from .serializers import (
    AdminAssociationSerializer,
    AdminUserSerializer,
    BarakaTokenSerializer,
    ChangePasswordSerializer,
    RegisterSerializer,
    UserSerializer,
)


class RegisterView(generics.CreateAPIView):
    serializer_class = RegisterSerializer
    permission_classes = [permissions.AllowAny]
    throttle_scope = "auth"


class LoginView(TokenObtainPairView):
    serializer_class = BarakaTokenSerializer
    throttle_scope = "auth"


class RefreshView(TokenRefreshView):
    throttle_scope = "auth"


class MeView(generics.RetrieveUpdateAPIView):
    serializer_class = UserSerializer

    def get_object(self):
        return self.request.user


class ChangePasswordView(APIView):
    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        request.user.set_password(serializer.validated_data["new_password"])
        request.user.save(update_fields=["password"])
        return Response(status=status.HTTP_204_NO_CONTENT)


class AdminUserViewSet(
    mixins.ListModelMixin, mixins.RetrieveModelMixin, mixins.UpdateModelMixin, viewsets.GenericViewSet
):
    """Gestion des comptes par l'administrateur (FP9). Pas de suppression : désactivation."""

    serializer_class = AdminUserSerializer
    permission_classes = [IsAdmin]
    queryset = User.objects.select_related("association_profile").order_by("-date_joined")
    filterset_fields = ("role", "is_active", "wilaya")
    search_fields = ("email", "first_name", "last_name", "association_profile__name")

    def perform_update(self, serializer):
        if serializer.instance.pk == self.request.user.pk and (
            serializer.validated_data.get("is_active") is False or
            serializer.validated_data.get("role", "admin") != "admin"
        ):
            raise ValidationError({"detail": "Vous ne pouvez pas désactiver ou rétrograder votre propre compte."})
        serializer.save()


class AdminAssociationViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    """Validation des associations (FP9, RG4)."""

    serializer_class = AdminAssociationSerializer
    permission_classes = [IsAdmin]
    queryset = AssociationProfile.objects.select_related("user").order_by("is_validated", "-created_at")
    filterset_fields = ("is_validated",)
    search_fields = ("name", "user__email", "registration_number")

    @action(detail=True, methods=["post"])
    def validate(self, request, pk=None):
        profile = self.get_object()
        profile.validate(request.user)
        notify([profile.user], "association_validated", {"title": profile.name}, link="/")
        return Response(self.get_serializer(profile).data)

    @action(detail=True, methods=["post"])
    def revoke(self, request, pk=None):
        profile = self.get_object()
        profile.revoke()
        notify([profile.user], "association_revoked", {"title": profile.name}, link="/")
        return Response(self.get_serializer(profile).data)
