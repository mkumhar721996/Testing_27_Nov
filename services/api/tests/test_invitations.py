from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient

from app.auth import AuthenticatedUser, get_authenticated_user
from app.invitations import Invitation, get_now, get_store, is_expired
from app.main import app
from tests.fakes import InMemoryInvitationStore

ACME = "org-acme"
SENT_AT = datetime(2026, 1, 1, tzinfo=UTC)


class Clock:
    def __init__(self) -> None:
        self.now = SENT_AT

    def set(self, value: datetime) -> None:
        self.now = value


@pytest.fixture
def store():
    s = InMemoryInvitationStore()
    s.add_org(ACME, "Acme Ltd")
    s.add_member(ACME, "auth0|admin", "admin", "admin@example.com")
    s.add_member(ACME, "auth0|member", "member", "member@example.com")
    return s


@pytest.fixture
def clock():
    return Clock()


@pytest.fixture
def api(store, clock):
    app.dependency_overrides[get_store] = lambda: store
    app.dependency_overrides[get_now] = lambda: clock.now
    yield TestClient(app)
    app.dependency_overrides.clear()


def login(sub: str, email: str) -> dict:
    app.dependency_overrides[get_authenticated_user] = lambda: AuthenticatedUser(
        sub=sub, email=email
    )
    return {}


def invite(api, email="Sam@Example.com", role="member"):
    return api.post(f"/organizations/{ACME}/invitations", json={"email": email, "role": role})


def test_admin_creates_admin_invitation(api, store, clock):
    login("auth0|admin", "admin@example.com")
    r = invite(api, role="admin")
    assert r.status_code == 201
    assert r.json()["email"] == "sam@example.com" and r.json()["role"] == "admin"
    assert store.pending_for(ACME, "sam@example.com", clock.now) is not None


def test_admin_creates_member_invitation(api, store, clock):
    login("auth0|admin", "admin@example.com")
    r = invite(api, role="member")
    assert r.status_code == 201 and r.json()["role"] == "member"
    assert r.json()["expires_at"] == (SENT_AT + timedelta(days=7)).isoformat().replace(
        "+00:00", "Z"
    ) or r.json()["expires_at"].startswith("2026-01-08")


def test_unknown_role_is_422(api, store):
    login("auth0|admin", "admin@example.com")
    assert invite(api, "a@b.example", "approver").status_code == 422
    assert invite(api, "not-an-email", "member").status_code == 422
    assert store.count_invitations(ACME) == 0


def test_member_cannot_invite(api, store):
    login("auth0|member", "member@example.com")
    r = invite(api, "x@y.example")
    assert r.status_code == 403 and r.json()["detail"] == "admin_required"
    assert store.count_invitations(ACME) == 0


def test_outsider_cannot_invite(api, store):
    login("auth0|outsider", "o@example.com")
    assert invite(api, "x@y.example").status_code == 403
    assert store.count_invitations(ACME) == 0


def send_invitation(api, email="sam@example.com", role="member") -> str:
    login("auth0|admin", "admin@example.com")
    return invite(api, email, role).json()["id"]


def test_invitee_accepts_and_becomes_member(api, store):
    inv_id = send_invitation(api)
    login("auth0|invitee", "sam@example.com")
    r = api.post(f"/invitations/{inv_id}/accept")
    assert r.status_code == 200
    assert store.member_role(ACME, "auth0|invitee") == "member"
    assert api.post(f"/invitations/{inv_id}/accept").status_code == 200
    assert sum(1 for k in store.memberships if k[1] == "auth0|invitee") == 1


def test_unaccepted_invitation_grants_no_membership(api, store):
    inv_id = send_invitation(api)
    login("auth0|invitee", "sam@example.com")
    body = api.get(f"/invitations/{inv_id}").json()
    assert body["status"] == "pending"
    assert body["organization_name"] == "Acme Ltd"
    assert store.member_role(ACME, "auth0|invitee") is None


def test_only_the_invitee_can_open_or_accept(api, store):
    inv_id = send_invitation(api)
    login("auth0|other", "other@example.com")
    assert api.get(f"/invitations/{inv_id}").status_code == 404
    assert api.post(f"/invitations/{inv_id}/accept").status_code == 404
    assert store.member_role(ACME, "auth0|other") is None


def test_duplicate_member_or_pending_is_refused(api, store, clock):
    login("auth0|admin", "admin@example.com")
    r_member = invite(api, "member@example.com")
    assert r_member.status_code == 409 and r_member.json()["detail"] == "already_member"
    assert invite(api, "sam@example.com").status_code == 201
    clock.set(SENT_AT + timedelta(days=2))
    r_pending = invite(api, "SAM@example.com")
    assert r_pending.status_code == 409
    assert r_pending.json()["detail"] == "already_invited"
    assert r_pending.json()["sent_days_ago"] == 2
    assert store.count_invitations(ACME) == 1
    clock.set(SENT_AT + timedelta(days=7))
    assert invite(api, "sam@example.com").status_code == 201


@pytest.mark.parametrize("days,expected", [(6, 200), (7, 410), (8, 410)])
def test_accept_by_age(api, clock, days, expected):
    inv_id = send_invitation(api)
    login("auth0|invitee", "sam@example.com")
    clock.set(SENT_AT + timedelta(days=days))
    assert api.post(f"/invitations/{inv_id}/accept").status_code == expected


@pytest.mark.parametrize("days,status", [(6, "pending"), (7, "expired"), (8, "expired")])
def test_open_by_age(api, clock, days, status):
    inv_id = send_invitation(api)
    login("auth0|invitee", "sam@example.com")
    clock.set(SENT_AT + timedelta(days=days))
    assert api.get(f"/invitations/{inv_id}").json()["status"] == status


def test_expired_accept_creates_no_membership(api, store, clock):
    inv_id = send_invitation(api)
    login("auth0|invitee", "sam@example.com")
    clock.set(SENT_AT + timedelta(days=7))
    r = api.post(f"/invitations/{inv_id}/accept")
    assert r.status_code == 410 and r.json()["detail"] == "expired"
    assert store.member_role(ACME, "auth0|invitee") is None


def test_is_expired_boundary():
    assert is_expired(SENT_AT, SENT_AT + timedelta(days=7)) is True
    assert is_expired(SENT_AT, SENT_AT + timedelta(days=7) - timedelta(seconds=1)) is False


def test_invitation_dataclass_defaults():
    inv = Invitation(
        id="1", org_id=ACME, email="a@b.c", role="member", invited_by_sub="s", created_at=SENT_AT
    )
    assert inv.accepted_at is None
