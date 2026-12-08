"""FP1, FC2 : inscription, authentification, rôles, mots de passe hachés."""
import pytest

from accounts.models import AssociationProfile, User

pytestmark = pytest.mark.django_db


def register_payload(**extra):
    data = {
        "email": "Nouveau@Test.dz", "password": "UnMotDePasse!2026", "first_name": "Nour",
        "last_name": "Haddad", "role": "donor", "wilaya": "16", "commune": "Kouba",
    }
    data.update(extra)
    return data


def test_register_returns_tokens_and_hashes_password(api):
    response = api.post("/api/auth/register/", register_payload(), format="json")
    assert response.status_code == 201, response.data
    assert {"access", "refresh", "user"} <= set(response.data)
    user = User.objects.get(email="nouveau@test.dz")
    assert user.password != "UnMotDePasse!2026"
    assert user.password.startswith(("md5$", "pbkdf2_sha256$", "argon2"))


def test_register_cannot_choose_admin_role(api):
    response = api.post("/api/auth/register/", register_payload(role="admin"), format="json")
    assert response.status_code == 400
    assert "role" in response.data


def test_register_rejects_weak_password(api):
    response = api.post("/api/auth/register/", register_payload(password="123"), format="json")
    assert response.status_code == 400


def test_association_registration_creates_unvalidated_profile(api):
    response = api.post(
        "/api/auth/register/", register_payload(role="association", association_name="Rahma"), format="json"
    )
    assert response.status_code == 201
    profile = AssociationProfile.objects.get(name="Rahma")
    assert profile.is_validated is False


def test_association_registration_requires_name(api):
    response = api.post("/api/auth/register/", register_payload(role="association"), format="json")
    assert response.status_code == 400
    assert "association_name" in response.data


def test_login_with_email_and_password(api, donor):
    response = api.post("/api/auth/token/", {"email": "DONOR@test.dz", "password": "Solidarite2026!"}, format="json")
    assert response.status_code == 200, response.data
    assert response.data["user"]["role"] == "donor"
    token = response.data["access"]
    api.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
    assert api.get("/api/auth/me/").data["email"] == "donor@test.dz"


def test_login_wrong_password(api, donor):
    response = api.post("/api/auth/token/", {"email": "donor@test.dz", "password": "faux"}, format="json")
    assert response.status_code == 401


def test_inactive_user_cannot_login(api, donor):
    donor.is_active = False
    donor.save()
    response = api.post("/api/auth/token/", {"email": "donor@test.dz", "password": "Solidarite2026!"}, format="json")
    assert response.status_code == 401


def test_protected_pages_require_authentication(api):
    assert api.get("/api/auth/me/").status_code == 401
    assert api.get("/api/notifications/").status_code == 401
    assert api.get("/api/matches/").status_code == 401


def test_user_cannot_change_own_role(as_user, donor):
    response = as_user(donor).patch("/api/auth/me/", {"role": "admin", "phone": "0777"}, format="json")
    assert response.status_code == 200
    donor.refresh_from_db()
    assert donor.role == "donor"
    assert donor.phone == "0777"


def test_change_password(as_user, donor):
    client = as_user(donor)
    bad = client.post("/api/auth/me/password/", {"current_password": "x", "new_password": "AutreMotDePasse!9"})
    assert bad.status_code == 400
    ok = client.post("/api/auth/me/password/", {"current_password": "Solidarite2026!", "new_password": "AutreMotDePasse!9"})
    assert ok.status_code == 204
    donor.refresh_from_db()
    assert donor.check_password("AutreMotDePasse!9")


def test_admin_endpoints_are_admin_only(as_user, donor, association, admin_user):
    for user in (donor, association):
        assert as_user(user).get("/api/auth/admin/users/").status_code == 403
        assert as_user(user).get("/api/admin/stats/").status_code == 403
    assert as_user(admin_user).get("/api/auth/admin/users/").status_code == 200
    assert as_user(admin_user).get("/api/admin/stats/").status_code == 200


def test_admin_validates_association(as_user, admin_user, pending_association):
    profile = pending_association.association_profile
    response = as_user(admin_user).post(f"/api/auth/admin/associations/{profile.pk}/validate/")
    assert response.status_code == 200
    profile.refresh_from_db()
    assert profile.is_validated
    assert pending_association.notifications.filter(kind="association_validated").exists()


def test_admin_can_deactivate_user_but_not_self(as_user, admin_user, donor):
    client = as_user(admin_user)
    assert client.patch(f"/api/auth/admin/users/{donor.pk}/", {"is_active": False}, format="json").status_code == 200
    donor.refresh_from_db()
    assert donor.is_active is False
    assert client.patch(f"/api/auth/admin/users/{admin_user.pk}/", {"is_active": False}, format="json").status_code == 400
