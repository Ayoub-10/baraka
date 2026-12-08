import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):

    initial = True

    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name="Notification",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("kind", models.CharField(choices=[
                    ("need_validated", "Besoin validé"), ("need_rejected", "Besoin refusé"),
                    ("need_covered", "Besoin couvert"), ("need_closed", "Besoin clôturé"),
                    ("match_proposed", "Mise en relation proposée"), ("match_accepted", "Mise en relation acceptée"),
                    ("match_refused", "Mise en relation refusée"), ("donation_reserved", "Don réservé"),
                    ("donation_collected", "Don collecté"), ("donation_distributed", "Don distribué"),
                    ("operation_planned", "Opération planifiée"), ("operation_updated", "Opération mise à jour"),
                    ("association_validated", "Association validée"), ("association_revoked", "Validation retirée"),
                    ("content_hidden", "Contenu masqué"),
                ], max_length=40)),
                ("params", models.JSONField(blank=True, default=dict)),
                ("link", models.CharField(blank=True, max_length=200)),
                ("is_read", models.BooleanField(default=False)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("recipient", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="notifications", to=settings.AUTH_USER_MODEL)),
            ],
            options={
                "ordering": ["-created_at", "-id"],
                "indexes": [models.Index(fields=["recipient", "is_read"], name="notificatio_recipie_8b1f2c_idx")],
            },
        ),
    ]
