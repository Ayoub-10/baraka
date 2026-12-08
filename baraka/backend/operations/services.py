"""
Règles métier de la mise en relation (FP5) et des opérations (FP6).

Toutes les écritures qui touchent aux quantités sont faites dans une transaction
avec verrouillage des lignes (select_for_update) : pas de quantité négative ni de
sur-affectation d'un don (FC8).
"""
from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied, ValidationError

from common.permissions import is_admin, is_validated_association
from donations.models import Donation
from needs.models import Need
from notifications.services import notify
from tracking.models import StatusHistory
from tracking.services import change_status, record_creation

from .models import Match, Operation

STAGE_ORDER = {"reserved": 0, "collected": 1, "distributed": 2}


# --------------------------------------------------------------------------- #
# Mise en relation
# --------------------------------------------------------------------------- #
def can_propose(user, donation, need):
    return (
        donation.donor_id == user.pk
        or need.beneficiary_id == user.pk
        or is_validated_association(user)
        or is_admin(user)
    )


def proposed_by_donor(match):
    return match.proposed_by_id == match.donation.donor_id


def can_decide(user, match):
    """La décision revient à « l'autre partie » que celle qui a proposé."""
    if is_admin(user):
        return True
    if match.proposed_by_id == user.pk:
        return False
    if proposed_by_donor(match):
        return match.need.beneficiary_id == user.pk or is_validated_association(user)
    return match.donation.donor_id == user.pk


def deciders(match):
    if proposed_by_donor(match):
        people = [match.need.beneficiary]
        if match.need.validated_by and match.need.validated_by.role == "association":
            people.append(match.need.validated_by)
        return people
    return [match.donation.donor]


def _check_quantities(donation, need, quantity):
    errors = {}
    if donation.is_hidden or donation.status not in Donation.OPEN_STATUSES:
        errors["donation"] = "Ce don n'est plus disponible."
    if need.is_hidden or need.status not in Need.OPEN_STATUSES:
        errors["need"] = "Ce besoin n'est pas ouvert aux contributions (RG1)."
    if donation.category != need.category:
        errors["category"] = "Le don et le besoin doivent appartenir à la même catégorie (RG2)."
    if quantity < 1:
        errors["quantity"] = "La quantité doit être positive."
    elif quantity > donation.quantity_available:
        errors["quantity"] = (
            f"Quantité supérieure à la quantité disponible du don ({donation.quantity_available})."
        )
    elif quantity > need.quantity_remaining:
        errors["quantity"] = (
            f"Quantité supérieure à la quantité restante du besoin ({need.quantity_remaining})."
        )
    if errors:
        raise ValidationError(errors)


@transaction.atomic
def propose_match(user, donation, need, quantity, message=""):
    if not can_propose(user, donation, need):
        raise PermissionDenied("Vous ne pouvez pas proposer cette mise en relation.")
    _check_quantities(donation, need, quantity)
    if Match.objects.filter(donation=donation, need=need, status="proposed").exists():
        raise ValidationError({"detail": "Une proposition est déjà en attente pour ce don et ce besoin."})
    match = Match.objects.create(
        donation=donation, need=need, quantity=quantity, message=message[:255], proposed_by=user
    )
    record_creation(match, "match", user)
    notify(
        deciders(match),
        "match_proposed",
        {"title": need.title, "donation": donation.title, "quantity": quantity, "unit": donation.unit},
        link="/mises-en-relation",
        exclude=user,
    )
    return match


@transaction.atomic
def accept_match(user, match):
    match = Match.objects.select_for_update().select_related(
        "donation", "need", "need__beneficiary", "donation__donor"
    ).get(pk=match.pk)
    if not can_decide(user, match):
        raise PermissionDenied("Vous ne pouvez pas décider de cette mise en relation.")
    if match.status != "proposed":
        raise ValidationError({"status": "Cette proposition a déjà été traitée."})

    donation = Donation.objects.select_for_update().get(pk=match.donation_id)
    need = Need.objects.select_for_update().get(pk=match.need_id)
    _check_quantities(donation, need, match.quantity)

    donation.quantity_reserved += match.quantity
    donation.save(update_fields=["quantity_reserved", "updated_at"])
    need.quantity_covered += match.quantity
    need.save(update_fields=["quantity_covered", "updated_at"])

    match.decided_by = user
    match.decided_at = timezone.now()
    change_status(match, "match", "accepted", user, extra_fields=("decided_by", "decided_at"))

    if donation.status == "published":
        change_status(donation, "donation", "reserved", user, comment=f"Besoin #{need.pk}")
    new_need_status = "covered" if need.quantity_remaining == 0 else "partially_covered"
    change_status(need, "need", new_need_status, user, comment=f"Don #{donation.pk}")

    params = {"title": need.title, "donation": donation.title, "quantity": match.quantity, "unit": donation.unit}
    notify([match.proposed_by], "match_accepted", params, link="/mises-en-relation", exclude=user)
    notify([donation.donor], "donation_reserved", params, link=f"/dons/{donation.pk}", exclude=user)
    if new_need_status == "covered":
        notify([need.beneficiary], "need_covered", params, link=f"/besoins/{need.pk}", exclude=user)
    return match


@transaction.atomic
def refuse_match(user, match, reason=""):
    match = Match.objects.select_for_update().select_related("donation", "need").get(pk=match.pk)
    if not can_decide(user, match):
        raise PermissionDenied("Vous ne pouvez pas décider de cette mise en relation.")
    match.decided_by = user
    match.decided_at = timezone.now()
    match.decision_reason = reason[:255]
    change_status(
        match, "match", "refused", user, comment=reason,
        extra_fields=("decided_by", "decided_at", "decision_reason"),
    )
    notify(
        [match.proposed_by], "match_refused",
        {"title": match.need.title, "donation": match.donation.title, "reason": reason},
        link="/mises-en-relation", exclude=user,
    )
    return match


@transaction.atomic
def cancel_match(user, match):
    match = Match.objects.select_for_update().get(pk=match.pk)
    if match.proposed_by_id != user.pk and not is_admin(user):
        raise PermissionDenied("Seul l'auteur de la proposition peut l'annuler.")
    change_status(match, "match", "cancelled", user)
    return match


# --------------------------------------------------------------------------- #
# Opérations de collecte et de distribution
# --------------------------------------------------------------------------- #
def required_stage(op_type):
    return "reserved" if op_type == "collection" else "collected"


def eligible_matches(op_type, exclude_operation=None):
    """Appariements acceptés prêts pour ce type d'opération et non déjà planifiés."""
    busy = Operation.objects.filter(type=op_type, status__in=Operation.ACTIVE_STATUSES)
    if exclude_operation is not None:
        busy = busy.exclude(pk=exclude_operation.pk)
    return (
        Match.objects.filter(status="accepted", stage=required_stage(op_type))
        .exclude(operations__in=busy)
        .select_related("donation", "need")
        .distinct()
    )


def validate_matches_for(op_type, matches, operation=None):
    eligible_ids = set(eligible_matches(op_type, operation).values_list("pk", flat=True))
    invalid = [m.pk for m in matches if m.pk not in eligible_ids]
    if invalid:
        raise ValidationError(
            {"match_ids": f"Mises en relation non éligibles pour cette opération : {invalid}."}
        )


def can_manage_operation(user, operation):
    return is_admin(user) or (
        operation.association_id == user.pk and is_validated_association(user)
    )


def notify_operation(operation, kind, author):
    people = []
    for match in operation.matches.select_related("donation__donor", "need__beneficiary"):
        people.append(match.donation.donor if operation.type == "collection" else match.need.beneficiary)
    people.extend(operation.volunteers.all())
    people.append(operation.responsible)
    notify(
        people, kind,
        {"title": operation.title, "type": operation.type, "status": operation.status,
         "date": operation.scheduled_at.isoformat()},
        link=f"/operations/{operation.pk}", exclude=author,
    )


def _sync_donation_status(donation, author, comment):
    stages = list(donation.matches.filter(status="accepted").values_list("stage", flat=True))
    if not stages:
        return
    target = min(stages, key=STAGE_ORDER.get)
    path = ["reserved", "collected", "distributed"]
    if donation.status not in path:
        return
    for step in path[path.index(donation.status) + 1 : path.index(target) + 1]:
        change_status(donation, "donation", step, author, comment=comment)
        kind = "donation_collected" if step == "collected" else "donation_distributed"
        notify([donation.donor], kind, {"title": donation.title}, link=f"/dons/{donation.pk}")


def _maybe_close_need(need, author, comment):
    if need.status != "covered":
        return
    pending = need.matches.filter(status="accepted").exclude(stage="distributed").exists()
    if not pending:
        change_status(need, "need", "closed", author, comment=comment)
        notify([need.beneficiary], "need_closed", {"title": need.title}, link=f"/besoins/{need.pk}")


@transaction.atomic
def complete_operation(user, operation):
    """Fin d'opération : avance chaque appariement d'une étape et répercute sur dons et besoins."""
    next_stage = "collected" if operation.type == "collection" else "distributed"
    comment = f"Opération #{operation.pk}"
    matches = list(operation.matches.select_for_update().select_related("donation", "need"))
    for match in matches:
        if match.status != "accepted" or STAGE_ORDER[match.stage] >= STAGE_ORDER[next_stage]:
            continue
        old_stage = match.stage
        match.stage = next_stage
        match.save(update_fields=["stage", "updated_at"])
        StatusHistory.objects.create(
            object_type="match", object_id=match.pk, old_status=old_stage,
            new_status=next_stage, author=user, comment=comment,
        )
    for donation in {m.donation_id: m.donation for m in matches}.values():
        donation.refresh_from_db()
        _sync_donation_status(donation, user, comment)
    if operation.type == "distribution":
        for need in {m.need_id: m.need for m in matches}.values():
            need.refresh_from_db()
            _maybe_close_need(need, user, comment)
    change_status(operation, "operation", "completed", user)
    notify_operation(operation, "operation_updated", user)
    return operation
