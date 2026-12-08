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
            name="StatusHistory",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("object_type", models.CharField(choices=[("need", "Besoin"), ("donation", "Don"), ("match", "Mise en relation"), ("operation", "Opération")], max_length=20)),
                ("object_id", models.PositiveBigIntegerField()),
                ("old_status", models.CharField(blank=True, max_length=30)),
                ("new_status", models.CharField(max_length=30)),
                ("comment", models.CharField(blank=True, max_length=255)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("author", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="+", to=settings.AUTH_USER_MODEL)),
            ],
            options={
                "verbose_name": "historique de statut",
                "verbose_name_plural": "historique des statuts",
                "ordering": ["created_at", "id"],
                "indexes": [models.Index(fields=["object_type", "object_id"], name="tracking_st_object__4f6a1e_idx")],
            },
        ),
    ]
