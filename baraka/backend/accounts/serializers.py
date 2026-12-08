from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework_simplejwt.tokens import RefreshToken

from common.choices import WILAYAS

from .models import AssociationProfile, User

SELF_SIGNUP_ROLES = ("donor", "beneficiary", "association", "volunteer")
TOKEN_STYLES = ("algerie", "soleil", "espoir", "nuit")


class AssociationProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = AssociationProfile
        fields = ("name", "registration_number", "description", "address", "is_validated", "validated_at")
        read_only_fields = ("is_validated", "validated_at")


class UserSerializer(serializers.ModelSerializer):
    display_name = serializers.CharField(read_only=True)
    association = AssociationProfileSerializer(source="association_profile", required=False)
    wilaya_name = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            "id", "email", "first_name", "last_name", "display_name", "role", "phone",
            "wilaya", "wilaya_name", "commune", "language", "token_style", "date_joined",
            "association",
        )
        read_only_fields = ("id", "role", "date_joined")

    def get_wilaya_name(self, obj):
        return WILAYAS.get(obj.wilaya, "")

    def validate_wilaya(self, value):
        if value and value not in WILAYAS:
            raise serializers.ValidationError("Wilaya inconnue.")
        return value

    def validate_email(self, value):
        value = value.lower().strip()
        qs = User.objects.filter(email__iexact=value)
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError("Cette adresse e-mail est déjà utilisée.")
        return value

    def validate_token_style(self, value):
        if value not in TOKEN_STYLES:
            raise serializers.ValidationError("Style inconnu.")
        return value

    def update(self, instance, validated_data):
        profile_data = validated_data.pop("association_profile", None)
        instance = super().update(instance, validated_data)
        if profile_data and hasattr(instance, "association_profile"):
            profile = instance.association_profile
            for field in ("name", "registration_number", "description", "address"):
                if field in profile_data:
                    setattr(profile, field, profile_data[field])
            profile.save()
        return instance


class RegisterSerializer(serializers.ModelSerializer):
    """Inscription (FP1). Le rôle Administrateur ne peut pas être choisi librement."""

    password = serializers.CharField(write_only=True, style={"input_type": "password"})
    role = serializers.ChoiceField(choices=SELF_SIGNUP_ROLES)
    association_name = serializers.CharField(required=False, allow_blank=True, max_length=150)
    registration_number = serializers.CharField(required=False, allow_blank=True, max_length=60)
    association_description = serializers.CharField(required=False, allow_blank=True)

    class Meta:
        model = User
        fields = (
            "email", "password", "first_name", "last_name", "role", "phone", "wilaya",
            "commune", "language", "association_name", "registration_number",
            "association_description",
        )
        extra_kwargs = {"first_name": {"required": True}, "last_name": {"required": True}}

    def validate_email(self, value):
        value = value.lower().strip()
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("Cette adresse e-mail est déjà utilisée.")
        return value

    def validate_wilaya(self, value):
        if value and value not in WILAYAS:
            raise serializers.ValidationError("Wilaya inconnue.")
        return value

    def validate(self, attrs):
        if attrs["role"] == "association" and not attrs.get("association_name", "").strip():
            raise serializers.ValidationError({"association_name": "Le nom de l'association est obligatoire."})
        candidate = User(email=attrs["email"], first_name=attrs.get("first_name", ""), last_name=attrs.get("last_name", ""))
        try:
            validate_password(attrs["password"], user=candidate)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"password": list(exc.messages)}) from exc
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        name = validated_data.pop("association_name", "")
        number = validated_data.pop("registration_number", "")
        description = validated_data.pop("association_description", "")
        password = validated_data.pop("password")
        user = User.objects.create_user(password=password, **validated_data)
        if user.role == "association":
            # Profil créé non validé : aucun droit d'organisation avant validation (RG4).
            AssociationProfile.objects.create(
                user=user, name=name.strip(), registration_number=number, description=description
            )
        return user

    def to_representation(self, instance):
        refresh = RefreshToken.for_user(instance)
        return {
            "user": UserSerializer(instance).data,
            "access": str(refresh.access_token),
            "refresh": str(refresh),
        }


class ChangePasswordSerializer(serializers.Serializer):
    current_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True)

    def validate(self, attrs):
        user = self.context["request"].user
        if not user.check_password(attrs["current_password"]):
            raise serializers.ValidationError({"current_password": "Mot de passe actuel incorrect."})
        try:
            validate_password(attrs["new_password"], user=user)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"new_password": list(exc.messages)}) from exc
        return attrs


class BarakaTokenSerializer(TokenObtainPairSerializer):
    """Connexion : renvoie aussi le profil pour éviter un aller-retour réseau (FC5)."""

    def validate(self, attrs):
        attrs[self.username_field] = attrs.get(self.username_field, "").lower().strip()
        data = super().validate(attrs)
        data["user"] = UserSerializer(self.user).data
        return data


class AdminUserSerializer(UserSerializer):
    """Vue administrateur : le rôle et l'activation sont modifiables (FP9)."""

    class Meta(UserSerializer.Meta):
        fields = UserSerializer.Meta.fields + ("is_active", "last_login")
        read_only_fields = ("id", "date_joined", "last_login")

    def validate_role(self, value):
        if value == "association" and not hasattr(self.instance, "association_profile"):
            raise serializers.ValidationError("Créez d'abord une fiche association pour cet utilisateur.")
        return value


class AdminAssociationSerializer(serializers.ModelSerializer):
    email = serializers.EmailField(source="user.email", read_only=True)
    phone = serializers.CharField(source="user.phone", read_only=True)
    wilaya = serializers.CharField(source="user.wilaya", read_only=True)
    wilaya_name = serializers.SerializerMethodField()
    user_id = serializers.IntegerField(source="user.id", read_only=True)
    is_active = serializers.BooleanField(source="user.is_active", read_only=True)

    class Meta:
        model = AssociationProfile
        fields = (
            "id", "user_id", "name", "registration_number", "description", "address", "email",
            "phone", "wilaya", "wilaya_name", "is_active", "is_validated", "validated_at", "created_at",
        )
        read_only_fields = fields

    def get_wilaya_name(self, obj):
        return WILAYAS.get(obj.user.wilaya, "")
