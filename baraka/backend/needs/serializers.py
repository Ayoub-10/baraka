from rest_framework import serializers

from common.access import can_see_need_private
from common.choices import WILAYAS
from common.permissions import is_admin, is_validated_association

from .models import Need

PRIVATE_FIELDS = ("address", "contact_phone", "beneficiary_contact")


class NeedSerializer(serializers.ModelSerializer):
    quantity_remaining = serializers.IntegerField(read_only=True)
    progress = serializers.IntegerField(read_only=True)
    wilaya_name = serializers.SerializerMethodField()
    validator_name = serializers.SerializerMethodField()
    beneficiary_contact = serializers.SerializerMethodField()
    permissions = serializers.SerializerMethodField()

    class Meta:
        model = Need
        fields = (
            "id", "title", "category", "description", "quantity", "quantity_covered",
            "quantity_remaining", "progress", "unit", "wilaya", "wilaya_name", "commune",
            "address", "contact_phone", "beneficiary_contact", "urgency", "status",
            "is_hidden", "validator_name", "validated_at", "rejection_reason",
            "created_at", "updated_at", "permissions",
        )
        read_only_fields = (
            "quantity_covered", "status", "is_hidden", "validated_at", "rejection_reason",
            "created_at", "updated_at",
        )

    # --- Champs calculés --------------------------------------------------
    def get_wilaya_name(self, obj):
        return WILAYAS.get(obj.wilaya, "")

    def get_validator_name(self, obj):
        return obj.validated_by.display_name if obj.validated_by_id else None

    def get_beneficiary_contact(self, obj):
        user = obj.beneficiary
        return {"name": user.display_name, "email": user.email, "phone": user.phone}

    def get_permissions(self, obj):
        user = self.context["request"].user
        if not user.is_authenticated:
            return {}
        owner = obj.beneficiary_id == user.pk
        manager = is_admin(user) or is_validated_association(user)
        return {
            "is_owner": owner,
            "can_edit": owner and obj.status == Need.Status.DECLARED,
            "can_validate": manager and obj.status == Need.Status.DECLARED,
            "can_close": (owner or manager) and obj.status in ("validated", "partially_covered", "covered"),
            "can_contribute": not obj.is_hidden and obj.status in Need.OPEN_STATUSES
            and user.role in ("donor", "association", "admin"),
            "can_moderate": is_admin(user),
        }

    def to_representation(self, obj):
        data = super().to_representation(obj)
        # RG6 : coordonnées masquées pour les personnes non concernées.
        if not can_see_need_private(self.context["request"].user, obj):
            for field in PRIVATE_FIELDS:
                data[field] = None
        return data

    # --- Validation (FP2 : formulaire complet et contrôlé) ----------------
    def validate_wilaya(self, value):
        if value not in WILAYAS:
            raise serializers.ValidationError("Wilaya inconnue.")
        return value

    def validate_title(self, value):
        if len(value.strip()) < 5:
            raise serializers.ValidationError("Le titre doit contenir au moins 5 caractères.")
        return value.strip()

    def validate_description(self, value):
        if len(value.strip()) < 10:
            raise serializers.ValidationError("La description doit contenir au moins 10 caractères.")
        return value.strip()

    def validate_quantity(self, value):
        if value < 1:
            raise serializers.ValidationError("La quantité doit être au moins 1.")
        if value > 100000:
            raise serializers.ValidationError("Quantité trop élevée.")
        return value


class NeedListSerializer(NeedSerializer):
    """Version allégée pour les listes : jamais de coordonnées (RG6, FC5)."""

    class Meta(NeedSerializer.Meta):
        fields = (
            "id", "title", "category", "quantity", "quantity_covered", "quantity_remaining",
            "progress", "unit", "wilaya", "wilaya_name", "commune", "urgency", "status",
            "is_hidden", "validator_name", "created_at",
        )

    def to_representation(self, obj):
        return serializers.ModelSerializer.to_representation(self, obj)
