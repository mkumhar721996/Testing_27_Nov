import pytest

from app.main import app
from app.market.cache import InMemoryCache
from app.market.service import StockService
from app.routers.stocks import get_stock_service
from tests.test_market_hours import dt
from tests.test_me import client, make_token, private_key  # noqa: F401  (shared auth fixtures)
from tests.test_stock_service import FakeProvider, make_quote


@pytest.fixture
def provider():
    p = FakeProvider()
    p.quote = make_quote("2026-12-22T15:30:00Z", price=232.48)
    return p


@pytest.fixture(autouse=True)
def stock_service(provider):
    service = StockService(
        provider, InMemoryCache(), lambda: dt("2026-12-22T15:45:00Z"), stale_after_minutes=30
    )
    app.dependency_overrides[get_stock_service] = lambda: service
    yield service
    app.dependency_overrides.pop(get_stock_service, None)


@pytest.fixture
def auth(make_token):  # noqa: F811
    return {"Authorization": f"Bearer {make_token()}"}


class TestStocksApi:
    def test_signed_out_gets_no_price_or_history(self, client):  # noqa: F811
        assert client.get("/stocks/AAPL/quote").status_code == 401
        assert client.get("/stocks/AAPL/history?range=1D").status_code == 401

    def test_quote_returns_price_and_state(self, client, auth):  # noqa: F811
        r = client.get("/stocks/AAPL/quote", headers=auth)
        body = r.json()
        assert r.status_code == 200 and body["price"] == 232.48
        assert (body["market_state"], body["freshness"], body["delay_minutes"]) == (
            "open",
            "delayed",
            15,
        )
        assert body["name"] == "Apple Inc."

    def test_quote_returns_day_figures(self, client, auth):  # noqa: F811
        day = client.get("/stocks/AAPL/quote", headers=auth).json()["day"]
        assert day == {
            "open": 233.10,
            "high": 234.02,
            "low": 231.77,
            "previous_close": 233.32,
            "volume": 18400000,
        }

    def test_history_accepts_the_five_ranges(self, client, auth):  # noqa: F811
        for rng in ("1D", "1W", "1M", "1Y", "5Y"):
            r = client.get(f"/stocks/AAPL/history?range={rng}", headers=auth)
            assert r.status_code == 200
            assert r.json()["range"] == rng and len(r.json()["points"]) == 2

    def test_history_rejects_other_ranges(self, client, auth):  # noqa: F811
        assert client.get("/stocks/AAPL/history?range=10Y", headers=auth).status_code == 422

    def test_provider_failure_is_still_200(self, client, auth, provider):  # noqa: F811
        provider.fail = True
        r = client.get("/stocks/AAPL/quote", headers=auth)
        assert r.status_code == 200 and r.json()["freshness"] == "unavailable"
        r = client.get("/stocks/AAPL/history?range=1D", headers=auth)
        assert r.status_code == 200 and r.json()["freshness"] == "unavailable"

    def test_unknown_symbol_is_404(self, client, auth, provider):  # noqa: F811
        provider.unknown = True
        assert client.get("/stocks/ZZZZ/quote", headers=auth).status_code == 404
        assert client.get("/stocks/ZZZZ/history?range=1D", headers=auth).status_code == 404

    def test_malformed_symbol_is_422(self, client, auth):  # noqa: F811
        assert client.get("/stocks/AA%20PL/quote", headers=auth).status_code == 422
