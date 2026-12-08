from rest_framework import serializers

from accounts.models import User
from common.choices import WILAYAS
from common.permissions import is_admin, is_validated_association
from donations.models import Donation
from needs.models import Need

from .models import Match, Operation
from . import services


class MatchSerializer(serializers.ModelSerializer):
    donation = serializers.SerializerMethodField()
    need = serializers.SerializerMethodField()
    proposed_by_name = serializers.SerializerMethodField()
    proposed_by_role = serializers.CharField(source="proposed_by.role", read_only=True)
    permissions = serializers.SerializerMethodField()

    class Meta:
        model = Match
        fields = (
            "id", "donation", "need", "quantity", "status", "stage", "message",
            "proposed_by_name", "proposed_by_role", "decided_at", "decision_reason",
            "created_at", "permissions",
        )
        read_only_fields = fields

    def get_donation(self, obj):
        d = obj.donation
        return {"id": d.id, "title": d.title, "unit": d.unit, "category": d.category,
                "wilaya": d.wilaya, "wilaya_name": WILAYAS.get(d.wilaya, ""), "status": d.status}

    def get_need(self, obj):
        n = obj.need
        return {"id": n.id, "title": n.title, "unit": n.unit, "category": n.category,
                "wilaya": n.wilaya, "wilaya_name": WILAYAS.get(n.wilaya, ""),
                "urgency": n.urgency, "status": n.status}

    def get_proposed_by_name(self, obj):
        # RG6 : le nom d'un particulier n'est montré qu'aux parties concernées.
        user = self.context["request"].user
        proposer = obj.proposed_by
        concerned = user.pk in (obj.donation.donor_id, obj.need.beneficiary_id, proposer.pk)
        if proposer.role in ("association", "admin") or concerned or is_admin(user) or is_validated_association(user):
            return proposer.display_name
        return None

    def get_permissions(self, obj):
        user = self.context["request"].user
        pending = obj.status == "proposed"
        return {
            "can_decide": pending and services.can_decide(user, obj),
            "can_cancel": pending and (obj.proposed_by_id == user.pk or is_admin(user)),
        }


class MatchCreateSerializer(serializers.Serializer):
    donation = serializers.PrimaryKeyRelatedField(queryset=Donation.objects.all())
    need = serializers.PrimaryKeyRelatedField(queryset=Need.objects.all())
    quantity = serializers.IntegerField(min_value=1)
    message = serializers.CharField(max_length=255, required=False, allow_blank=True, default="")


class OperationMatchSerializer(serializers.ModelSerializer):
    """Appariement vu depuis une opération ; coordonnées réservées aux organisateurs (RG6)."""

    donation_title = serializers.CharField(source="donation.title", read_only=True)
    need_title = serializers.CharField(source="need.title", read_only=True)
    unit = serializers.CharField(source="donation.unit", read_only=True)
    donation_id = serializers.IntegerField(read_only=True)
    need_id = serializers.IntegerField(read_only=True)
    contacts = serializers.SerializerMethodField()

    class Meta:
        model = Match
        fields = ("id", "donation_id", "donation_title", "need_id", "need_title", "quantity", "unit", "stage", "contacts")

    def get_contacts(self, obj):
        if not self.context.get("can_manage"):
            return None
        d, n = obj.donation, obj.need
        return {
            "donor": {"name": d.donor.display_name, "phone": d.contact_phone or d.donor.phone,
                      "address": d.pickup_address, "commune": d.commune},
            "beneficiary": {"name": n.beneficiary.display_name, "phone": n.contact_phone or n.beneficiary.phone,
                            "address": n.address, "commune": n.commune},
        }


class OperationSerializer(serializers.ModelSerializer):
    association_name = serializers.SerializerMethodField()
    responsible_name = serializers.SerializerMethodField()
    responsible = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.filter(is_active=True), required=False
    )
    wilaya_name = serializers.SerializerMethodField()
    volunteers_count = serializers.IntegerField(source="volunteers.count", read_only=True)
    matches = serializers.SerializerMethodField()
    match_ids = serializers.PrimaryKeyRelatedField(
        queryset=Match.objects.all(), many=True, write_only=True, required=False
    )
    permissions = serializers.SerializerMethodField()

    class Meta:
        model = Operation
        fields = (
            "id", "type", "title", "association_name", "responsible", "responsible_name",
            "scheduled_at", "wilaya", "wilaya_name", "location", "notes", "status",
            "max_volunteers", "volunteers_count", "matches", "match_ids", "permissions",
            "created_at", "updated_at",
        )
        read_only_fields = ("status", "created_at", "updated_at")

    def _user(self):
        return self.context["request"].user

    def get_association_name(self, obj):
        return obj.association.display_name

    def get_responsible_name(self, obj):
        return obj.responsible.display_name

    def get_wilaya_name(self, obj):
        return WILAYAS.get(obj.wilaya, "")

    def get_matches(self, obj):
        can_manage = services.can_manage_operation(self._user(), obj)
        qs = obj.matches.select_related("donation__donor", "need__beneficiary")
        return OperationMatchSerializer(qs, many=True, context={"can_manage": can_manage}).data

    def get_permissions(self, obj):
        user = self._user()
        active = obj.status in Operation.ACTIVE_STATUSES
        is_volunteer = obj.volunteers.filter(pk=user.pk).exists()
        full = obj.max_volunteers and obj.volunteers.count() >= obj.max_volunteers
        return {
            "can_manage": services.can_manage_operation(user, obj),
            "is_volunteer": is_volunteer,
            "can_join": active and user.role == "volunteer" and not is_volunteer and not full,
            "can_leave": active and is_volunteer,
        }

    def validate_wilaya(self, value):
        if value not in WILAYAS:
            raise serializers.ValidationError("Wilaya inconnue.")
        return value

    def validate(self, attrs):
        op_type = attrs.get("type", getattr(self.instance, "type", None))
        if self.instance and "type" in attrs and attrs["type"] != self.instance.type:
            raise serializers.ValidationError({"type": "Le type d'une opération ne peut pas être modifié."})
        matches = attrs.get("match_ids")
        if matches is not None:
            if not matches:
                raise serializers.ValidationError({"match_ids": "Sélectionnez au moins une mise en relation."})
            services.validate_matches_for(op_type, matches, self.instance)
        elif self.instance is None:
            raise serializers.ValidationError({"match_ids": "Sélectionnez au moins une mise en relation."})
        responsible = attrs.get("responsible")
        if responsible and responsible.role not in ("association", "volunteer"):
            raise serializers.ValidationError(
                {"responsible": "Le responsable doit être une association ou un bénévole."}
            )
        return attrs
