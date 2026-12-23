import time
from typing import Annotated

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient

from app import auth
from app.auth import AuthenticatedUser, get_authenticated_user
from app.config import settings

EMAIL_CLAIM = "https://bnts.example/email"
VERIFIED_CLAIM = "https://bnts.example/email_verified"


@pytest.fixture(scope="module")
def private_key():
    return rsa.generate_private_key(public_exponent=65537, key_size=2048)


@pytest.fixture
def client(private_key, monkeypatch):
    class StubKey:
        key = private_key.public_key()

    class StubJwk:
        def get_signing_key_from_jwt(self, token):
            return StubKey()

    monkeypatch.setattr(settings, "auth0_domain", "tenant.example")
    monkeypatch.setattr(settings, "auth0_audience", "https://api.example")
    monkeypatch.setattr(settings, "auth0_email_claim", EMAIL_CLAIM)
    monkeypatch.setattr(settings, "auth0_email_verified_claim", VERIFIED_CLAIM)
    monkeypatch.setattr(auth, "_jwk_client", lambda: StubJwk())
    probe = FastAPI()

    @probe.get("/probe")
    def probe_route(user: Annotated[AuthenticatedUser, Depends(get_authenticated_user)]):
        return user

    return TestClient(probe)


def token(private_key, **extra):
    claims = {
        "sub": "auth0|u1",
        "iss": "https://tenant.example/",
        "aud": "https://api.example",
        "exp": int(time.time()) + 60,
        **extra,
    }
    return {"Authorization": f"Bearer {jwt.encode(claims, private_key, algorithm='RS256')}"}


def test_token_without_global_role_but_with_email_is_accepted(client, private_key):
    r = client.get(
        "/probe",
        headers=token(private_key, **{EMAIL_CLAIM: "Sam@Example.com", VERIFIED_CLAIM: True}),
    )
    assert r.status_code == 200
    assert r.json() == {"sub": "auth0|u1", "email": "sam@example.com"}


def test_token_without_email_is_403(client, private_key):
    assert client.get("/probe", headers=token(private_key)).status_code == 403


@pytest.mark.parametrize("verified", [False, "true", None])
def test_unverified_email_is_403(client, private_key, verified):
    extra = {EMAIL_CLAIM: "sam@example.com"}
    if verified is not None:
        extra[VERIFIED_CLAIM] = verified
    assert client.get("/probe", headers=token(private_key, **extra)).status_code == 403


def test_missing_token_is_401(client):
    assert client.get("/probe").status_code == 401
