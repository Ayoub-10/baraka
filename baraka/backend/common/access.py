"""Règles d'accès aux coordonnées personnelles (RG6, FC3)."""
from .permissions import is_admin, is_validated_association


def can_see_need_private(user, need):
    if not (user and user.is_authenticated):
        return False
    if need.beneficiary_id == user.pk or is_admin(user) or is_validated_association(user):
        return True
    return need.matches.filter(status="accepted", donation__donor=user).exists()


def can_see_donation_private(user, donation):
    if not (user and user.is_authenticated):
        return False
    if donation.donor_id == user.pk or is_admin(user) or is_validated_association(user):
        return True
    return donation.matches.filter(status="accepted", need__beneficiary=user).exists()
