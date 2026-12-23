import time

import jwt
from cryptography.hazmat.primitives.asymmetric import rsa

from app.config import settings

ROLES_CLAIM = "https://bnts.example/roles"
ISSUER = "https://tenant.example/"
AUDIENCE = "https://api.example"


def test_me_returns_sub_and_role(client, make_token):
    for role in ("wfc_admin", "fundraising_consultant", "org_admin", "org_staff"):
        r = client.get("/me", headers={"Authorization": f"Bearer {make_token(role=role)}"})
        assert r.status_code == 200
        assert r.json() == {"sub": "auth0|u1", "role": role}


def test_health_stays_open(client):
    assert client.get("/health").status_code == 200


def test_expired_and_missing_token_are_401(client, make_token):
    r = client.get("/me", headers={"Authorization": f"Bearer {make_token(exp_in=-60)}"})
    assert r.status_code == 401
    assert r.headers["www-authenticate"] == "Bearer"
    assert client.get("/me").status_code == 401


def test_wrong_audience_is_401(client, make_token):
    r = client.get("/me", headers={"Authorization": f"Bearer {make_token(aud='other')}"})
    assert r.status_code == 401


def test_malformed_token_is_401(client):
    r = client.get("/me", headers={"Authorization": "Bearer not-a-jwt"})
    assert r.status_code == 401


def test_token_signed_with_another_key_is_401(client):
    other = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    claims = {"sub": "auth0|u1", "iss": ISSUER, "aud": AUDIENCE, "exp": int(time.time()) + 60}
    forged = jwt.encode({**claims, ROLES_CLAIM: ["wfc_admin"]}, other, algorithm="RS256")
    assert client.get("/me", headers={"Authorization": f"Bearer {forged}"}).status_code == 401


def test_wrong_issuer_is_401(client, private_key):
    claims = {
        "sub": "auth0|u1",
        "iss": "https://evil.example/",
        "aud": AUDIENCE,
        "exp": int(time.time()) + 60,
        ROLES_CLAIM: ["org_admin"],
    }
    token = jwt.encode(claims, private_key, algorithm="RS256")
    assert client.get("/me", headers={"Authorization": f"Bearer {token}"}).status_code == 401


def test_unconfigured_domain_fails_closed(client, make_token, monkeypatch):
    monkeypatch.setattr(settings, "auth0_domain", "")
    r = client.get("/me", headers={"Authorization": f"Bearer {make_token()}"})
    assert r.status_code == 401


def test_token_with_no_roles_is_403(client, make_token):
    r = client.get("/me", headers={"Authorization": f"Bearer {make_token(role=None)}"})
    assert r.status_code == 403


def test_non_bearer_scheme_is_401(client, make_token):
    r = client.get("/me", headers={"Authorization": f"Basic {make_token()}"})
    assert r.status_code == 401


def test_token_without_a_known_role_is_403(client, make_token):
    r = client.get("/me", headers={"Authorization": f"Bearer {make_token(role='intruder')}"})
    assert r.status_code == 403
