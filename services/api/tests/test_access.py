import time

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi.testclient import TestClient

from app import auth
from app.config import settings
from app.main import app
from app.models import Customer, Payment, Policy
from app.repository import get_repository

ROLES_CLAIM = "https://bnts.example/roles"
ISSUER = "https://tenant.example/"
AUDIENCE = "https://api.example"
NO_POLICY = "No policy found for this account"


class FakeRepository:
    def __init__(self):
        self.customers = {
            "c1": ("u1", Customer(id="c1", name="One")),
            "c2": ("u2", Customer(id="c2", name="Two")),
        }
        self.policies = {
            "p1": ["c1", "a1", Policy(id="p1", customer_id="c1", number="N1", status="active")],
            "p2": ["c2", "a2", Policy(id="p2", customer_id="c2", number="N2", status="active")],
            "p3": ["c2", "a2", Policy(id="p3", customer_id="c2", number="N3", status="active")],
            "p4": ["c1", None, Policy(id="p4", customer_id="c1", number="N4", status="active")],
        }
        self.policies["p3"][1] = "a2"
        self.payments = [
            Payment(id="y1", policy_id="p1", amount_cents=100, paid_on="2025-01-01", status="ok"),
            Payment(id="y2", policy_id="p2", amount_cents=200, paid_on="2025-01-02", status="ok"),
            Payment(id="y3", policy_id="p3", amount_cents=300, paid_on="2025-01-03", status="ok"),
            Payment(id="y4", policy_id="p4", amount_cents=400, paid_on="2025-01-04", status="ok"),
        ]

    def reassign(self, policy_id, agent_sub):
        self.policies[policy_id][1] = agent_sub

    def _visible(self, role, sub):
        for customer_id, agent_sub, policy in self.policies.values():
            if (
                role == "admin"
                or (role == "agent" and agent_sub == sub)
                or (role == "end_user" and self.customers[customer_id][0] == sub)
            ):
                yield policy

    def has_policy(self, user_sub):
        return any(True for _ in self._visible("end_user", user_sub))

    def list_policies(self, role, sub):
        return list(self._visible(role, sub))

    def get_policy(self, policy_id, role, sub):
        return next((p for p in self._visible(role, sub) if p.id == policy_id), None)

    def list_payments(self, role, sub):
        ids = {p.id for p in self._visible(role, sub)}
        return [p for p in self.payments if p.policy_id in ids]

    def list_customers(self):
        return [c for _, c in self.customers.values()]


@pytest.fixture(scope="module")
def private_key():
    return rsa.generate_private_key(public_exponent=65537, key_size=2048)


@pytest.fixture
def repo():
    return FakeRepository()


@pytest.fixture
def client(private_key, monkeypatch, repo):
    class StubSigningKey:
        key = private_key.public_key()

    class StubJwkClient:
        def get_signing_key_from_jwt(self, token):
            return StubSigningKey()

    monkeypatch.setattr(settings, "auth0_domain", "tenant.example")
    monkeypatch.setattr(settings, "auth0_audience", AUDIENCE)
    monkeypatch.setattr(settings, "auth0_roles_claim", ROLES_CLAIM)
    monkeypatch.setattr(auth, "_jwk_client", lambda: StubJwkClient())
    app.dependency_overrides[get_repository] = lambda: repo
    yield TestClient(app)
    app.dependency_overrides.clear()


@pytest.fixture
def make_token_roles(private_key):
    def make(roles, sub="x"):
        claims = {
            "sub": sub,
            "iss": ISSUER,
            "aud": AUDIENCE,
            "exp": int(time.time()) + 3600,
            ROLES_CLAIM: roles,
        }
        return jwt.encode(claims, private_key, algorithm="RS256")

    return make


@pytest.fixture
def bearer(make_token_roles):
    def make(role, sub):
        return {"Authorization": f"Bearer {make_token_roles([role], sub)}"}

    return make


def test_end_user_sees_only_own_policies_and_payments(client, bearer):
    r = client.get("/policies", headers=bearer("end_user", "u1"))
    assert {p["id"] for p in r.json()} == {"p1", "p4"}
    r = client.get("/payments", headers=bearer("end_user", "u1"))
    assert {p["policy_id"] for p in r.json()} == {"p1", "p4"}


def test_agent_sees_only_assigned_policies(client, bearer):
    r = client.get("/policies", headers=bearer("agent", "a1"))
    assert [p["id"] for p in r.json()] == ["p1"]


def test_agent_sees_only_payments_on_assigned_policies(client, bearer):
    r = client.get("/payments", headers=bearer("agent", "a1"))
    assert {p["policy_id"] for p in r.json()} == {"p1"}


def test_admin_sees_all_including_unassigned(client, bearer):
    admin = bearer("admin", "ad")
    assert {p["id"] for p in client.get("/policies", headers=admin).json()} == {
        "p1",
        "p2",
        "p3",
        "p4",
    }
    assert len(client.get("/customers", headers=admin).json()) == 2
    assert len(client.get("/payments", headers=admin).json()) == 4
    assert client.get("/customers", headers=bearer("agent", "a1")).status_code == 403
    assert client.get("/customers", headers=bearer("end_user", "u1")).status_code == 403


def test_no_write_routes_for_agent_and_admin(client, bearer):
    for role in ("agent", "admin"):
        for method in ("post", "put", "patch", "delete"):
            for path in ("/policies", "/policies/p1", "/payments", "/customers"):
                r = getattr(client, method)(path, headers=bearer(role, "x"))
                assert r.status_code in (404, 405)


def test_end_user_cannot_fetch_other_customers_policy(client, bearer):
    r = client.get("/policies/p2", headers=bearer("end_user", "u1"))
    assert r.status_code == 404
    assert "p2" not in r.text and "number" not in r.json()
    assert client.get("/policies/p1", headers=bearer("end_user", "u1")).status_code == 200


def test_end_user_without_policy_is_blocked_with_message(client, bearer):
    headers = bearer("end_user", "no-policy")
    for path in ("/policies", "/payments", "/policies/p1"):
        r = client.get(path, headers=headers)
        assert r.status_code == 403 and r.json()["detail"] == NO_POLICY


def test_agent_and_admin_without_policies_are_not_blocked(client, bearer):
    for role in ("agent", "admin"):
        for path in ("/policies", "/payments"):
            r = client.get(path, headers=bearer(role, "nobody"))
            assert r.status_code == 200
            assert NO_POLICY not in r.text


def test_reassignment_removes_access_for_old_agent(client, bearer, repo):
    repo.reassign("p1", "a2")
    old = bearer("agent", "a1")
    assert client.get("/policies/p1", headers=old).status_code == 404
    assert "p1" not in [p["id"] for p in client.get("/policies", headers=old).json()]
    assert "p1" not in [p["policy_id"] for p in client.get("/payments", headers=old).json()]


def test_reassignment_grants_access_to_new_agent(client, bearer, repo):
    repo.reassign("p1", "a2")
    new = bearer("agent", "a2")
    assert "p1" in [p["id"] for p in client.get("/policies", headers=new).json()]
    assert client.get("/policies/p1", headers=new).status_code == 200


def test_multi_role_token_resolves_to_least_privileged(client, make_token_roles):
    token = make_token_roles(["admin", "end_user"])
    r = client.get("/me", headers={"Authorization": f"Bearer {token}"})
    assert r.json()["role"] == "end_user"


def test_me_accepts_new_roles(client, bearer):
    for role in ("end_user", "agent", "admin"):
        assert client.get("/me", headers=bearer(role, "x")).json()["role"] == role


def test_old_roles_get_no_policy_access_and_unauthenticated_is_401(client, bearer):
    assert client.get("/policies", headers=bearer("org_admin", "x")).status_code == 403
    assert client.get("/policies").status_code == 401
