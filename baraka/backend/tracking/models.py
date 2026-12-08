from django.conf import settings
from django.core.exceptions import PermissionDenied
from django.db import models


class StatusHistoryQuerySet(models.QuerySet):
    def update(self, **kwargs):
        raise PermissionDenied("L'historique des statuts est en lecture seule (RG5).")

    def delete(self):
        raise PermissionDenied("L'historique des statuts ne peut pas être supprimé (RG5).")


class StatusHistory(models.Model):
    """
    Journal des changements de statut, en ajout seul (RG5, FC4).

    Une ligne ne peut être ni modifiée ni supprimée : ni par l'API (aucun endpoint
    d'écriture), ni par l'administration Django (lecture seule), ni par l'ORM.
    """

    class ObjectType(models.TextChoices):
        NEED = "need", "Besoin"
        DONATION = "donation", "Don"
        MATCH = "match", "Mise en relation"
        OPERATION = "operation", "Opération"

    object_type = models.CharField(max_length=20, choices=ObjectType.choices)
    object_id = models.PositiveBigIntegerField()
    old_status = models.CharField(max_length=30, blank=True)
    new_status = models.CharField(max_length=30)
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    comment = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    objects = StatusHistoryQuerySet.as_manager()

    class Meta:
        verbose_name = "historique de statut"
        verbose_name_plural = "historique des statuts"
        ordering = ["created_at", "id"]
        indexes = [models.Index(fields=["object_type", "object_id"], name="tracking_st_object__4f6a1e_idx")]

    def __str__(self):
        return f"{self.object_type}#{self.object_id}: {self.old_status or '∅'} → {self.new_status}"

    def save(self, *args, **kwargs):
        if self.pk is not None:
            raise PermissionDenied("L'historique des statuts est en lecture seule (RG5).")
        super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):
        raise PermissionDenied("L'historique des statuts ne peut pas être supprimé (RG5).")
