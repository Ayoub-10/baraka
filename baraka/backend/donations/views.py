from django.db import transaction
from django.db.models import Q
from rest_framework import mixins, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response

from common.permissions import IsAdmin, ReadOnlyOrAuthenticated, is_admin
from notifications.services import notify
from tracking.serializers import StatusHistorySerializer
from tracking.services import change_status, history_for, record_creation

from .filters import DonationFilter
from .models import Donation
from .serializers import DonationListSerializer, DonationSerializer


class DonationViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    mixins.UpdateModelMixin,
    viewsets.GenericViewSet,
):
    """Offres de dons (FP3, FP4). Pas de suppression : un don s'annule (RG5)."""

    permission_classes = [ReadOnlyOrAuthenticated]
    filterset_class = DonationFilter
    search_fields = ("title", "description", "commune")
    ordering_fields = ("created_at", "quantity", "expiry_date")

    def get_serializer_class(self):
        return DonationListSerializer if self.action == "list" else DonationSerializer

    def get_queryset(self):
        user = self.request.user
        qs = Donation.objects.select_related("donor", "donor__association_profile")
        public = Q(is_hidden=False) & ~Q(status="cancelled")
        if not user.is_authenticated:
            return qs.filter(public)
        if is_admin(user):
            return qs
        return qs.filter(public | Q(donor=user))

    def perform_create(self, serializer):
        user = self.request.user
        if user.role not in ("donor", "association"):
            raise PermissionDenied("Seuls les donateurs (particuliers, entreprises, associations) publient des dons.")
        with transaction.atomic():
            donation = serializer.save(donor=user, status=Donation.Status.PUBLISHED)
            record_creation(donation, "donation", user)

    def perform_update(self, serializer):
        donation = serializer.instance
        if donation.donor_id != self.request.user.pk:
            raise PermissionDenied("Vous ne pouvez modifier que vos propres dons.")
        if donation.status != "published" or donation.quantity_reserved > 0:
            raise ValidationError({"detail": "Un don déjà réservé ne peut plus être modifié."})
        serializer.save()

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        donation = self.get_object()
        if donation.donor_id != request.user.pk and not is_admin(request.user):
            raise PermissionDenied("Vous ne pouvez annuler que vos propres dons.")
        if donation.quantity_reserved > 0:
            raise ValidationError({"detail": "Ce don est déjà réservé pour un besoin et ne peut plus être annulé."})
        with transaction.atomic():
            change_status(donation, "donation", Donation.Status.CANCELLED, request.user,
                          comment=str(request.data.get("comment", "")))
            for pending in donation.matches.filter(status="proposed"):
                change_status(pending, "match", "cancelled", request.user, comment="Don annulé")
        return Response(DonationSerializer(donation, context={"request": request}).data)

    @action(detail=True, methods=["post"], permission_classes=[IsAdmin])
    def moderate(self, request, pk=None):
        donation = self.get_object()
        hidden = bool(request.data.get("hidden", True))
        donation.is_hidden = hidden
        donation.save(update_fields=["is_hidden", "updated_at"])
        if hidden:
            notify([donation.donor], "content_hidden", {"title": donation.title}, link=f"/dons/{donation.pk}")
        return Response(DonationSerializer(donation, context={"request": request}).data)

    @action(detail=True, methods=["get"])
    def history(self, request, pk=None):
        donation = self.get_object()
        return Response(StatusHistorySerializer(history_for("donation", donation.pk), many=True).data)

    @action(detail=True, methods=["get"])
    def matches(self, request, pk=None):
        from operations.serializers import MatchSerializer
        from operations.views import visible_matches

        donation = self.get_object()
        qs = visible_matches(request.user).filter(donation=donation)
        return Response(MatchSerializer(qs, many=True, context={"request": request}).data)
