from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models

from common.choices import Category, Urgency


class Need(models.Model):
    """Besoin déclaré par un bénéficiaire (FP2). Publié après validation (RG1)."""

    class Status(models.TextChoices):
        DECLARED = "declared", "Déclaré"
        VALIDATED = "validated", "Validé"
        PARTIALLY_COVERED = "partially_covered", "Partiellement couvert"
        COVERED = "covered", "Couvert"
        CLOSED = "closed", "Clôturé"
        REJECTED = "rejected", "Refusé"

    # Statuts visibles publiquement (RG1 : jamais avant validation).
    PUBLIC_STATUSES = ("validated", "partially_covered", "covered", "closed")
    # Statuts dans lesquels un don peut encore être affecté.
    OPEN_STATUSES = ("validated", "partially_covered")

    beneficiary = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="needs"
    )
    title = models.CharField("titre", max_length=150)
    category = models.CharField(max_length=20, choices=Category.choices, db_index=True)
    description = models.TextField()
    quantity = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    quantity_covered = models.PositiveIntegerField(default=0)
    unit = models.CharField("unité", max_length=30, default="unités")
    wilaya = models.CharField(max_length=2, db_index=True)
    commune = models.CharField(max_length=100)
    # Coordonnées personnelles : visibles seulement des parties concernées (RG6).
    address = models.CharField("adresse", max_length=255, blank=True)
    contact_phone = models.CharField("téléphone de contact", max_length=20, blank=True)
    urgency = models.CharField(
        max_length=10, choices=Urgency.choices, default=Urgency.MEDIUM, db_index=True
    )
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.DECLARED, db_index=True
    )
    is_hidden = models.BooleanField("masqué par la modération", default=False, db_index=True)
    validated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="validated_needs",
    )
    validated_at = models.DateTimeField(null=True, blank=True)
    rejection_reason = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "besoin"
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(quantity_covered__lte=models.F("quantity")),
                name="need_covered_lte_quantity",
            ),
        ]

    def __str__(self):
        return self.title

    @property
    def quantity_remaining(self):
        return max(self.quantity - self.quantity_covered, 0)

    @property
    def progress(self):
        return round(self.quantity_covered * 100 / self.quantity) if self.quantity else 0
