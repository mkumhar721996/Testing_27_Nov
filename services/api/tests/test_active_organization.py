import time
from typing import Annotated
from uuid import uuid4

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi import Depends
from fastapi.testclient import TestClient

from app import auth
from app.config import settings
from app.main import app
from app.organizations.dependencies import get_active_organization
from app.organizations.store import OrganizationSummary, get_store
from tests.fakes import InMemoryOrganizationStore

ROLES_CLAIM = "https://bnts.example/roles"
ISSUER = "https://tenant.example/"
AUDIENCE = "https://api.example"
A, B, C = uuid4(), uuid4(), uuid4()


@app.get("/_test/scoped")
def scoped(org: Annotated[OrganizationSummary, Depends(get_active_organization)]):
    return {"organization_id": str(org.id)}


@pytest.fixture(scope="module")
def private_key():
    return rsa.generate_private_key(public_exponent=65537, key_size=2048)


@pytest.fixture
def store():
    s = InMemoryOrganizationStore()
    s.add_organization(A, "A", {"auth0|u1": "admin", "auth0|u3": "member"})
    s.add_organization(B, "B", {"auth0|u1": "member", "auth0|u2": "admin"})
    s.add_organization(C, "C", {"auth0|u2": "admin"})
    return s


@pytest.fixture
def client(private_key, monkeypatch, store):
    class StubSigningKey:
        key = private_key.public_key()

    class StubJwkClient:
        def get_signing_key_from_jwt(self, token):
            return StubSigningKey()

    monkeypatch.setattr(settings, "auth0_domain", "tenant.example")
    monkeypatch.setattr(settings, "auth0_audience", AUDIENCE)
    monkeypatch.setattr(settings, "auth0_roles_claim", ROLES_CLAIM)
    monkeypatch.setattr(auth, "_jwk_client", lambda: StubJwkClient())
    app.dependency_overrides[get_store] = lambda: store
    yield TestClient(app)
    app.dependency_overrides.pop(get_store, None)


@pytest.fixture
def headers(private_key):
    def make(sub="auth0|u1"):
        claims = {
            "sub": sub,
            "iss": ISSUER,
            "aud": AUDIENCE,
            "exp": int(time.time()) + 3600,
            ROLES_CLAIM: ["org_admin"],
        }
        return {"Authorization": f"Bearer {jwt.encode(claims, private_key, algorithm='RS256')}"}

    return make


def test_switch_changes_active_organization(client, store, headers):
    auth_h = headers()
    store.set_active("auth0|u1", A)
    r = client.put("/me/active-organization", json={"organization_id": str(B)}, headers=auth_h)
    assert r.status_code == 200 and r.json()["organization"]["id"] == str(B)
    got = client.get("/me/active-organization", headers=auth_h).json()
    assert got["organization"]["id"] == str(B)
    listed = client.get("/organizations", headers=auth_h).json()
    assert [o["id"] for o in listed if o["active"]] == [str(B)]


def test_switch_to_foreign_organization_is_404(client, store, headers):
    store.set_active("auth0|u1", A)
    r = client.put("/me/active-organization", json={"organization_id": str(C)}, headers=headers())
    assert r.status_code == 404
    assert store.get_active_id("auth0|u1") == A


def test_switch_with_malformed_id_is_422(client, headers):
    r = client.put("/me/active-organization", json={"organization_id": "nope"}, headers=headers())
    assert r.status_code == 422


def test_switch_requires_auth(client):
    r = client.put("/me/active-organization", json={"organization_id": str(B)})
    assert r.status_code == 401


def test_no_stored_row_with_two_organizations_is_none(client, headers):
    r = client.get("/me/active-organization", headers=headers())
    assert r.json() == {"organization": None}


def test_only_organization_is_active_without_a_stored_row(client, headers):
    r = client.get("/me/active-organization", headers=headers("auth0|u3"))
    assert r.json() == {"organization": {"id": str(A), "name": "A"}}
    listed = client.get("/organizations", headers=headers("auth0|u3")).json()
    assert [o["active"] for o in listed] == [True]


def test_active_organization_follows_user_across_sessions(client, headers):
    client.put("/me/active-organization", json={"organization_id": str(B)}, headers=headers())
    second = TestClient(app)
    got = second.get("/me/active-organization", headers=headers()).json()
    assert got["organization"]["name"] == "B"


def test_list_returns_only_the_callers_memberships(client, headers):
    r = client.get("/organizations", headers=headers())
    assert {o["id"] for o in r.json()} == {str(A), str(B)}
    assert set(r.json()[0]) == {"id", "name", "role", "member_count", "active"}
    assert client.get("/organizations").status_code == 401


def test_get_active_organization_dependency_scopes_to_active(client, headers):
    client.put("/me/active-organization", json={"organization_id": str(B)}, headers=headers())
    r = client.get("/_test/scoped", headers=headers())
    assert r.json() == {"organization_id": str(B)}
    none = client.get("/_test/scoped", headers=headers("auth0|nobody"))
    assert none.status_code == 409
    assert none.json()["detail"] == "No active organization"


