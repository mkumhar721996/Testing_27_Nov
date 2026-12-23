import time

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi.testclient import TestClient

from app import auth
from app.catalog.repository import InMemoryListingRepository
from app.config import settings
from app.deps import get_repository
from app.main import app

ROLES_CLAIM = "https://bnts.example/roles"
ISSUER = "https://tenant.example/"
AUDIENCE = "https://api.example"


@pytest.fixture(scope="module")
def private_key():
    return rsa.generate_private_key(public_exponent=65537, key_size=2048)


@pytest.fixture
def repo():
    return InMemoryListingRepository()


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
def make_token(private_key):
    def make(role="org_admin", exp_in=3600, aud=AUDIENCE, sub="auth0|u1"):
        claims = {
            "sub": sub,
            "iss": ISSUER,
            "aud": aud,
            "exp": int(time.time()) + exp_in,
            ROLES_CLAIM: [role] if role else [],
        }
        return jwt.encode(claims, private_key, algorithm="RS256")

    return make


@pytest.fixture
def provider(repo):
    return repo.create_provider("auth0|p1", "Harbour")


@pytest.fixture
def provider_headers(provider, make_token):
    return {"Authorization": f"Bearer {make_token(role='provider', sub='auth0|p1')}"}


@pytest.fixture
def operations_headers(make_token):
    return {"Authorization": f"Bearer {make_token(role='operations', sub='auth0|ops1')}"}
