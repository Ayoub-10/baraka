from django.contrib import admin

from .models import Match, Operation


@admin.register(Match)
class MatchAdmin(admin.ModelAdmin):
    list_display = ("id", "donation", "need", "quantity", "status", "stage", "created_at")
    list_filter = ("status", "stage")
    readonly_fields = ("status", "stage", "quantity", "donation", "need", "proposed_by", "decided_by", "decided_at")


@admin.register(Operation)
class OperationAdmin(admin.ModelAdmin):
    list_display = ("title", "type", "association", "scheduled_at", "wilaya", "status")
    list_filter = ("type", "status", "wilaya")
    search_fields = ("title", "location")
    readonly_fields = ("status", "created_at", "updated_at")
    filter_horizontal = ("volunteers",)
