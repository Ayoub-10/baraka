from django.contrib.auth.models import AbstractUser
from django.db import models
from django.utils import timezone

from .managers import UserManager


class User(AbstractUser):
    """Utilisateur Baraka : connexion par e-mail + mot de passe, un rôle unique (FP1)."""

    class Role(models.TextChoices):
        DONOR = "donor", "Donateur"
        BENEFICIARY = "beneficiary", "Bénéficiaire"
        ASSOCIATION = "association", "Association"
        VOLUNTEER = "volunteer", "Bénévole"
        ADMIN = "admin", "Administrateur"

    class Language(models.TextChoices):
        FR = "fr", "Français"
        EN = "en", "English"
        AR = "ar", "العربية"

    username = None
    email = models.EmailField("adresse e-mail", unique=True)
    role = models.CharField(max_length=20, choices=Role.choices, default=Role.DONOR, db_index=True)
    phone = models.CharField("téléphone", max_length=20, blank=True)
    wilaya = models.CharField(max_length=2, blank=True, db_index=True)
    commune = models.CharField(max_length=100, blank=True)
    language = models.CharField(max_length=2, choices=Language.choices, default=Language.FR)
    token_style = models.CharField("style du jeton", max_length=20, default="algerie")

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["first_name", "last_name"]

    objects = UserManager()

    class Meta:
        verbose_name = "utilisateur"
        ordering = ["-date_joined"]

    def __str__(self):
        return f"{self.get_full_name() or self.email} ({self.get_role_display()})"

    @property
    def display_name(self):
        if self.role == self.Role.ASSOCIATION and hasattr(self, "association_profile"):
            return self.association_profile.name
        return self.get_full_name() or self.email.split("@")[0]

    def save(self, *args, **kwargs):
        # Un superutilisateur Django est toujours administrateur Baraka.
        if self.is_superuser:
            self.role = self.Role.ADMIN
        super().save(*args, **kwargs)


class AssociationProfile(models.Model):
    """Fiche d'une association. Sans validation par l'admin, aucun droit d'organisation (RG4)."""

    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="association_profile")
    name = models.CharField("nom de l'association", max_length=150)
    registration_number = models.CharField("numéro d'agrément", max_length=60, blank=True)
    description = models.TextField(blank=True)
    address = models.CharField(max_length=255, blank=True)
    is_validated = models.BooleanField(default=False, db_index=True)
    validated_by = models.ForeignKey(
        User, null=True, blank=True, on_delete=models.SET_NULL, related_name="validated_associations"
    )
    validated_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "association"
        ordering = ["name"]

    def __str__(self):
        return self.name

    def validate(self, admin_user):
        self.is_validated = True
        self.validated_by = admin_user
        self.validated_at = timezone.now()
        self.save(update_fields=["is_validated", "validated_by", "validated_at"])

    def revoke(self):
        self.is_validated = False
        self.validated_at = None
        self.save(update_fields=["is_validated", "validated_at"])
