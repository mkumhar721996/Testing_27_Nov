from datetime import UTC, datetime, timedelta

import pytest

from app.market.cache import InMemoryCache
from app.market.models import HistoryPoint, ProviderError, Quote, SymbolNotFound
from app.market.service import StockService


def utc(s: str) -> datetime:
    return datetime.fromisoformat(s)


class FakeClock:
    def __init__(self, iso: str = "2026-12-22T15:45:00Z"):
        self.now = utc(iso)

    def set(self, iso: str):
        self.now = utc(iso)

    def advance(self, **kw):
        self.now += timedelta(**kw)

    def __call__(self) -> datetime:
        return self.now


def make_quote(as_of: str, price: float = 232.48) -> Quote:
    return Quote(
        price=price,
        change=-0.84,
        change_pct=-0.36,
        as_of=utc(as_of),
        open=233.10,
        high=234.02,
        low=231.77,
        previous_close=233.32,
        volume=18_400_000,
        name="Apple Inc.",
        exchange="Nasdaq",
        security_type="Common stock",
        currency="USD",
    )


class FakeProvider:
    def __init__(self):
        self.quote = make_quote("2026-12-22T15:30:00Z")
        self.points = [HistoryPoint(t=utc("2026-12-22T14:30:00Z"), close=233.0)]
        self.fail = False
        self.missing = False
        self.quote_calls = 0
        self.history_calls = 0

    def get_quote(self, symbol):
        self.quote_calls += 1
        if self.missing:
            raise SymbolNotFound(symbol)
        if self.fail:
            raise ProviderError("down")
        return self.quote

    def get_history(self, symbol, range):
        self.history_calls += 1
        if self.fail:
            raise ProviderError("down")
        return self.points


@pytest.fixture
def clock():
    return FakeClock()


@pytest.fixture
def provider():
    return FakeProvider()


@pytest.fixture
def cache(clock):
    return InMemoryCache()


@pytest.fixture
def service(provider, cache, clock):
    return StockService(provider, cache, clock, stale_after_minutes=30)


def test_open_market_quote_is_delayed_not_stale(service, clock, provider):
    clock.set("2026-12-22T15:45:00Z")  # 10:45 ET, open
    provider.quote = make_quote(as_of="2026-12-22T15:30:00Z", price=232.48)  # 15 min behind
    r = service.get_quote("AAPL")
    assert (r.market_state, r.freshness, r.delay_minutes) == ("open", "delayed", 15)
    assert r.price == 232.48 and r.as_of == datetime(2026, 12, 22, 15, 30, tzinfo=UTC)


def test_closed_market_returns_last_close_with_timestamp(service, clock, provider):
    clock.set("2026-12-22T23:00:00Z")  # 18:00 ET
    provider.quote = make_quote(as_of="2026-12-22T21:00:00Z", price=233.91)
    r = service.get_quote("AAPL")
    assert (r.market_state, r.freshness) == ("closed", "last_close")
    assert r.as_of == datetime(2026, 12, 22, 21, 0, tzinfo=UTC)
    assert r.delay_minutes is None


def test_closed_market_with_quote_from_last_regular_bar_is_last_close(service, clock, provider):
    clock.set("2026-12-22T23:00:00Z")  # 18:00 ET
    provider.quote = make_quote(as_of="2026-12-22T21:00:00Z")  # end of the 15:55 bar
    r = service.get_quote("AAPL")
    assert (r.market_state, r.freshness) == ("closed", "last_close")
    assert r.as_of == datetime(2026, 12, 22, 21, 0, tzinfo=UTC)


def test_response_carries_identity_and_day_figures(service):
    r = service.get_quote("aapl")
    assert (r.symbol, r.name, r.exchange, r.security_type, r.currency) == (
        "AAPL",
        "Apple Inc.",
        "Nasdaq",
        "Common stock",
        "USD",
    )
    assert r.day.model_dump() == {
        "open": 233.10,
        "high": 234.02,
        "low": 231.77,
        "previous_close": 233.32,
        "volume": 18_400_000,
    }


def test_fresh_cache_is_served_without_asking_the_provider(service, provider):
    service.get_quote("AAPL")
    service.get_quote("AAPL")
    assert provider.quote_calls == 1


def test_provider_failure_serves_last_known_with_as_of(service, clock, provider, cache):
    clock.set("2026-12-22T15:00:00Z")
    provider.quote = make_quote(as_of="2026-12-22T14:42:00Z", price=232.15)
    service.get_quote("AAPL")  # primes last_known (as_of 09:42 ET)
    clock.advance(minutes=90)
    cache.expire_fresh()
    provider.fail = True
    r = service.get_quote("AAPL")
    assert r.freshness == "stale" and r.price == 232.15
    assert r.as_of == datetime(2026, 12, 22, 14, 42, tzinfo=UTC)


def test_provider_answer_older_than_threshold_is_stale(service, clock, provider):
    clock.set("2026-12-22T15:45:00Z")
    provider.quote = make_quote(as_of="2026-12-22T14:30:00Z")  # 75 min behind
    assert service.get_quote("AAPL").freshness == "stale"


def test_closed_market_with_quote_before_last_close_is_stale(service, clock, provider):
    clock.set("2026-12-22T23:00:00Z")
    provider.quote = make_quote(as_of="2026-12-22T20:00:00Z")
    assert service.get_quote("AAPL").freshness == "stale"


def test_no_last_known_is_unavailable_not_error(service, provider):
    provider.fail = True
    r = service.get_quote("AAPL")
    assert r.freshness == "unavailable" and r.price is None
    assert r.as_of is None and r.day is None


def test_unknown_symbol_propagates(service, provider):
    provider.missing = True
    with pytest.raises(SymbolNotFound):
        service.get_quote("ZZZZ")


def test_history_is_cached_and_falls_back_to_last_known(service, provider, cache):
    first = service.get_history("AAPL", "1M")
    assert first.freshness == "fresh" and len(first.points) == 1
    service.get_history("AAPL", "1M")
    assert provider.history_calls == 1
    cache.expire_fresh()
    provider.fail = True
    r = service.get_history("AAPL", "1M")
    assert r.freshness == "stale" and r.points == first.points


def test_history_unavailable_without_last_known(service, provider):
    provider.fail = True
    r = service.get_history("AAPL", "1D")
    assert r.freshness == "unavailable" and r.points == []
