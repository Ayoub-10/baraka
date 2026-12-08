from django.conf import settings
from django.db import models


class Notification(models.Model):
    """
    Notification dans la plateforme (FP8). Le texte est construit côté frontend à partir
    de `kind` et `params`, ce qui permet de l'afficher en français, anglais ou arabe.
    """

    class Kind(models.TextChoices):
        NEED_VALIDATED = "need_validated", "Besoin validé"
        NEED_REJECTED = "need_rejected", "Besoin refusé"
        NEED_COVERED = "need_covered", "Besoin couvert"
        NEED_CLOSED = "need_closed", "Besoin clôturé"
        MATCH_PROPOSED = "match_proposed", "Mise en relation proposée"
        MATCH_ACCEPTED = "match_accepted", "Mise en relation acceptée"
        MATCH_REFUSED = "match_refused", "Mise en relation refusée"
        DONATION_RESERVED = "donation_reserved", "Don réservé"
        DONATION_COLLECTED = "donation_collected", "Don collecté"
        DONATION_DISTRIBUTED = "donation_distributed", "Don distribué"
        OPERATION_PLANNED = "operation_planned", "Opération planifiée"
        OPERATION_UPDATED = "operation_updated", "Opération mise à jour"
        ASSOCIATION_VALIDATED = "association_validated", "Association validée"
        ASSOCIATION_REVOKED = "association_revoked", "Validation retirée"
        CONTENT_HIDDEN = "content_hidden", "Contenu masqué"

    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notifications"
    )
    kind = models.CharField(max_length=40, choices=Kind.choices)
    params = models.JSONField(default=dict, blank=True)
    link = models.CharField(max_length=200, blank=True)
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        indexes = [models.Index(fields=["recipient", "is_read"], name="notificatio_recipie_8b1f2c_idx")]

    def __str__(self):
        return f"{self.kind} → {self.recipient_id}"
