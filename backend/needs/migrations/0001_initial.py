import django.core.validators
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
            name="Need",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("title", models.CharField(max_length=150, verbose_name="titre")),
                ("category", models.CharField(choices=[("food", "Nourriture"), ("clothing", "Vêtements"), ("equipment", "Matériel"), ("essentials", "Produits de première nécessité"), ("other", "Autres ressources utiles")], db_index=True, max_length=20)),
                ("description", models.TextField()),
                ("quantity", models.PositiveIntegerField(validators=[django.core.validators.MinValueValidator(1)])),
                ("quantity_covered", models.PositiveIntegerField(default=0)),
                ("unit", models.CharField(default="unités", max_length=30, verbose_name="unité")),
                ("wilaya", models.CharField(db_index=True, max_length=2)),
                ("commune", models.CharField(max_length=100)),
                ("address", models.CharField(blank=True, max_length=255, verbose_name="adresse")),
                ("contact_phone", models.CharField(blank=True, max_length=20, verbose_name="téléphone de contact")),
                ("urgency", models.CharField(choices=[("low", "Faible"), ("medium", "Moyenne"), ("high", "Élevée"), ("critical", "Critique")], db_index=True, default="medium", max_length=10)),
                ("status", models.CharField(choices=[("declared", "Déclaré"), ("validated", "Validé"), ("partially_covered", "Partiellement couvert"), ("covered", "Couvert"), ("closed", "Clôturé"), ("rejected", "Refusé")], db_index=True, default="declared", max_length=20)),
                ("is_hidden", models.BooleanField(db_index=True, default=False, verbose_name="masqué par la modération")),
                ("validated_at", models.DateTimeField(blank=True, null=True)),
                ("rejection_reason", models.CharField(blank=True, max_length=255)),
                ("created_at", models.DateTimeField(auto_now_add=True, db_index=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("beneficiary", models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name="needs", to=settings.AUTH_USER_MODEL)),
                ("validated_by", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="validated_needs", to=settings.AUTH_USER_MODEL)),
            ],
            options={
                "verbose_name": "besoin",
                "ordering": ["-created_at"],
                "constraints": [models.CheckConstraint(condition=models.Q(("quantity_covered__lte", models.F("quantity"))), name="need_covered_lte_quantity")],
            },
        ),
    ]
