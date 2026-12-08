"""
Données de démonstration (soutenance, tests manuels).

    python manage.py seed_demo            # crée les comptes et quelques besoins / dons
    python manage.py seed_demo --force    # autorise l'exécution si DEBUG=False

Tous les comptes ont le mot de passe : Baraka2026!
"""
from datetime import timedelta

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from accounts.models import AssociationProfile, User
from donations.models import Donation
from needs.models import Need
from operations import services as ops
from operations.models import Operation
from tracking.services import change_status, record_creation

PASSWORD = "Baraka2026!"


class Command(BaseCommand):
    help = "Crée des comptes et des données de démonstration pour Baraka."

    def add_arguments(self, parser):
        parser.add_argument("--force", action="store_true", help="Autoriser l'exécution même si DEBUG=False")

    def user(self, email, role, first, last, wilaya, **extra):
        user, created = User.objects.get_or_create(
            email=email,
            defaults={"role": role, "first_name": first, "last_name": last, "wilaya": wilaya,
                      "phone": extra.pop("phone", "0555 00 00 00"), **extra},
        )
        if created:
            user.set_password(PASSWORD)
            user.save()
        return user

    @transaction.atomic
    def handle(self, *args, **options):
        if not settings.DEBUG and not options["force"]:
            raise CommandError("Refusé hors DEBUG. Utilisez --force si vous êtes sûr.")
        if Need.objects.exists():
            self.stdout.write(self.style.WARNING("Des données existent déjà : rien n'a été créé."))
            return

        admin = self.user("admin@baraka.dz", "admin", "Admin", "Baraka", "16", is_staff=True, is_superuser=True)
        asso = self.user("asso@baraka.dz", "association", "Lila", "Benali", "35")
        AssociationProfile.objects.get_or_create(
            user=asso, defaults={"name": "El Baraka Boumerdès", "registration_number": "AGR-35-2021-118",
                                 "description": "Aide alimentaire et vestimentaire aux familles."},
        )[0].validate(admin)
        pending = self.user("amel@baraka.dz", "association", "Karim", "Haddad", "09")
        AssociationProfile.objects.get_or_create(user=pending, defaults={"name": "Amel Solidarité"})
        donor = self.user("donateur@baraka.dz", "donor", "Ayoub", "Mansouri", "16")
        benef = self.user("beneficiaire@baraka.dz", "beneficiary", "Samia", "Kaci", "35")
        benef2 = self.user("famille@baraka.dz", "beneficiary", "Nadir", "Ouali", "15")
        volunteer = self.user("benevole@baraka.dz", "volunteer", "Yanis", "Cherif", "16")

        def need(owner, title, category, qty, unit, wilaya, commune, urgency, validate=True):
            n = Need.objects.create(
                beneficiary=owner, title=title, category=category, quantity=qty, unit=unit,
                wilaya=wilaya, commune=commune, urgency=urgency, address="Cité 200 logements, bât. B",
                description=f"{title}. Besoin vérifié auprès des familles concernées.",
            )
            record_creation(n, "need", owner)
            if validate:
                n.validated_by, n.validated_at = asso, timezone.now()
                change_status(n, "need", "validated", asso, extra_fields=("validated_by", "validated_at"))
            return n

        n1 = need(benef, "Colis alimentaires pour 12 familles", "food", 120, "produits", "35", "Boumerdès", "critical")
        n2 = need(benef2, "Vêtements chauds pour enfants", "clothing", 50, "pièces", "15", "Tizi Ouzou", "high")
        need(benef, "Équipement pour un centre d'accueil", "equipment", 40, "articles", "09", "Blida", "medium")
        need(benef2, "Couvertures pour l'hiver", "essentials", 30, "couvertures", "15", "Azazga", "high", validate=False)

        def donation(title, category, qty, unit, wilaya, commune, **extra):
            d = Donation.objects.create(
                donor=donor, title=title, category=category, quantity=qty, unit=unit, wilaya=wilaya,
                commune=commune, description=f"{title}, en bon état.", pickup_address="Rue Didouche Mourad",
                **extra,
            )
            record_creation(d, "donation", donor)
            return d

        d1 = donation("Colis de denrées essentielles", "food", 90, "produits", "16", "Alger Centre",
                      expiry_date=timezone.localdate() + timedelta(days=120))
        d2 = donation("Vêtements d'hiver · 16 pièces", "clothing", 16, "pièces", "16", "Bab Ezzouar")
        donation("Deux lits et couvertures", "equipment", 4, "articles", "16", "Kouba")

        m1 = ops.propose_match(donor, d1, n1, 86, "Disponible dès samedi.")
        ops.accept_match(benef, m1)
        m2 = ops.propose_match(donor, d2, n2, 16)
        ops.accept_match(asso, m2)

        op = Operation.objects.create(
            type="collection", title="Collecte de colis · Alger Centre", association=asso, responsible=asso,
            scheduled_at=timezone.now() + timedelta(days=1), wilaya="16", location="Siège de l'association",
        )
        op.matches.set([m1])
        op.volunteers.add(volunteer)
        record_creation(op, "operation", asso)
        ops.complete_operation(asso, op)

        op2 = Operation.objects.create(
            type="collection", title="Collecte vêtements · Bab Ezzouar", association=asso, responsible=asso,
            scheduled_at=timezone.now() + timedelta(days=3), wilaya="16", location="Place du marché",
        )
        op2.matches.set([m2])
        record_creation(op2, "operation", asso)

        self.stdout.write(self.style.SUCCESS(
            "Données créées. Comptes (mot de passe « Baraka2026! ») : admin@baraka.dz, asso@baraka.dz, "
            "amel@baraka.dz (association non validée), donateur@baraka.dz, beneficiaire@baraka.dz, "
            "famille@baraka.dz, benevole@baraka.dz"
        ))
