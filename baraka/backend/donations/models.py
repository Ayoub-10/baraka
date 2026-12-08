from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models

from common.choices import Category


class Donation(models.Model):
    """Offre de don publiée par un donateur (FP3). Cycle : publié → réservé → collecté → distribué (RG7)."""

    class Status(models.TextChoices):
        PUBLISHED = "published", "Publié"
        RESERVED = "reserved", "Réservé"
        COLLECTED = "collected", "Collecté"
        DISTRIBUTED = "distributed", "Distribué"
        CANCELLED = "cancelled", "Annulé"

    class Availability(models.TextChoices):
        NOW = "now", "Dès maintenant"
        THIS_WEEK = "this_week", "Cette semaine"
        APPOINTMENT = "appointment", "Sur rendez-vous"

    # Statuts dans lesquels une quantité peut encore être affectée à un besoin.
    OPEN_STATUSES = ("published", "reserved")

    donor = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="donations"
    )
    title = models.CharField("titre", max_length=150)
    category = models.CharField(max_length=20, choices=Category.choices, db_index=True)
    description = models.TextField()
    quantity = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    quantity_reserved = models.PositiveIntegerField(default=0)
    unit = models.CharField("unité", max_length=30, default="unités")
    wilaya = models.CharField(max_length=2, db_index=True)
    commune = models.CharField(max_length=100)
    # Coordonnées personnelles : visibles seulement des parties concernées (RG6).
    pickup_address = models.CharField("adresse de retrait", max_length=255, blank=True)
    contact_phone = models.CharField("téléphone de contact", max_length=20, blank=True)
    availability = models.CharField(
        max_length=20, choices=Availability.choices, default=Availability.NOW
    )
    available_until = models.DateField("disponible jusqu'au", null=True, blank=True)
    # RG3 : obligatoire pour la catégorie nourriture (contrôlé dans clean() et le sérialiseur).
    expiry_date = models.DateField("date limite de consommation", null=True, blank=True)
    photo = models.ImageField(upload_to="donations/%Y/%m/", null=True, blank=True)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.PUBLISHED, db_index=True
    )
    is_hidden = models.BooleanField("masqué par la modération", default=False, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "don"
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(quantity_reserved__lte=models.F("quantity")),
                name="donation_reserved_lte_quantity",
            ),
            models.CheckConstraint(
                condition=~models.Q(category="food") | models.Q(expiry_date__isnull=False),
                name="donation_food_requires_expiry",
            ),
        ]

    def __str__(self):
        return self.title

    @property
    def quantity_available(self):
        return max(self.quantity - self.quantity_reserved, 0)

    def clean(self):
        from django.core.exceptions import ValidationError

        if self.category == Category.FOOD and not self.expiry_date:
            raise ValidationError(
                {"expiry_date": "La date limite est obligatoire pour les denrées alimentaires (RG3)."}
            )
