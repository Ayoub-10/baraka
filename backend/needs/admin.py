from django.contrib import admin

from .models import Need


@admin.register(Need)
class NeedAdmin(admin.ModelAdmin):
    list_display = ("title", "category", "wilaya", "urgency", "status", "quantity", "quantity_covered", "is_hidden", "created_at")
    list_filter = ("status", "category", "urgency", "is_hidden", "wilaya")
    search_fields = ("title", "description", "beneficiary__email")
    # Le statut ne se modifie que via l'API, pour que chaque changement soit historisé (RG5).
    readonly_fields = ("status", "quantity_covered", "validated_by", "validated_at", "created_at", "updated_at")
