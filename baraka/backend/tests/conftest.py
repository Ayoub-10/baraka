from datetime import timedelta

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.models import AssociationProfile, User
from donations.models import Donation
from needs.models import Need
from tracking.services import record_creation

PASSWORD = "Solidarite2026!"


def make_user(email, role, **extra):
    return User.objects.create_user(
        email=email, password=PASSWORD, role=role, first_name="Test", last_name=role.title(),
        wilaya="16", phone="0555123456", **extra,
    )


@pytest.fixture
def api():
    return APIClient()


def client_for(user):
    client = APIClient()
    client.force_authenticate(user=user)
    return client


@pytest.fixture
def as_user():
    """Retourne une fonction qui fournit un client API authentifié pour un utilisateur."""
    return client_for


@pytest.fixture
def admin_user(db):
    return User.objects.create_superuser(email="admin@test.dz", password=PASSWORD, first_name="A", last_name="B")


@pytest.fixture
def donor(db):
    return make_user("donor@test.dz", "donor")


@pytest.fixture
def other_donor(db):
    return make_user("donor2@test.dz", "donor")


@pytest.fixture
def beneficiary(db):
    return make_user("benef@test.dz", "beneficiary")


@pytest.fixture
def volunteer(db):
    return make_user("vol@test.dz", "volunteer")


@pytest.fixture
def association(db, admin_user):
    user = make_user("asso@test.dz", "association")
    AssociationProfile.objects.create(user=user, name="Asso Test").validate(admin_user)
    return user


@pytest.fixture
def pending_association(db):
    user = make_user("pending@test.dz", "association")
    AssociationProfile.objects.create(user=user, name="Asso en attente")
    return user


@pytest.fixture
def need_factory(beneficiary):
    def factory(status="validated", quantity=10, category="food", owner=None, **extra):
        need = Need.objects.create(
            beneficiary=owner or beneficiary, title="Colis alimentaires", category=category,
            description="Besoin de colis pour des familles.", quantity=quantity, wilaya="16",
            commune="Alger", address="Adresse privée", contact_phone="0666000000",
            status=status, **extra,
        )
        record_creation(need, "need", need.beneficiary)
        return need

    return factory


@pytest.fixture
def donation_factory(donor):
    def factory(quantity=10, category="food", owner=None, **extra):
        if category == "food":
            extra.setdefault("expiry_date", timezone.localdate() + timedelta(days=30))
        donation = Donation.objects.create(
            donor=owner or donor, title="Colis de denrées", category=category,
            description="Denrées non périssables.", quantity=quantity, wilaya="16", commune="Alger",
            pickup_address="Adresse de retrait privée", **extra,
        )
        record_creation(donation, "donation", donation.donor)
        return donation

    return factory
