"""FP2, FP3, FP4, RG1, RG2, RG3, RG6."""
from datetime import timedelta

import pytest
from django.db import IntegrityError
from django.utils import timezone

from donations.models import Donation
from needs.models import Need
from tracking.models import StatusHistory

pytestmark = pytest.mark.django_db

NEED = {
    "title": "Couvertures pour l'hiver", "category": "essentials", "description": "Trente couvertures pour des familles.",
    "quantity": 30, "unit": "couvertures", "wilaya": "15", "commune": "Azazga", "urgency": "high",
    "address": "Village Tala", "contact_phone": "0555000111",
}


def donation_payload(**extra):
    data = {
        "title": "Colis de semoule", "category": "food", "description": "Sacs de semoule 5 kg.",
        "quantity": 20, "unit": "sacs", "wilaya": "16", "commune": "Kouba",
        "expiry_date": str(timezone.localdate() + timedelta(days=60)), "availability": "now",
    }
    data.update(extra)
    return data


# --- Besoins ----------------------------------------------------------------
def test_beneficiary_declares_need_with_declared_status(as_user, beneficiary):
    response = as_user(beneficiary).post("/api/needs/", NEED, format="json")
    assert response.status_code == 201, response.data
    need = Need.objects.get()
    assert need.status == "declared"
    assert StatusHistory.objects.filter(object_type="need", object_id=need.pk, new_status="declared").exists()


def test_only_beneficiary_can_declare_need(as_user, donor, association):
    assert as_user(donor).post("/api/needs/", NEED, format="json").status_code == 403
    assert as_user(association).post("/api/needs/", NEED, format="json").status_code == 403


@pytest.mark.parametrize("field,value", [("category", "weapons"), ("wilaya", "99"), ("quantity", 0), ("title", "ab")])
def test_need_form_is_validated(as_user, beneficiary, field, value):
    response = as_user(beneficiary).post("/api/needs/", {**NEED, field: value}, format="json")
    assert response.status_code == 400
    assert field in response.data


def test_rg1_declared_need_is_not_public(api, as_user, need_factory, donor, association):
    need = need_factory(status="declared")
    assert api.get("/api/needs/").data["count"] == 0
    assert as_user(donor).get(f"/api/needs/{need.pk}/").status_code == 404
    # L'association validée le voit pour pouvoir le valider.
    assert as_user(association).get(f"/api/needs/{need.pk}/").status_code == 200


def test_rg1_validation_publishes_need(api, as_user, need_factory, association, beneficiary):
    need = need_factory(status="declared")
    response = as_user(association).post(f"/api/needs/{need.pk}/validate/")
    assert response.status_code == 200
    assert response.data["status"] == "validated"
    assert api.get("/api/needs/").data["count"] == 1
    assert beneficiary.notifications.filter(kind="need_validated").exists()


def test_rg4_unvalidated_association_cannot_validate(as_user, need_factory, pending_association):
    need = need_factory(status="declared")
    assert as_user(pending_association).post(f"/api/needs/{need.pk}/validate/").status_code == 403


def test_reject_requires_reason(as_user, need_factory, association):
    need = need_factory(status="declared")
    client = as_user(association)
    assert client.post(f"/api/needs/{need.pk}/reject/", {}).status_code == 400
    response = client.post(f"/api/needs/{need.pk}/reject/", {"reason": "Doublon"})
    assert response.status_code == 200
    assert response.data["status"] == "rejected"


def test_owner_edits_only_declared_need(as_user, need_factory, beneficiary):
    need = need_factory(status="declared")
    client = as_user(beneficiary)
    assert client.patch(f"/api/needs/{need.pk}/", {"quantity": 15}, format="json").status_code == 200
    need.status = "validated"
    need.save()
    assert client.patch(f"/api/needs/{need.pk}/", {"quantity": 20}, format="json").status_code == 400


def test_other_user_cannot_edit_need(as_user, need_factory, beneficiary, donor):
    from tests.conftest import make_user

    other = make_user("benef2@test.dz", "beneficiary")
    need = need_factory(status="declared")
    assert as_user(other).patch(f"/api/needs/{need.pk}/", {"quantity": 1}, format="json").status_code == 404


def test_rg6_private_fields_hidden_from_non_concerned(api, as_user, need_factory, donor, beneficiary):
    need = need_factory()
    public = as_user(donor).get(f"/api/needs/{need.pk}/").data
    assert public["address"] is None and public["contact_phone"] is None and public["beneficiary_contact"] is None
    own = as_user(beneficiary).get(f"/api/needs/{need.pk}/").data
    assert own["address"] == "Adresse privée"
    listing = api.get("/api/needs/").data["results"][0]
    assert "address" not in listing and "contact_phone" not in listing


def test_fp4_filters_and_search(api, need_factory):
    need_factory(category="food")
    need_factory(category="clothing", urgency="critical")
    assert api.get("/api/needs/?category=food").data["count"] == 1
    assert api.get("/api/needs/?urgency=critical").data["count"] == 1
    assert api.get("/api/needs/?wilaya=16").data["count"] == 2
    assert api.get("/api/needs/?wilaya=31").data["count"] == 0
    assert api.get("/api/needs/?search=colis").data["count"] == 2
    # Tri par urgence par défaut
    assert api.get("/api/needs/").data["results"][0]["urgency"] == "critical"


def test_admin_moderation_hides_need(api, as_user, need_factory, admin_user):
    need = need_factory()
    assert as_user(admin_user).post(f"/api/needs/{need.pk}/moderate/", {"hidden": True}, format="json").status_code == 200
    assert api.get("/api/needs/").data["count"] == 0


# --- Dons -------------------------------------------------------------------
def test_donor_publishes_donation(as_user, donor):
    response = as_user(donor).post("/api/donations/", donation_payload(), format="json")
    assert response.status_code == 201, response.data
    assert Donation.objects.get().status == "published"


def test_rg3_food_requires_expiry_date(as_user, donor):
    payload = donation_payload()
    payload.pop("expiry_date")
    response = as_user(donor).post("/api/donations/", payload, format="json")
    assert response.status_code == 400
    assert "expiry_date" in response.data
    # Non alimentaire : pas de date limite exigée.
    ok = as_user(donor).post("/api/donations/", {**payload, "category": "clothing"}, format="json")
    assert ok.status_code == 201


def test_rg3_expired_food_rejected(as_user, donor):
    response = as_user(donor).post(
        "/api/donations/", donation_payload(expiry_date=str(timezone.localdate() - timedelta(days=1))), format="json"
    )
    assert response.status_code == 400


def test_rg3_database_constraint(donor):
    with pytest.raises(IntegrityError):
        Donation.objects.create(donor=donor, title="Sans date", category="food", description="x",
                                quantity=1, wilaya="16", commune="Alger")


def test_beneficiary_cannot_publish_donation(as_user, beneficiary):
    assert as_user(beneficiary).post("/api/donations/", donation_payload(), format="json").status_code == 403


def test_donor_cancels_unreserved_donation(as_user, donation_factory, donor, api):
    donation = donation_factory()
    response = as_user(donor).post(f"/api/donations/{donation.pk}/cancel/")
    assert response.status_code == 200
    assert response.data["status"] == "cancelled"
    assert api.get("/api/donations/").data["count"] == 0


def test_rg6_donor_identity_hidden_for_private_donors(api, donation_factory):
    donation_factory()
    item = api.get("/api/donations/").data["results"][0]
    assert item["donor_name"] is None
