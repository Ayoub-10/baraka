"""FP5, FP6, FP8, RG4, RG5, RG7, FC4, FC8."""
from datetime import timedelta

import pytest
from django.core.exceptions import PermissionDenied
from django.utils import timezone

from operations.models import Match, Operation
from tracking.models import StatusHistory

pytestmark = pytest.mark.django_db


def propose(client, donation, need, quantity):
    return client.post("/api/matches/", {"donation": donation.pk, "need": need.pk, "quantity": quantity}, format="json")


# --- Mise en relation ------------------------------------------------------
def test_donor_proposes_and_beneficiary_accepts(as_user, donor, beneficiary, need_factory, donation_factory):
    need, donation = need_factory(quantity=10), donation_factory(quantity=6)
    response = propose(as_user(donor), donation, need, 6)
    assert response.status_code == 201, response.data
    match_id = response.data["id"]
    assert beneficiary.notifications.filter(kind="match_proposed").exists()

    incoming = as_user(beneficiary).get("/api/matches/?box=incoming").data
    assert incoming["count"] == 1

    accepted = as_user(beneficiary).post(f"/api/matches/{match_id}/accept/")
    assert accepted.status_code == 200, accepted.data
    need.refresh_from_db()
    donation.refresh_from_db()
    # RG7 : don réservé, besoin partiellement couvert.
    assert donation.status == "reserved" and donation.quantity_reserved == 6
    assert need.status == "partially_covered" and need.quantity_covered == 6
    assert donor.notifications.filter(kind="match_accepted").exists()


def test_proposer_cannot_accept_own_proposal(as_user, donor, need_factory, donation_factory):
    response = propose(as_user(donor), donation_factory(), need_factory(), 5)
    assert as_user(donor).post(f"/api/matches/{response.data['id']}/accept/").status_code == 403


def test_full_coverage_sets_need_covered(as_user, donor, beneficiary, need_factory, donation_factory):
    need, donation = need_factory(quantity=5), donation_factory(quantity=5)
    match_id = propose(as_user(donor), donation, need, 5).data["id"]
    as_user(beneficiary).post(f"/api/matches/{match_id}/accept/")
    need.refresh_from_db()
    assert need.status == "covered"


def test_fc8_no_over_allocation(as_user, donor, beneficiary, need_factory, donation_factory):
    donation = donation_factory(quantity=5)
    need_a, need_b = need_factory(quantity=5), need_factory(quantity=5)
    assert propose(as_user(donor), donation, need_a, 6).status_code == 400  # > disponible
    first = propose(as_user(donor), donation, need_a, 4).data["id"]
    second = propose(as_user(donor), donation, need_b, 4).data["id"]
    assert as_user(beneficiary).post(f"/api/matches/{first}/accept/").status_code == 200
    # Le second dépasserait la quantité disponible restante (1).
    response = as_user(beneficiary).post(f"/api/matches/{second}/accept/")
    assert response.status_code == 400
    donation.refresh_from_db()
    assert donation.quantity_reserved == 4


def test_rg1_cannot_match_unvalidated_need(as_user, donor, need_factory, donation_factory):
    response = propose(as_user(donor), donation_factory(), need_factory(status="declared"), 1)
    assert response.status_code == 400


def test_rg2_category_must_match(as_user, donor, need_factory, donation_factory):
    response = propose(as_user(donor), donation_factory(category="clothing"), need_factory(category="food"), 1)
    assert response.status_code == 400
    assert "category" in response.data


def test_beneficiary_requests_donation_donor_decides(as_user, donor, beneficiary, need_factory, donation_factory):
    need, donation = need_factory(), donation_factory()
    match_id = propose(as_user(beneficiary), donation, need, 3).data["id"]
    assert as_user(beneficiary).post(f"/api/matches/{match_id}/accept/").status_code == 403
    refused = as_user(donor).post(f"/api/matches/{match_id}/refuse/", {"reason": "Déjà promis"})
    assert refused.status_code == 200
    assert refused.data["status"] == "refused"
    assert beneficiary.notifications.filter(kind="match_refused").exists()


def test_stranger_cannot_propose_or_see_match(as_user, other_donor, donor, need_factory, donation_factory):
    need, donation = need_factory(), donation_factory()
    assert propose(as_user(other_donor), donation, need, 1).status_code == 403
    match_id = propose(as_user(donor), donation, need, 1).data["id"]
    assert as_user(other_donor).get(f"/api/matches/{match_id}/").status_code == 404


def test_rg6_contacts_revealed_after_acceptance(as_user, donor, beneficiary, need_factory, donation_factory):
    need, donation = need_factory(), donation_factory()
    assert as_user(donor).get(f"/api/needs/{need.pk}/").data["address"] is None
    match_id = propose(as_user(donor), donation, need, 2).data["id"]
    as_user(beneficiary).post(f"/api/matches/{match_id}/accept/")
    assert as_user(donor).get(f"/api/needs/{need.pk}/").data["address"] == "Adresse privée"
    assert as_user(beneficiary).get(f"/api/donations/{donation.pk}/").data["pickup_address"] == "Adresse de retrait privée"


# --- Opérations ------------------------------------------------------------
@pytest.fixture
def accepted_match(as_user, donor, beneficiary, need_factory, donation_factory):
    need, donation = need_factory(quantity=4), donation_factory(quantity=4)
    match_id = propose(as_user(donor), donation, need, 4).data["id"]
    as_user(beneficiary).post(f"/api/matches/{match_id}/accept/")
    return Match.objects.get(pk=match_id)


def operation_payload(match, op_type="collection"):
    return {
        "type": op_type, "title": "Collecte du samedi", "wilaya": "16", "location": "Salle des fêtes",
        "scheduled_at": (timezone.now() + timedelta(days=2)).isoformat(), "match_ids": [match.pk],
    }


def test_rg4_only_validated_association_creates_operation(as_user, accepted_match, pending_association, donor):
    assert as_user(pending_association).post("/api/operations/", operation_payload(accepted_match), format="json").status_code == 403
    assert as_user(donor).post("/api/operations/", operation_payload(accepted_match), format="json").status_code == 403


def test_full_lifecycle_collection_then_distribution(as_user, association, volunteer, donor, beneficiary, accepted_match):
    client = as_user(association)
    created = client.post("/api/operations/", operation_payload(accepted_match), format="json")
    assert created.status_code == 201, created.data
    op_id = created.data["id"]
    assert donor.notifications.filter(kind="operation_planned").exists()

    # Bénévole (FP6, participation négociable)
    assert as_user(volunteer).post(f"/api/operations/{op_id}/join/").status_code == 200
    assert as_user(donor).post(f"/api/operations/{op_id}/join/").status_code == 403

    # Le même appariement ne peut pas être dans deux collectes actives.
    assert client.post("/api/operations/", operation_payload(accepted_match), format="json").status_code == 400
    # Et ne peut pas être distribué avant d'être collecté.
    assert client.post("/api/operations/", operation_payload(accepted_match, "distribution"), format="json").status_code == 400

    assert client.post(f"/api/operations/{op_id}/start/").status_code == 200
    assert client.post(f"/api/operations/{op_id}/complete/").status_code == 200
    accepted_match.refresh_from_db()
    assert accepted_match.stage == "collected"
    assert accepted_match.donation.status == "collected"
    assert donor.notifications.filter(kind="donation_collected").exists()

    dist = client.post("/api/operations/", operation_payload(accepted_match, "distribution"), format="json")
    assert dist.status_code == 201, dist.data
    assert client.post(f"/api/operations/{dist.data['id']}/complete/").status_code == 200

    accepted_match.refresh_from_db()
    donation, need = accepted_match.donation, accepted_match.need
    donation.refresh_from_db()
    need.refresh_from_db()
    # RG7 : cycle complet du don et du besoin.
    assert donation.status == "distributed"
    assert need.status == "closed"
    assert beneficiary.notifications.filter(kind="need_closed").exists()

    # RG5 : chaque étape historisée avec auteur et date.
    donation_steps = list(StatusHistory.objects.filter(object_type="donation", object_id=donation.pk)
                          .values_list("new_status", flat=True))
    assert donation_steps == ["published", "reserved", "collected", "distributed"]
    need_steps = list(StatusHistory.objects.filter(object_type="need", object_id=need.pk)
                      .values_list("new_status", flat=True))
    assert need_steps == ["validated", "covered", "closed"]
    assert all(h.created_at for h in StatusHistory.objects.all())


def test_only_owner_association_manages_operation(as_user, association, admin_user, accepted_match):
    from accounts.models import AssociationProfile
    from tests.conftest import make_user

    other = make_user("asso2@test.dz", "association")
    AssociationProfile.objects.create(user=other, name="Autre").validate(admin_user)
    op_id = as_user(association).post("/api/operations/", operation_payload(accepted_match), format="json").data["id"]
    assert as_user(other).post(f"/api/operations/{op_id}/complete/").status_code == 404
    assert as_user(admin_user).post(f"/api/operations/{op_id}/cancel/").status_code == 200


def test_completed_operation_cannot_be_restarted(as_user, association, accepted_match):
    client = as_user(association)
    op_id = client.post("/api/operations/", operation_payload(accepted_match), format="json").data["id"]
    client.post(f"/api/operations/{op_id}/complete/")
    assert client.post(f"/api/operations/{op_id}/start/").status_code == 400
    assert Operation.objects.get(pk=op_id).status == "completed"


# --- Traçabilité (RG5, FC4) ------------------------------------------------
def test_rg5_history_is_append_only(need_factory):
    need = need_factory()
    entry = StatusHistory.objects.filter(object_id=need.pk).first()
    entry.new_status = "closed"
    with pytest.raises(PermissionDenied):
        entry.save()
    with pytest.raises(PermissionDenied):
        entry.delete()
    with pytest.raises(PermissionDenied):
        StatusHistory.objects.all().delete()
    with pytest.raises(PermissionDenied):
        StatusHistory.objects.all().update(new_status="x")


def test_rg5_no_write_endpoint_on_history(as_user, admin_user, need_factory):
    need = need_factory()
    client = as_user(admin_user)
    entry = StatusHistory.objects.first()
    assert client.get("/api/history/").status_code == 200
    assert client.post("/api/history/", {}).status_code == 405
    assert client.delete(f"/api/history/{entry.pk}/").status_code in (404, 405)
    history = client.get(f"/api/needs/{need.pk}/history/").data
    assert history[0]["new_status"] == "validated" and history[0]["author_name"]


def test_rg7_invalid_transition_rejected(as_user, association, need_factory):
    need = need_factory(status="closed")
    assert as_user(association).post(f"/api/needs/{need.pk}/validate/").status_code == 400


def test_close_blocked_while_donations_in_transit(as_user, beneficiary, accepted_match):
    need = accepted_match.need
    assert as_user(beneficiary).post(f"/api/needs/{need.pk}/close/").status_code == 400


# --- Notifications et tableau de bord (FP8, FP10) --------------------------
def test_notifications_are_private_and_can_be_read(as_user, donor, beneficiary, accepted_match):
    client = as_user(donor)
    data = client.get("/api/notifications/").data
    assert data["count"] >= 1
    assert client.get("/api/notifications/unread-count/").data["count"] >= 1
    assert client.post("/api/notifications/read-all/").status_code == 200
    assert client.get("/api/notifications/unread-count/").data["count"] == 0
    other_ids = list(beneficiary.notifications.values_list("id", flat=True))
    assert client.post(f"/api/notifications/{other_ids[0]}/read/").status_code == 404


def test_dashboard_stats_are_consistent(as_user, admin_user, accepted_match, api):
    stats = as_user(admin_user).get("/api/admin/stats/").data
    assert stats["matches_by_status"] == {"accepted": 1}
    assert stats["donations_by_status"] == {"reserved": 1}
    assert stats["needs_by_status"] == {"covered": 1}
    public = api.get("/api/stats/public/").data
    assert public["associations_validated"] == 0  # pas d'association dans ce scénario
    assert "members" in public and "email" not in str(public)


def test_my_summary_for_each_role(as_user, donor, beneficiary, association, volunteer, admin_user):
    for user, key in ((donor, "donations"), (beneficiary, "needs"), (association, "association"),
                      (volunteer, "volunteer"), (admin_user, "admin")):
        data = as_user(user).get("/api/me/summary/").data
        assert key in data and "impact" in data
