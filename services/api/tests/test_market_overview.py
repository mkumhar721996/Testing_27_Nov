import time
from datetime import UTC, datetime

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi.testclient import TestClient

from app import auth
from app.config import settings
from app.main import app
from app.market_data import IndexQuote, RawQuote
from app.routers.market import get_covered_securities, get_provider

ROLES_CLAIM = "https://bnts.example/roles"
ISSUER = "https://tenant.example/"
AUDIENCE = "https://api.example"
CLOSE = datetime(2026, 12, 8, 21, 0, tzinfo=UTC)


@pytest.fixture(scope="module")
def private_key():
    return rsa.generate_private_key(public_exponent=65537, key_size=2048)


@pytest.fixture
def client(private_key, monkeypatch):
    class StubSigningKey:
        key = private_key.public_key()

    class StubJwkClient:
        def get_signing_key_from_jwt(self, token):
            return StubSigningKey()

    monkeypatch.setattr(settings, "auth0_domain", "tenant.example")
    monkeypatch.setattr(settings, "auth0_audience", AUDIENCE)
    monkeypatch.setattr(settings, "auth0_roles_claim", ROLES_CLAIM)
    monkeypatch.setattr(auth, "_jwk_client", lambda: StubJwkClient())
    yield TestClient(app)
    app.dependency_overrides.clear()


@pytest.fixture
def make_token(private_key):
    def make(role="org_admin"):
        claims = {
            "sub": "auth0|u1",
            "iss": ISSUER,
            "aud": AUDIENCE,
            "exp": int(time.time()) + 3600,
            ROLES_CLAIM: [role],
        }
        return jwt.encode(claims, private_key, algorithm="RS256")

    return make


class ClosedProvider:
    def is_open(self, at):
        return False

    def last_close(self, at):
        return CLOSE

    def indices(self, as_of):
        return [
            IndexQuote(name=n, value=5982.34, change_percent=0.62, as_of=as_of)
            for n in ("S&P 500", "Dow Jones Industrial Average", "Nasdaq Composite")
        ]

    def candidates(self, as_of):
        return [
            RawQuote(
                ticker="RIVN",
                name="Rivian",
                exchange="Nasdaq",
                type="Common stock",
                price=14.82,
                change_percent=12.41,
                as_of=as_of,
            )
        ]


class AllCovered:
    def covers(self, ticker):
        return True


@pytest.fixture
def configured():
    app.dependency_overrides[get_provider] = lambda: ClosedProvider()
    app.dependency_overrides[get_covered_securities] = lambda: AllCovered()


def auth_header(make_token):
    return {"Authorization": f"Bearer {make_token()}"}


def test_market_overview_requires_sign_in(client, make_token, configured):
    assert client.get("/market/overview").status_code == 401
    r = client.get("/market/overview", headers=auth_header(make_token))
    assert r.status_code == 200 and len(r.json()["indices"]) == 3
    assert isinstance(r.json()["indices"][0]["value"], float)
    assert r.json()["gainers"][0]["ticker"] == "RIVN"


def test_overview_ignores_any_index_selection(client, make_token, configured):
    headers = auth_header(make_token)
    plain = client.get("/market/overview", headers=headers)
    selected = client.get("/market/overview?index=dow", headers=headers)
    assert selected.json() == plain.json()
    operation = client.get("/openapi.json").json()["paths"]["/market/overview"]["get"]
    assert operation.get("parameters", []) == []


def test_unconfigured_provider_returns_503(client, make_token):
    r = client.get("/market/overview", headers=auth_header(make_token))
    assert r.status_code == 503
    assert r.json() == {"detail": "Market data unavailable"}
