from django.utils import timezone
from rest_framework import serializers

from common.access import can_see_donation_private
from common.choices import WILAYAS, Category
from common.permissions import is_admin, is_validated_association

from .models import Donation

PRIVATE_FIELDS = ("pickup_address", "contact_phone", "donor_contact")
MAX_PHOTO_SIZE = 3 * 1024 * 1024


class DonationSerializer(serializers.ModelSerializer):
    quantity_available = serializers.IntegerField(read_only=True)
    wilaya_name = serializers.SerializerMethodField()
    donor_name = serializers.SerializerMethodField()
    donor_contact = serializers.SerializerMethodField()
    permissions = serializers.SerializerMethodField()

    class Meta:
        model = Donation
        fields = (
            "id", "title", "category", "description", "quantity", "quantity_reserved",
            "quantity_available", "unit", "wilaya", "wilaya_name", "commune", "pickup_address",
            "contact_phone", "donor_name", "donor_contact", "availability", "available_until",
            "expiry_date", "photo", "status", "is_hidden", "created_at", "updated_at", "permissions",
        )
        read_only_fields = ("quantity_reserved", "status", "is_hidden", "created_at", "updated_at")

    def get_wilaya_name(self, obj):
        return WILAYAS.get(obj.wilaya, "")

    def get_donor_name(self, obj):
        # Le nom d'une association donatrice est public ; celui d'un particulier n'est montré
        # qu'aux parties concernées (RG6).
        if obj.donor.role == "association":
            return obj.donor.display_name
        request = self.context.get("request")
        if request and can_see_donation_private(request.user, obj):
            return obj.donor.display_name
        return None

    def get_donor_contact(self, obj):
        user = obj.donor
        return {"name": user.display_name, "email": user.email, "phone": user.phone}

    def get_permissions(self, obj):
        user = self.context["request"].user
        if not user.is_authenticated:
            return {}
        owner = obj.donor_id == user.pk
        open_ = not obj.is_hidden and obj.status in Donation.OPEN_STATUSES and obj.quantity_available > 0
        return {
            "is_owner": owner,
            "can_edit": owner and obj.status == "published" and obj.quantity_reserved == 0,
            "can_cancel": owner and obj.status == "published" and obj.quantity_reserved == 0,
            "can_propose": open_ and (
                owner or user.role == "beneficiary" or is_validated_association(user) or is_admin(user)
            ),
            "can_moderate": is_admin(user),
        }

    def to_representation(self, obj):
        data = super().to_representation(obj)
        if not can_see_donation_private(self.context["request"].user, obj):
            for field in PRIVATE_FIELDS:
                data[field] = None
        return data

    # --- Validation (FP3, RG3) --------------------------------------------
    def validate_wilaya(self, value):
        if value not in WILAYAS:
            raise serializers.ValidationError("Wilaya inconnue.")
        return value

    def validate_title(self, value):
        if len(value.strip()) < 5:
            raise serializers.ValidationError("Le titre doit contenir au moins 5 caractères.")
        return value.strip()

    def validate_quantity(self, value):
        if value < 1:
            raise serializers.ValidationError("La quantité doit être au moins 1.")
        if value > 100000:
            raise serializers.ValidationError("Quantité trop élevée.")
        if self.instance and value < self.instance.quantity_reserved:
            raise serializers.ValidationError("La quantité ne peut pas être inférieure à la quantité réservée.")
        return value

    def validate_photo(self, value):
        if value and value.size > MAX_PHOTO_SIZE:
            raise serializers.ValidationError("La photo ne doit pas dépasser 3 Mo.")
        return value

    def validate(self, attrs):
        category = attrs.get("category", getattr(self.instance, "category", None))
        expiry = attrs.get("expiry_date", getattr(self.instance, "expiry_date", None))
        if category == Category.FOOD:
            if not expiry:
                raise serializers.ValidationError(
                    {"expiry_date": "La date limite de consommation est obligatoire pour la nourriture (RG3)."}
                )
            if expiry < timezone.localdate():
                raise serializers.ValidationError({"expiry_date": "La date limite est déjà dépassée."})
        until = attrs.get("available_until")
        if until and until < timezone.localdate():
            raise serializers.ValidationError({"available_until": "La date de disponibilité est déjà passée."})
        return attrs


class DonationListSerializer(DonationSerializer):
    """Version allégée pour les listes, sans coordonnées (RG6, FC5)."""

    class Meta(DonationSerializer.Meta):
        fields = (
            "id", "title", "category", "quantity", "quantity_reserved", "quantity_available",
            "unit", "wilaya", "wilaya_name", "commune", "donor_name", "availability",
            "expiry_date", "photo", "status", "is_hidden", "created_at",
        )

    def to_representation(self, obj):
        return serializers.ModelSerializer.to_representation(self, obj)
