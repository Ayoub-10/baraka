from rest_framework import serializers

from .models import StatusHistory


class StatusHistorySerializer(serializers.ModelSerializer):
    author_name = serializers.SerializerMethodField()
    author_role = serializers.SerializerMethodField()

    class Meta:
        model = StatusHistory
        fields = (
            "id", "object_type", "object_id", "old_status", "new_status",
            "author_name", "author_role", "comment", "created_at",
        )
        read_only_fields = fields

    def get_author_name(self, obj):
        return obj.author.display_name if obj.author else "Système"

    def get_author_role(self, obj):
        return obj.author.role if obj.author else None
