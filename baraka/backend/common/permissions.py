"""Permissions DRF par rôle, vérifiées côté serveur sur chaque endpoint (FC2)."""
from rest_framework.permissions import SAFE_METHODS, BasePermission


def is_admin(user):
    return bool(user and user.is_authenticated and (user.role == "admin" or user.is_superuser))


def is_validated_association(user):
    """RG4 : seule une association validée par l'administrateur a des droits d'organisation."""
    if not (user and user.is_authenticated and user.role == "association"):
        return False
    profile = getattr(user, "association_profile", None)
    return bool(profile and profile.is_validated)


class IsAdmin(BasePermission):
    message = "Réservé à l'administrateur."

    def has_permission(self, request, view):
        return is_admin(request.user)


class IsDonor(BasePermission):
    message = "Réservé aux donateurs."

    def has_permission(self, request, view):
        return bool(request.user.is_authenticated and request.user.role == "donor")


class IsBeneficiary(BasePermission):
    message = "Réservé aux bénéficiaires."

    def has_permission(self, request, view):
        return bool(request.user.is_authenticated and request.user.role == "beneficiary")


class IsValidatedAssociation(BasePermission):
    message = "Réservé aux associations validées par l'administrateur (RG4)."

    def has_permission(self, request, view):
        return is_validated_association(request.user)


class IsValidatedAssociationOrAdmin(BasePermission):
    message = "Réservé aux associations validées et à l'administrateur."

    def has_permission(self, request, view):
        return is_validated_association(request.user) or is_admin(request.user)


class ReadOnlyOrAuthenticated(BasePermission):
    """Lecture publique (consultation, FP4), écriture réservée aux utilisateurs connectés."""

    def has_permission(self, request, view):
        if request.method in SAFE_METHODS:
            return True
        return bool(request.user and request.user.is_authenticated)
