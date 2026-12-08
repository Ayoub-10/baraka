from django.contrib import admin

from .models import Donation


@admin.register(Donation)
class DonationAdmin(admin.ModelAdmin):
    list_display = ("title", "category", "wilaya", "status", "quantity", "quantity_reserved", "is_hidden", "created_at")
    list_filter = ("status", "category", "is_hidden", "wilaya")
    search_fields = ("title", "description", "donor__email")
    readonly_fields = ("status", "quantity_reserved", "created_at", "updated_at")
