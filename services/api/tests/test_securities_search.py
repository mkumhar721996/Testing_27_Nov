import pytest
from fastapi.testclient import TestClient

from app.auth import CurrentUser, get_current_user
from app.main import app
from app.routers.securities import get_security_repository
from app.securities.models import Security
from app.securities.repository import PostgresSecurityRepository, _escape_like

# (ticker, name, security_type, exchange) — the whole master, eligible or not.
ROWS = [
    ("AAPL", "Apple Inc.", "common_stock", "Nasdaq"),
    ("APLE", "Apple Hospitality REIT, Inc.", "common_stock", "NYSE"),
    ("SPY", "SPDR S&P 500 ETF Trust", "etf", "NYSE"),
    ("KO", "The Coca-Cola Company", "common_stock", "NYSE"),
    ("BAC-PL", "Bank of America Preferred Series L", "preferred", "NYSE"),
    ("TCEHY", "Tencent Holdings Ltd. (ADR)", "common_stock", "OTC"),
]


class InMemorySecurityRepository:
    """Mirrors the SQL rule: eligible rows only, ticker prefix or name substring."""

    def _eligible(self):
        return [
            Security(ticker=t, name=n, security_type=ty, exchange=ex)
            for t, n, ty, ex in ROWS
            if ex in ("NYSE", "Nasdaq") and ty in ("common_stock", "etf")
        ]

    def search(self, query, limit):
        q = query.lower()
        hits = [
            s for s in self._eligible() if s.ticker.lower().startswith(q) or q in s.name.lower()
        ]
        hits.sort(key=lambda s: (s.ticker.lower() != q, not s.ticker.lower().startswith(q), s.ticker))
        return hits[:limit]

    def get(self, ticker):
        return next((s for s in self._eligible() if s.ticker == ticker.upper()), None)


@pytest.fixture
def client():
    app.dependency_overrides[get_current_user] = lambda: CurrentUser(sub="auth0|u1", role="org_staff")
    app.dependency_overrides[get_security_repository] = lambda: InMemorySecurityRepository()
    yield TestClient(app)
    app.dependency_overrides.clear()


def search(client, q):
    return client.get("/securities/search", params={"q": q})


def test_search_returns_listed_common_stock_and_etf(client):
    r = search(client, "spy")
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
    assert search(client, "TCEHY").json() == []
    assert search(client, "Tencent").json() == []


def test_postgres_repository_filters_in_sql():
    sql = PostgresSecurityRepository.SEARCH_SQL
    assert "exchange in ('NYSE', 'Nasdaq')" in sql
    assert "security_type in ('common_stock', 'etf')" in sql


def test_search_by_ticker_and_by_name(client):
    assert search(client, "aapl").json()[0]["ticker"] == "AAPL"
    assert "KO" in [s["ticker"] for s in search(client, "coca-cola").json()]


def test_exact_ticker_comes_first(client):
    assert [s["ticker"] for s in search(client, "ap").json()] == ["APLE", "AAPL"]
    assert search(client, "apple").json()[0]["ticker"] == "AAPL"


@pytest.mark.parametrize(
    "raw, escaped",
    [("%", "\\%"), ("_", "\\_"), ("\\", "\\\\"), ("a%b_c\\", "a\\%b\\_c\\\\"), ("apple", "apple")],
)
def test_escape_like_neutralises_wildcards(raw, escaped):
    assert _escape_like(raw) == escaped


def test_postgres_search_binds_escaped_term(monkeypatch):
    calls = []

    class FakeConn:
        def __enter__(self):
            return self

        def __exit__(self, *exc):
            return False

        def execute(self, sql, params):
            calls.append((sql, params))
            return self

        def fetchall(self):
            return []

    monkeypatch.setattr("app.securities.repository.db.connect", lambda: FakeConn())
    PostgresSecurityRepository().search("50%_Off", 10)
    sql, params = calls[0]
    assert sql == PostgresSecurityRepository.SEARCH_SQL
    assert params["term"] == "50\\%\\_off"
    assert params["raw"] == "50%_off"


def test_preferred_share_not_returned(client):
    assert search(client, "BAC-PL").json() == []
    assert search(client, "Preferred Series L").json() == []


def test_no_match_is_an_empty_list(client):
    r = search(client, "zzzz")
    assert r.status_code == 200
    assert r.json() == []


def test_blank_or_overlong_query_is_422(client):
    assert search(client, "").status_code == 422
    assert search(client, "   ").status_code == 422
    assert search(client, "x" * 65).status_code == 422


def test_detail_returns_the_stock_or_404(client):
    assert client.get("/securities/AAPL").json()["name"] == "Apple Inc."
    assert client.get("/securities/TCEHY").status_code == 404
    assert client.get("/securities/BAC-PL").status_code == 404


def test_search_without_token_is_401():
    app.dependency_overrides[get_security_repository] = lambda: InMemorySecurityRepository()
    try:
        c = TestClient(app)
        assert c.get("/securities/search", params={"q": "aapl"}).status_code == 401
        assert c.get("/securities/AAPL").status_code == 401
    finally:
        app.dependency_overrides.clear()
