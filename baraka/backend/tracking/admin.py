from django.contrib import admin

from .models import StatusHistory


@admin.register(StatusHistory)
class StatusHistoryAdmin(admin.ModelAdmin):
    """Historique visible en lecture seule, y compris pour l'administrateur (RG5)."""

    list_display = ("created_at", "object_type", "object_id", "old_status", "new_status", "author")
    list_filter = ("object_type", "new_status")
    search_fields = ("object_id", "comment")
    readonly_fields = [f.name for f in StatusHistory._meta.fields]

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False

    def get_actions(self, request):
        return {}
