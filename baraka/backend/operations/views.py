from django.db import transaction
from django.db.models import F, Q
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response

from common.permissions import IsValidatedAssociationOrAdmin, is_admin, is_validated_association
from tracking.serializers import StatusHistorySerializer
from tracking.services import change_status, history_for, record_creation

from . import services
from .models import Match, Operation
from .serializers import MatchCreateSerializer, MatchSerializer, OperationSerializer


def visible_matches(user):
    qs = Match.objects.select_related(
        "donation", "need", "proposed_by", "donation__donor", "need__beneficiary"
    )
    if is_admin(user) or is_validated_association(user):
        return qs
    return qs.filter(Q(donation__donor=user) | Q(need__beneficiary=user) | Q(proposed_by=user))


class MatchViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    """Mise en relation don ↔ besoin : proposition, acceptation ou refus (FP5)."""

    serializer_class = MatchSerializer
    filterset_fields = ("status", "stage", "need", "donation")
    search_fields = ("donation__title", "need__title")

    def get_queryset(self):
        user = self.request.user
        qs = visible_matches(user)
        box = self.request.query_params.get("box")
        if box == "outgoing":
            qs = qs.filter(proposed_by=user)
        elif box == "incoming":
            from_donor = Q(proposed_by=F("donation__donor"))
            if is_admin(user):
                decidable = Q()
            elif is_validated_association(user):
                decidable = from_donor | Q(donation__donor=user)
            else:
                decidable = (from_donor & Q(need__beneficiary=user)) | (~from_donor & Q(donation__donor=user))
            qs = qs.filter(decidable, status="proposed").exclude(proposed_by=user)
        return qs

    def create(self, request, *args, **kwargs):
        serializer = MatchCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        match = services.propose_match(
            request.user, data["donation"], data["need"], data["quantity"], data.get("message", "")
        )
        return Response(MatchSerializer(match, context={"request": request}).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"])
    def accept(self, request, pk=None):
        match = services.accept_match(request.user, self.get_object())
        return Response(MatchSerializer(match, context={"request": request}).data)

    @action(detail=True, methods=["post"])
    def refuse(self, request, pk=None):
        match = services.refuse_match(request.user, self.get_object(), str(request.data.get("reason", "")))
        return Response(MatchSerializer(match, context={"request": request}).data)

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        match = services.cancel_match(request.user, self.get_object())
        return Response(MatchSerializer(match, context={"request": request}).data)

    @action(detail=True, methods=["get"])
    def history(self, request, pk=None):
        match = self.get_object()
        return Response(StatusHistorySerializer(history_for("match", match.pk), many=True).data)


class OperationViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    mixins.UpdateModelMixin,
    viewsets.GenericViewSet,
):
    """Collectes et distributions (FP6). Création réservée aux associations validées (RG4)."""

    serializer_class = OperationSerializer
    filterset_fields = ("type", "status", "wilaya")
    search_fields = ("title", "location")
    ordering_fields = ("scheduled_at", "created_at")

    def get_permissions(self):
        if self.action in ("create", "eligible_matches"):
            return [IsValidatedAssociationOrAdmin()]
        return super().get_permissions()

    def get_queryset(self):
        user = self.request.user
        qs = Operation.objects.select_related("association", "responsible").prefetch_related("volunteers")
        if is_admin(user):
            return qs
        if user.role == "association":
            return qs.filter(association=user)
        if user.role == "volunteer":
            return qs.filter(Q(status__in=Operation.ACTIVE_STATUSES) | Q(volunteers=user) | Q(responsible=user)).distinct()
        return qs.filter(
            Q(matches__donation__donor=user) | Q(matches__need__beneficiary=user) | Q(responsible=user)
        ).distinct()

    def perform_create(self, serializer):
        user = self.request.user
        if not is_validated_association(user) and not is_admin(user):
            raise PermissionDenied("Seules les associations validées organisent des opérations (RG4).")
        with transaction.atomic():
            matches = serializer.validated_data.pop("match_ids")
            responsible = serializer.validated_data.pop("responsible", None) or user
            operation = serializer.save(association=user, responsible=responsible)
            operation.matches.set(matches)
            record_creation(operation, "operation", user)
        services.notify_operation(operation, "operation_planned", user)

    def perform_update(self, serializer):
        operation = serializer.instance
        if not services.can_manage_operation(self.request.user, operation):
            raise PermissionDenied("Seule l'association responsable peut modifier cette opération.")
        if operation.status != "planned":
            raise ValidationError({"detail": "Seule une opération planifiée peut être modifiée."})
        with transaction.atomic():
            matches = serializer.validated_data.pop("match_ids", None)
            operation = serializer.save()
            if matches is not None:
                operation.matches.set(matches)
        services.notify_operation(operation, "operation_updated", self.request.user)

    # --- Cycle de vie ----------------------------------------------------
    def _manageable(self):
        operation = self.get_object()
        if not services.can_manage_operation(self.request.user, operation):
            raise PermissionDenied("Seule l'association responsable peut mettre à jour cette opération.")
        return operation

    def _respond(self, operation):
        operation.refresh_from_db()
        return Response(OperationSerializer(operation, context={"request": self.request}).data)

    @action(detail=True, methods=["post"])
    def start(self, request, pk=None):
        operation = self._manageable()
        with transaction.atomic():
            change_status(operation, "operation", "in_progress", request.user)
        services.notify_operation(operation, "operation_updated", request.user)
        return self._respond(operation)

    @action(detail=True, methods=["post"])
    def complete(self, request, pk=None):
        operation = self._manageable()
        if operation.status not in Operation.ACTIVE_STATUSES:
            raise ValidationError({"status": "Cette opération est déjà terminée ou annulée."})
        services.complete_operation(request.user, operation)
        return self._respond(operation)

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        operation = self._manageable()
        with transaction.atomic():
            change_status(operation, "operation", "cancelled", request.user,
                          comment=str(request.data.get("comment", "")))
        services.notify_operation(operation, "operation_updated", request.user)
        return self._respond(operation)

    @action(detail=True, methods=["post"])
    def join(self, request, pk=None):
        operation = self.get_object()
        if request.user.role != "volunteer":
            raise PermissionDenied("Seuls les bénévoles peuvent rejoindre une opération.")
        if operation.status not in Operation.ACTIVE_STATUSES:
            raise ValidationError({"detail": "Cette opération n'accepte plus de bénévoles."})
        if operation.max_volunteers and operation.volunteers.count() >= operation.max_volunteers:
            raise ValidationError({"detail": "Le nombre maximum de bénévoles est atteint."})
        operation.volunteers.add(request.user)
        return self._respond(operation)

    @action(detail=True, methods=["post"])
    def leave(self, request, pk=None):
        operation = self.get_object()
        if operation.responsible_id == request.user.pk:
            raise ValidationError({"detail": "Le responsable ne peut pas quitter l'opération."})
        operation.volunteers.remove(request.user)
        return self._respond(operation)

    @action(detail=True, methods=["get"])
    def history(self, request, pk=None):
        operation = self.get_object()
        return Response(StatusHistorySerializer(history_for("operation", operation.pk), many=True).data)

    @action(detail=False, methods=["get"], url_path="eligible-matches")
    def eligible_matches(self, request):
        op_type = request.query_params.get("type", "collection")
        if op_type not in ("collection", "distribution"):
            raise ValidationError({"type": "Type invalide."})
        qs = services.eligible_matches(op_type).select_related("proposed_by", "donation__donor", "need__beneficiary")
        return Response(MatchSerializer(qs, many=True, context={"request": request}).data)
