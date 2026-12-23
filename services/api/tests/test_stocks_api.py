import pytest

from app.main import app
from app.market.cache import InMemoryCache
from app.market.service import StockService
from app.routers.stocks import get_stock_service
from tests.test_stock_service import FakeClock, FakeProvider, make_quote


@pytest.fixture
def provider():
    p = FakeProvider()
    p.quote = make_quote("2026-12-22T15:30:00Z", price=232.48)
    return p


@pytest.fixture(autouse=True)
def stock_service(provider):
    service = StockService(provider, InMemoryCache(), FakeClock("2026-12-22T15:45:00Z"))
    app.dependency_overrides[get_stock_service] = lambda: service
    yield service
    app.dependency_overrides.pop(get_stock_service, None)


@pytest.fixture
def auth(make_token):
    return {"Authorization": f"Bearer {make_token()}"}


class TestStocksApi:
    def test_signed_out_gets_no_price_or_history(self, client):
        assert client.get("/stocks/AAPL/quote").status_code == 401
        assert client.get("/stocks/AAPL/history?range=1D").status_code == 401

    def test_quote_shows_price_and_day_figures(self, client, auth):
        r = client.get("/stocks/AAPL/quote", headers=auth)
        assert r.status_code == 200
        body = r.json()
        assert body["price"] == 232.48
        assert (body["market_state"], body["freshness"], body["delay_minutes"]) == (
            "open",
            "delayed",
            15,
        )
        assert body["day"] == {
            "open": 233.10,
            "high": 234.02,
            "low": 231.77,
            "previous_close": 233.32,
            "volume": 18400000,
        }

    @pytest.mark.parametrize("rng", ["1D", "1W", "1M", "1Y", "5Y"])
    def test_history_serves_each_range(self, client, auth, rng):
        r = client.get(f"/stocks/AAPL/history?range={rng}", headers=auth)
        assert r.status_code == 200
        assert r.json()["range"] == rng and len(r.json()["points"]) == 1

    def test_unknown_range_is_422(self, client, auth):
        assert client.get("/stocks/AAPL/history?range=10Y", headers=auth).status_code == 422

    def test_provider_failure_is_still_200_never_an_error(self, client, auth, provider):
        provider.fail = True
        q = client.get("/stocks/AAPL/quote", headers=auth)
        assert q.status_code == 200 and q.json()["freshness"] == "unavailable"
        h = client.get("/stocks/AAPL/history?range=1D", headers=auth)
        assert h.status_code == 200 and h.json()["freshness"] == "unavailable"

    def test_unknown_symbol_is_404(self, client, auth, provider):
        provider.missing = True
        assert client.get("/stocks/ZZZZ/quote", headers=auth).status_code == 404

    def test_malformed_symbol_is_422(self, client, auth):
        assert client.get("/stocks/AAPL$$/quote", headers=auth).status_code == 422
