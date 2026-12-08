from rest_framework import mixins, viewsets

from common.permissions import IsAdmin

from .models import StatusHistory
from .serializers import StatusHistorySerializer


class StatusHistoryViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    """
    Journal global, en lecture seule et réservé à l'administrateur. Les autres
    utilisateurs consultent l'historique d'un objet via /needs/{id}/history/, etc.
    Aucun endpoint de modification ni de suppression n'existe (RG5, FC4).
    """

    serializer_class = StatusHistorySerializer
    permission_classes = [IsAdmin]
    filterset_fields = ("object_type", "object_id", "new_status")
    search_fields = ("comment",)

    def get_queryset(self):
        return StatusHistory.objects.select_related("author").order_by("-created_at", "-id")
