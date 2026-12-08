import django.core.validators
import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):

    initial = True

    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
        ("donations", "0001_initial"),
        ("needs", "0001_initial"),
    ]

    operations = [
        migrations.CreateModel(
            name="Match",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("quantity", models.PositiveIntegerField(validators=[django.core.validators.MinValueValidator(1)])),
                ("status", models.CharField(choices=[("proposed", "Proposé"), ("accepted", "Accepté"), ("refused", "Refusé"), ("cancelled", "Annulé")], db_index=True, default="proposed", max_length=20)),
                ("stage", models.CharField(choices=[("reserved", "Réservé"), ("collected", "Collecté"), ("distributed", "Distribué")], default="reserved", max_length=20)),
                ("message", models.CharField(blank=True, max_length=255)),
                ("decided_at", models.DateTimeField(blank=True, null=True)),
                ("decision_reason", models.CharField(blank=True, max_length=255)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("decided_by", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="decided_matches", to=settings.AUTH_USER_MODEL)),
                ("donation", models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name="matches", to="donations.donation")),
                ("need", models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name="matches", to="needs.need")),
                ("proposed_by", models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name="proposed_matches", to=settings.AUTH_USER_MODEL)),
            ],
            options={
                "verbose_name": "mise en relation",
                "verbose_name_plural": "mises en relation",
                "ordering": ["-created_at"],
                "constraints": [models.UniqueConstraint(condition=models.Q(("status", "proposed")), fields=("donation", "need"), name="unique_pending_match_per_pair")],
            },
        ),
        migrations.CreateModel(
            name="Operation",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("type", models.CharField(choices=[("collection", "Collecte"), ("distribution", "Distribution")], db_index=True, max_length=20)),
                ("title", models.CharField(max_length=150, verbose_name="intitulé")),
                ("scheduled_at", models.DateTimeField(db_index=True, verbose_name="date prévue")),
                ("wilaya", models.CharField(db_index=True, max_length=2)),
                ("location", models.CharField(max_length=255, verbose_name="lieu")),
                ("notes", models.TextField(blank=True)),
                ("status", models.CharField(choices=[("planned", "Planifiée"), ("in_progress", "En cours"), ("completed", "Terminée"), ("cancelled", "Annulée")], db_index=True, default="planned", max_length=20)),
                ("max_volunteers", models.PositiveIntegerField(default=0, help_text="0 = pas de limite")),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("association", models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name="organized_operations", to=settings.AUTH_USER_MODEL)),
                ("matches", models.ManyToManyField(blank=True, related_name="operations", to="operations.match")),
                ("responsible", models.ForeignKey(help_text="Personne responsable de l'opération (association ou bénévole).", on_delete=django.db.models.deletion.PROTECT, related_name="responsible_operations", to=settings.AUTH_USER_MODEL)),
                ("volunteers", models.ManyToManyField(blank=True, related_name="volunteer_operations", to=settings.AUTH_USER_MODEL)),
            ],
            options={
                "verbose_name": "opération",
                "ordering": ["-scheduled_at"],
            },
        ),
    ]
