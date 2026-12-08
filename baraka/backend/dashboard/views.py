from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from common.permissions import IsAdmin

from . import services


class MySummaryView(APIView):
    """Tableau de bord personnel selon le rôle."""

    def get(self, request):
        return Response(services.user_summary(request.user))


class PublicStatsView(APIView):
    """Chiffres globaux anonymes (page Communauté)."""

    permission_classes = [AllowAny]

    def get(self, request):
        return Response(services.public_stats())


class AdminStatsView(APIView):
    """Tableau de bord de suivi réservé à l'administrateur (FP10)."""

    permission_classes = [IsAdmin]

    def get(self, request):
        return Response(services.admin_stats())
