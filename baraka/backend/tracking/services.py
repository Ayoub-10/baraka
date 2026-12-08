"""
Point unique de changement de statut : chaque transition est contrôlée (RG7)
puis enregistrée dans l'historique avec sa date et son auteur (RG5).
"""
from rest_framework.exceptions import ValidationError

from .models import StatusHistory

# Transitions autorisées par type d'objet (RG7 + annulation / refus / modération).
TRANSITIONS = {
    "need": {
        "declared": {"validated", "rejected"},
        "validated": {"partially_covered", "covered", "closed"},
        "partially_covered": {"covered", "closed"},
        "covered": {"closed"},
        "rejected": set(),
        "closed": set(),
    },
    "donation": {
        "published": {"reserved", "cancelled"},
        "reserved": {"collected"},
        "collected": {"distributed"},
        "distributed": set(),
        "cancelled": set(),
    },
    "match": {
        "proposed": {"accepted", "refused", "cancelled"},
        "accepted": set(),
        "refused": set(),
        "cancelled": set(),
    },
    "operation": {
        "planned": {"in_progress", "completed", "cancelled"},
        "in_progress": {"completed", "cancelled"},
        "completed": set(),
        "cancelled": set(),
    },
}


def record_creation(obj, object_type, author, comment=""):
    """Enregistre l'état initial d'un objet (∅ → statut initial)."""
    return StatusHistory.objects.create(
        object_type=object_type,
        object_id=obj.pk,
        old_status="",
        new_status=obj.status,
        author=author if getattr(author, "is_authenticated", False) else None,
        comment=comment[:255],
    )


def change_status(obj, object_type, new_status, author, comment="", extra_fields=()):
    """
    Applique une transition de statut si elle est autorisée, sauvegarde l'objet
    et ajoute une ligne à l'historique. Retourne False si le statut est inchangé.
    """
    old_status = obj.status
    if old_status == new_status:
        return False
    allowed = TRANSITIONS[object_type].get(old_status, set())
    if new_status not in allowed:
        raise ValidationError(
            {"status": f"Transition interdite : « {old_status} » → « {new_status} »."}
        )
    obj.status = new_status
    update_fields = ["status", "updated_at", *extra_fields]
    obj.save(update_fields=update_fields)
    StatusHistory.objects.create(
        object_type=object_type,
        object_id=obj.pk,
        old_status=old_status,
        new_status=new_status,
        author=author if getattr(author, "is_authenticated", False) else None,
        comment=comment[:255],
    )
    return True


def history_for(object_type, object_id):
    return StatusHistory.objects.filter(object_type=object_type, object_id=object_id).select_related(
        "author"
    )
