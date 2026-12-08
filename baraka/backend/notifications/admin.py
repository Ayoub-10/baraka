from django.contrib import admin

from .models import Notification


@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display = ("created_at", "recipient", "kind", "is_read")
    list_filter = ("kind", "is_read")
    search_fields = ("recipient__email",)
    readonly_fields = ("recipient", "kind", "params", "link", "created_at")
