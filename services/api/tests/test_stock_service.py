from datetime import UTC, datetime, timedelta

import pytest

from app.market.cache import InMemoryCache
from app.market.models import HistoryPoint, ProviderError, Quote, SymbolNotFound
from app.market.service import StockService


def utc(s: str) -> datetime:
    return datetime.fromisoformat(s)


def make_quote(as_of: str, price: float = 232.48) -> Quote:
    return Quote(
        symbol="AAPL",
        name="Apple Inc.",
        exchange="Nasdaq",
        security_type="Common stock",
        price=price,
        change=-0.84,
        change_pct=-0.36,
        as_of=utc(as_of),
        open=233.10,
        high=234.02,
        low=231.77,
        previous_close=233.32,
        volume=18_400_000,
    )


class FakeClock:
    def __init__(self, iso: str = "2026-12-22T15:45:00Z"):
        self.now = utc(iso)

    def __call__(self) -> datetime:
        return self.now

    def set(self, iso: str) -> None:
        self.now = utc(iso)

    def advance(self, **kw) -> None:
        self.now += timedelta(**kw)


class FakeProvider:
    def __init__(self):
        self.quote = make_quote("2026-12-22T15:30:00Z")
        self.points = [
            HistoryPoint(t=utc("2026-12-22T14:30:00Z"), close=233.0),
            HistoryPoint(t=utc("2026-12-22T15:30:00Z"), close=232.48),
        ]
        self.fail = False
        self.unknown = False
        self.calls = 0

    def _check(self):
        self.calls += 1
        if self.unknown:
            raise SymbolNotFound("AAPL")
        if self.fail:
            raise ProviderError("down")

    def get_quote(self, symbol):
        self._check()
        return self.quote

    def get_history(self, symbol, range):
        self._check()
        return self.points


@pytest.fixture
def clock():
    return FakeClock()


@pytest.fixture
def provider():
    return FakeProvider()


@pytest.fixture
def cache():
    return InMemoryCache()


@pytest.fixture
def service(provider, cache, clock):
    return StockService(provider, cache, clock, stale_after_minutes=30)


def test_open_market_quote_is_delayed_not_stale(service, clock, provider):
    clock.set("2026-12-22T15:45:00Z")  # 10:45 ET, open
    provider.quote = make_quote(as_of="2026-12-22T15:30:00Z", price=232.48)
    r = service.get_quote("AAPL")
    assert (r.market_state, r.freshness, r.delay_minutes) == ("open", "delayed", 15)
    assert r.price == 232.48 and r.as_of == datetime(2026, 12, 22, 15, 30, tzinfo=UTC)
    assert r.day.model_dump() == {
        "open": 233.10,
        "high": 234.02,
        "low": 231.77,
        "previous_close": 233.32,
        "volume": 18_400_000,
    }


def test_closed_market_returns_last_close_with_timestamp(service, clock, provider):
    clock.set("2026-12-22T23:00:00Z")  # 18:00 ET
    provider.quote = make_quote(as_of="2026-12-22T21:00:00Z", price=233.91)
    r = service.get_quote("AAPL")
    assert (r.market_state, r.freshness) == ("closed", "last_close")
    assert r.delay_minutes is None
    assert r.as_of == datetime(2026, 12, 22, 21, 0, tzinfo=UTC)


def test_provider_failure_serves_last_known_with_as_of(service, clock, provider, cache):
    clock.set("2026-12-22T14:57:00Z")
    provider.quote = make_quote(as_of="2026-12-22T14:42:00Z", price=232.15)
    service.get_quote("AAPL")  # primes last_known (as_of 09:42 ET)
    clock.advance(minutes=90)
    cache.expire_fresh()
    provider.fail = True
    r = service.get_quote("AAPL")
    assert r.freshness == "stale" and r.price == 232.15
    assert r.as_of == datetime(2026, 12, 22, 14, 42, tzinfo=UTC)


def test_old_provider_as_of_is_stale(service, clock, provider):
    clock.set("2026-12-22T15:45:00Z")
    provider.quote = make_quote(as_of="2026-12-22T14:00:00Z")  # 105 min behind
    assert service.get_quote("AAPL").freshness == "stale"


def test_closed_quote_from_before_last_close_is_stale(service, clock, provider):
    clock.set("2026-12-22T23:00:00Z")
    provider.quote = make_quote(as_of="2026-12-22T19:00:00Z")  # before the 16:00 ET close
    assert service.get_quote("AAPL").freshness == "stale"


def test_no_last_known_is_unavailable_not_error(service, provider):
    provider.fail = True
    r = service.get_quote("AAPL")
    assert r.freshness == "unavailable" and r.price is None and r.day is None


def test_fresh_cache_is_served_without_calling_provider(service, provider):
    service.get_quote("AAPL")
    service.get_quote("aapl")
    assert provider.calls == 1


def test_unknown_symbol_propagates(service, provider):
    provider.unknown = True
    with pytest.raises(SymbolNotFound):
        service.get_quote("ZZZZ")


def test_history_returns_points_and_freshness(service):
    r = service.get_history("AAPL", "1D")
    assert r.range == "1D" and r.freshness == "delayed" and len(r.points) == 2
    assert r.as_of == datetime(2026, 12, 22, 15, 30, tzinfo=UTC)


def test_history_ttl_is_longer_for_longer_ranges(service, cache, clock, provider):
    service.get_history("AAPL", "1D")
    service.get_history("AAPL", "1M")
    clock.advance(minutes=2)
    cache.expire_fresh()  # both fresh copies gone; last-known stays
    provider.fail = True
    assert service.get_history("AAPL", "1M").freshness == "stale"


def test_history_provider_failure_serves_last_known_then_unavailable(service, cache, provider):
    provider.fail = True
    r = service.get_history("AAPL", "1W")
    assert r.freshness == "unavailable" and r.points == []
    provider.fail = False
    service.get_history("AAPL", "1W")
    cache.expire_fresh()
    provider.fail = True
    r = service.get_history("AAPL", "1W")
    assert r.freshness == "stale" and len(r.points) == 2
