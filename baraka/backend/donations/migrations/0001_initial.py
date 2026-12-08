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
            name="Donation",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("title", models.CharField(max_length=150, verbose_name="titre")),
                ("category", models.CharField(choices=[("food", "Nourriture"), ("clothing", "Vêtements"), ("equipment", "Matériel"), ("essentials", "Produits de première nécessité"), ("other", "Autres ressources utiles")], db_index=True, max_length=20)),
                ("description", models.TextField()),
                ("quantity", models.PositiveIntegerField(validators=[django.core.validators.MinValueValidator(1)])),
                ("quantity_reserved", models.PositiveIntegerField(default=0)),
                ("unit", models.CharField(default="unités", max_length=30, verbose_name="unité")),
                ("wilaya", models.CharField(db_index=True, max_length=2)),
                ("commune", models.CharField(max_length=100)),
                ("pickup_address", models.CharField(blank=True, max_length=255, verbose_name="adresse de retrait")),
                ("contact_phone", models.CharField(blank=True, max_length=20, verbose_name="téléphone de contact")),
                ("availability", models.CharField(choices=[("now", "Dès maintenant"), ("this_week", "Cette semaine"), ("appointment", "Sur rendez-vous")], default="now", max_length=20)),
                ("available_until", models.DateField(blank=True, null=True, verbose_name="disponible jusqu'au")),
                ("expiry_date", models.DateField(blank=True, null=True, verbose_name="date limite de consommation")),
                ("photo", models.ImageField(blank=True, null=True, upload_to="donations/%Y/%m/")),
                ("status", models.CharField(choices=[("published", "Publié"), ("reserved", "Réservé"), ("collected", "Collecté"), ("distributed", "Distribué"), ("cancelled", "Annulé")], db_index=True, default="published", max_length=20)),
                ("is_hidden", models.BooleanField(db_index=True, default=False, verbose_name="masqué par la modération")),
                ("created_at", models.DateTimeField(auto_now_add=True, db_index=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("donor", models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name="donations", to=settings.AUTH_USER_MODEL)),
            ],
            options={
                "verbose_name": "don",
                "ordering": ["-created_at"],
                "constraints": [
                    models.CheckConstraint(condition=models.Q(("quantity_reserved__lte", models.F("quantity"))), name="donation_reserved_lte_quantity"),
                    models.CheckConstraint(condition=models.Q(models.Q(("category", "food"), _negated=True), ("expiry_date__isnull", False), _connector="OR"), name="donation_food_requires_expiry"),
                ],
            },
        ),
    ]
