from django.db import transaction
from django.db.models import Case, IntegerField, Q, Value, When
from django.utils import timezone
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response

from common.permissions import (
    IsAdmin,
    IsValidatedAssociationOrAdmin,
    ReadOnlyOrAuthenticated,
    is_admin,
    is_validated_association,
)
from notifications.services import notify
from tracking.serializers import StatusHistorySerializer
from tracking.services import change_status, history_for, record_creation

from .filters import NeedFilter
from .models import Need
from .serializers import NeedListSerializer, NeedSerializer

URGENCY_RANK = Case(
    When(urgency="critical", then=Value(0)),
    When(urgency="high", then=Value(1)),
    When(urgency="medium", then=Value(2)),
    default=Value(3),
    output_field=IntegerField(),
)


class NeedViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    mixins.UpdateModelMixin,
    viewsets.GenericViewSet,
):
    """
    Besoins (FP2, FP4). Pas de suppression : un besoin se clôture, afin de garder
    l'historique complet (RG5).
    """

    permission_classes = [ReadOnlyOrAuthenticated]
    filterset_class = NeedFilter
    search_fields = ("title", "description", "commune")
    ordering_fields = ("created_at", "urgency_rank", "quantity")

    def get_serializer_class(self):
        return NeedListSerializer if self.action == "list" else NeedSerializer

    def get_queryset(self):
        user = self.request.user
        qs = Need.objects.select_related("beneficiary", "validated_by", "validated_by__association_profile")
        qs = qs.annotate(urgency_rank=URGENCY_RANK)
        public = Q(status__in=Need.PUBLIC_STATUSES, is_hidden=False)
        if not user.is_authenticated:
            qs = qs.filter(public)
        elif is_admin(user):
            pass
        elif is_validated_association(user):
            # Les associations voient aussi les besoins à valider (RG1).
            qs = qs.filter(public | Q(status="declared", is_hidden=False) | Q(validated_by=user))
        else:
            qs = qs.filter(public | Q(beneficiary=user))
        ordering = self.request.query_params.get("ordering")
        return qs if ordering else qs.order_by("urgency_rank", "-created_at")

    def perform_create(self, serializer):
        user = self.request.user
        if user.role != "beneficiary":
            raise PermissionDenied("Seuls les bénéficiaires peuvent déclarer un besoin.")
        with transaction.atomic():
            need = serializer.save(beneficiary=user, status=Need.Status.DECLARED)
            record_creation(need, "need", user)

    def perform_update(self, serializer):
        need = serializer.instance
        if need.beneficiary_id != self.request.user.pk:
            raise PermissionDenied("Vous ne pouvez modifier que vos propres besoins.")
        if need.status != Need.Status.DECLARED:
            raise ValidationError({"detail": "Un besoin validé ne peut plus être modifié ; clôturez-le si nécessaire."})
        serializer.save()

    # --- Actions de cycle de vie ------------------------------------------
    @action(detail=True, methods=["post"], permission_classes=[IsValidatedAssociationOrAdmin])
    def validate(self, request, pk=None):
        need = self.get_object()
        with transaction.atomic():
            need.validated_by = request.user
            need.validated_at = timezone.now()
            change_status(
                need, "need", Need.Status.VALIDATED, request.user,
                extra_fields=("validated_by", "validated_at"),
            )
        notify([need.beneficiary], "need_validated", {"title": need.title}, link=f"/besoins/{need.pk}")
        return Response(NeedSerializer(need, context={"request": request}).data)

    @action(detail=True, methods=["post"], permission_classes=[IsValidatedAssociationOrAdmin])
    def reject(self, request, pk=None):
        need = self.get_object()
        reason = str(request.data.get("reason", "")).strip()
        if not reason:
            raise ValidationError({"reason": "Merci d'indiquer le motif du refus."})
        with transaction.atomic():
            need.rejection_reason = reason[:255]
            need.validated_by = request.user
            change_status(
                need, "need", Need.Status.REJECTED, request.user, comment=reason,
                extra_fields=("rejection_reason", "validated_by"),
            )
        notify([need.beneficiary], "need_rejected", {"title": need.title, "reason": reason},
               link=f"/besoins/{need.pk}")
        return Response(NeedSerializer(need, context={"request": request}).data)

    @action(detail=True, methods=["post"])
    def close(self, request, pk=None):
        need = self.get_object()
        user = request.user
        if not (need.beneficiary_id == user.pk or is_admin(user) or is_validated_association(user)):
            raise PermissionDenied("Vous ne pouvez pas clôturer ce besoin.")
        if need.matches.filter(status="accepted").exclude(stage="distributed").exists():
            raise ValidationError(
                {"detail": "Des dons réservés sont encore en cours d'acheminement pour ce besoin (FC8)."}
            )
        with transaction.atomic():
            change_status(need, "need", Need.Status.CLOSED, user, comment=str(request.data.get("comment", "")))
            for pending in need.matches.filter(status="proposed"):
                change_status(pending, "match", "cancelled", user, comment="Besoin clôturé")
        notify([need.beneficiary], "need_closed", {"title": need.title}, link=f"/besoins/{need.pk}", exclude=user)
        return Response(NeedSerializer(need, context={"request": request}).data)

    @action(detail=True, methods=["post"], permission_classes=[IsAdmin])
    def moderate(self, request, pk=None):
        """Masquer ou réafficher un contenu (FP9 : modération)."""
        need = self.get_object()
        hidden = bool(request.data.get("hidden", True))
        need.is_hidden = hidden
        need.save(update_fields=["is_hidden", "updated_at"])
        if hidden:
            notify([need.beneficiary], "content_hidden", {"title": need.title}, link=f"/besoins/{need.pk}")
        return Response(NeedSerializer(need, context={"request": request}).data)

    @action(detail=True, methods=["get"])
    def history(self, request, pk=None):
        need = self.get_object()
        return Response(StatusHistorySerializer(history_for("need", need.pk), many=True).data)

    @action(detail=True, methods=["get"])
    def matches(self, request, pk=None):
        from operations.serializers import MatchSerializer
        from operations.views import visible_matches

        need = self.get_object()
        qs = visible_matches(request.user).filter(need=need)
        return Response(MatchSerializer(qs, many=True, context={"request": request}).data,
                        status=status.HTTP_200_OK)
