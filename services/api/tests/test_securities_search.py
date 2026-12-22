import time

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi.testclient import TestClient

from app import auth
from app.config import settings
from app.main import app
from app.securities.models import Security
from app.securities.repository import PostgresSecurityRepository, get_security_repository

ROLES_CLAIM = "https://bnts.example/roles"
ISSUER = "https://tenant.example/"
AUDIENCE = "https://api.example"

# (ticker, name, security_type, exchange) as stored, including ineligible rows
ROWS = [
    ("AAPL", "Apple Inc.", "common_stock", "Nasdaq"),
    ("APLE", "Apple Hospitality REIT, Inc.", "common_stock", "NYSE"),
    ("SPY", "SPDR S&P 500 ETF Trust", "etf", "NYSE"),
    ("KO", "The Coca-Cola Company", "common_stock", "NYSE"),
    ("BAC-PL", "Bank of America Preferred Series L", "preferred", "NYSE"),
    ("TCEHY", "Tencent Holdings Ltd. (ADR)", "common_stock", "OTC"),
]


class InMemoryRepository:
    """Applies the same eligibility and matching rules as the SQL, over ROWS."""

    def _eligible(self):
        return [
            Security(ticker=t, name=n, security_type=st, exchange=ex)
            for t, n, st, ex in ROWS
            if ex in ("NYSE", "Nasdaq") and st in ("common_stock", "etf")
        ]

    def search(self, query, limit):
        term = query.lower()
        hits = [
            s
            for s in self._eligible()
            if s.ticker.lower().startswith(term) or term in s.name.lower()
        ]
        hits.sort(key=lambda s: (s.ticker.lower() != term, not s.ticker.lower().startswith(term)))
        return hits[:limit]

    def get(self, ticker):
        return next((s for s in self._eligible() if s.ticker == ticker.upper()), None)


@pytest.fixture(scope="module")
def private_key():
    return rsa.generate_private_key(public_exponent=65537, key_size=2048)


@pytest.fixture
def anon_client(private_key, monkeypatch):
    class StubSigningKey:
        key = private_key.public_key()

    class StubJwkClient:
        def get_signing_key_from_jwt(self, token):
            return StubSigningKey()

    monkeypatch.setattr(settings, "auth0_domain", "tenant.example")
    monkeypatch.setattr(settings, "auth0_audience", AUDIENCE)
    monkeypatch.setattr(settings, "auth0_roles_claim", ROLES_CLAIM)
    monkeypatch.setattr(auth, "_jwk_client", lambda: StubJwkClient())
    app.dependency_overrides[get_security_repository] = lambda: InMemoryRepository()
    yield TestClient(app)
    app.dependency_overrides.clear()


def _token(private_key, role):
    claims = {
        "sub": "auth0|u1",
        "iss": ISSUER,
        "aud": AUDIENCE,
        "exp": int(time.time()) + 3600,
        ROLES_CLAIM: [role] if role else [],
    }
    return jwt.encode(claims, private_key, algorithm="RS256")


@pytest.fixture
def client(anon_client, private_key):
    anon_client.headers["Authorization"] = f"Bearer {_token(private_key, 'org_staff')}"
    return anon_client


def tickers(client, q):
    r = client.get("/securities/search", params={"q": q})
    assert r.status_code == 200
    return [s["ticker"] for s in r.json()]


def test_search_returns_listed_common_stock_and_etf(client):
    r = client.get("/securities/search", params={"q": "spy"})
    assert r.status_code == 200
    assert r.json() == [
        {
            "ticker": "SPY",
            "name": "SPDR S&P 500 ETF Trust",
            "security_type": "etf",
            "exchange": "NYSE",
        }
    ]


def test_otc_stock_not_returned(client):
    assert tickers(client, "TCEHY") == []
    assert tickers(client, "Tencent") == []


def test_postgres_repository_filters_in_sql():
    sql = PostgresSecurityRepository.SEARCH_SQL
    assert "exchange in ('NYSE', 'Nasdaq')" in sql
    assert "security_type in ('common_stock', 'etf')" in sql
    get_sql = PostgresSecurityRepository.GET_SQL
    assert "exchange in ('NYSE', 'Nasdaq')" in get_sql
    assert "security_type in ('common_stock', 'etf')" in get_sql


def test_postgres_repository_escapes_like_wildcards():
    assert PostgresSecurityRepository.escape_like(r"50%_a\b") == r"50\%\_a\\b"


def test_search_by_ticker_and_by_name(client):
    assert tickers(client, "aapl")[0] == "AAPL"
    assert "KO" in tickers(client, "coca-cola")


def test_exact_ticker_ranks_first(client):
    assert tickers(client, "apple")[0] in ("AAPL", "APLE")
    assert tickers(client, "ko")[0] == "KO"
    sql = PostgresSecurityRepository.SEARCH_SQL
    assert sql.index("order by") < sql.index("limit")


def test_wildcard_query_does_not_return_everything(client):
    assert tickers(client, "%") == []


def test_preferred_share_not_returned(client):
    assert tickers(client, "BAC-PL") == []
    assert tickers(client, "Preferred Series L") == []


def test_no_match_is_empty_list_200(client):
    assert tickers(client, "zzzz") == []


def test_blank_and_overlong_query_are_422(client):
    assert client.get("/securities/search", params={"q": ""}).status_code == 422
    assert client.get("/securities/search", params={"q": "   "}).status_code == 422
    assert client.get("/securities/search", params={"q": "a" * 65}).status_code == 422


def test_search_requires_a_token(anon_client):
    assert anon_client.get("/securities/search", params={"q": "aapl"}).status_code == 401


def test_search_with_unknown_role_is_403(anon_client, private_key):
    token = _token(private_key, "intruder")
    r = anon_client.get(
        "/securities/search", params={"q": "aapl"}, headers={"Authorization": f"Bearer {token}"}
    )
    assert r.status_code == 403


def test_detail_returns_the_stock(client):
    assert client.get("/securities/AAPL").json()["name"] == "Apple Inc."


def test_detail_of_ineligible_or_unknown_is_404(client):
    assert client.get("/securities/TCEHY").status_code == 404
    assert client.get("/securities/NOPE").status_code == 404


def test_detail_requires_a_token(anon_client):
    assert anon_client.get("/securities/AAPL").status_code == 401
