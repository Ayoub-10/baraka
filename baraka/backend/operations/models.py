from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models


class Match(models.Model):
    """
    Appariement (mise en relation) d'une quantité d'un don avec un besoin (FP5).

    `status` suit la décision (proposé → accepté / refusé / annulé) ; `stage` suit
    l'avancement logistique d'un appariement accepté (réservé → collecté → distribué).
    """

    class Status(models.TextChoices):
        PROPOSED = "proposed", "Proposé"
        ACCEPTED = "accepted", "Accepté"
        REFUSED = "refused", "Refusé"
        CANCELLED = "cancelled", "Annulé"

    class Stage(models.TextChoices):
        RESERVED = "reserved", "Réservé"
        COLLECTED = "collected", "Collecté"
        DISTRIBUTED = "distributed", "Distribué"

    donation = models.ForeignKey(
        "donations.Donation", on_delete=models.PROTECT, related_name="matches"
    )
    need = models.ForeignKey("needs.Need", on_delete=models.PROTECT, related_name="matches")
    quantity = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.PROPOSED, db_index=True
    )
    stage = models.CharField(max_length=20, choices=Stage.choices, default=Stage.RESERVED)
    message = models.CharField(max_length=255, blank=True)
    proposed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="proposed_matches"
    )
    decided_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="decided_matches",
    )
    decided_at = models.DateTimeField(null=True, blank=True)
    decision_reason = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "mise en relation"
        verbose_name_plural = "mises en relation"
        ordering = ["-created_at"]
        constraints = [
            # Une seule proposition en attente pour un même couple don / besoin.
            models.UniqueConstraint(
                fields=["donation", "need"],
                condition=models.Q(status="proposed"),
                name="unique_pending_match_per_pair",
            ),
        ]

    def __str__(self):
        return f"{self.donation} → {self.need} ({self.quantity})"


class Operation(models.Model):
    """Collecte ou distribution organisée par une association validée (FP6, RG4)."""

    class Type(models.TextChoices):
        COLLECTION = "collection", "Collecte"
        DISTRIBUTION = "distribution", "Distribution"

    class Status(models.TextChoices):
        PLANNED = "planned", "Planifiée"
        IN_PROGRESS = "in_progress", "En cours"
        COMPLETED = "completed", "Terminée"
        CANCELLED = "cancelled", "Annulée"

    ACTIVE_STATUSES = ("planned", "in_progress")

    type = models.CharField(max_length=20, choices=Type.choices, db_index=True)
    title = models.CharField("intitulé", max_length=150)
    association = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="organized_operations"
    )
    responsible = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="responsible_operations",
        help_text="Personne responsable de l'opération (association ou bénévole).",
    )
    scheduled_at = models.DateTimeField("date prévue", db_index=True)
    wilaya = models.CharField(max_length=2, db_index=True)
    location = models.CharField("lieu", max_length=255)
    notes = models.TextField(blank=True)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.PLANNED, db_index=True
    )
    matches = models.ManyToManyField(Match, related_name="operations", blank=True)
    volunteers = models.ManyToManyField(
        settings.AUTH_USER_MODEL, related_name="volunteer_operations", blank=True
    )
    max_volunteers = models.PositiveIntegerField(default=0, help_text="0 = pas de limite")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "opération"
        ordering = ["-scheduled_at"]

    def __str__(self):
        return f"{self.get_type_display()} – {self.title}"
