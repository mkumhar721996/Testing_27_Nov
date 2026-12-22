from datetime import UTC, datetime, timedelta

from app.market_data import IndexQuote, RawQuote, build_overview

NOW = datetime(2026, 12, 9, 15, 0, tzinfo=UTC)
CLOSE = datetime(2026, 12, 8, 21, 0, tzinfo=UTC)

INDEX_NAMES = ["S&P 500", "Dow Jones Industrial Average", "Nasdaq Composite"]


def quote(ticker, change, exchange="NYSE", type_="Common stock", as_of=NOW):
    return RawQuote(
        ticker=ticker,
        name=f"{ticker} Inc.",
        exchange=exchange,
        type=type_,
        price=10.0,
        change_percent=change,
        as_of=as_of,
    )


class FakeProvider:
    def __init__(self, open=True, close=CLOSE, quotes=None):
        self.open = open
        self.close = close
        self.quotes = quotes if quotes is not None else default_quotes()
        self.asked_as_of = None

    def is_open(self, at):
        return self.open

    def last_close(self, at):
        return self.close

    def indices(self, as_of):
        self.asked_as_of = as_of
        # deliberately out of the required order
        return [
            IndexQuote(name=n, value=100.0, change_percent=0.5, as_of=as_of)
            for n in reversed(INDEX_NAMES)
        ]

    def candidates(self, as_of):
        self.asked_as_of = as_of
        return [q.model_copy(update={"as_of": as_of}) for q in self.quotes]


class AllCovered:
    def covers(self, ticker):
        return True


def default_quotes():
    changes = {
        "RIVN": 12.41,
        "CHWY": 9.87,
        "SOXL": 8.30,
        "LULU": 6.94,
        "DKNG": 5.72,
        "FLAT": 0.0,
        "KMX": -4.67,
        "HPQ": -5.88,
        "WBA": -7.25,
        "SQQQ": -8.91,
        "PTON": -10.36,
        "MID": 1.0,
        "MIDN": -1.0,
    }
    return [quote(t, c) for t, c in changes.items()]


def test_overview_lists_three_indices_in_order():
    o = build_overview(FakeProvider(open=True), AllCovered(), now=NOW)
    assert [i.name for i in o.indices] == INDEX_NAMES


def test_gainers_and_losers_are_ranked_by_percentage():
    o = build_overview(FakeProvider(open=True), AllCovered(), now=NOW)
    assert [s.ticker for s in o.gainers] == ["RIVN", "CHWY", "SOXL", "LULU", "DKNG"]
    assert [s.ticker for s in o.losers] == ["PTON", "SQQQ", "WBA", "HPQ", "KMX"]
    assert all(s.change_percent > 0 for s in o.gainers)
    assert all(s.change_percent < 0 for s in o.losers)


def test_movers_limited_to_search_covered_securities():
    class NotRivn:
        def covers(self, ticker):
            return ticker != "RIVN"

    o = build_overview(FakeProvider(open=True), NotRivn(), now=NOW)
    assert "RIVN" not in [s.ticker for s in o.gainers + o.losers]
    assert o.gainers[0].ticker == "CHWY"


def test_movers_exclude_other_exchanges_and_security_types():
    quotes = [
        quote("OTCX", 99.0, exchange="OTC"),
        quote("WARR", 98.0, type_="Warrant"),
        quote("PREF", -98.0, type_="Preferred"),
        quote("ADRX", 97.0, exchange="Nasdaq", type_="ADR"),
        quote("ARCA", 96.0, exchange="ARCA", type_="ETF"),
        quote("GOOD", 1.0, exchange="Nasdaq", type_="ETF"),
    ]
    o = build_overview(FakeProvider(open=True, quotes=quotes), AllCovered(), now=NOW)
    assert [s.ticker for s in o.gainers] == ["GOOD"]
    assert o.losers == []
    assert {s.exchange for s in o.gainers + o.losers} <= {"NYSE", "Nasdaq"}
    assert {s.type for s in o.gainers + o.losers} <= {"Common stock", "ETF"}


def test_open_market_data_is_at_least_15_minutes_old():
    provider = FakeProvider(open=True)
    o = build_overview(provider, AllCovered(), now=NOW)
    assert provider.asked_as_of == NOW - timedelta(minutes=15)
    assert o.market_state == "open" and o.delay_minutes == 15
    assert o.as_of <= NOW - timedelta(minutes=15)


def test_closed_market_reports_last_close_time():
    provider = FakeProvider(open=False, close=CLOSE)
    o = build_overview(provider, AllCovered(), now=NOW)
    assert provider.asked_as_of == CLOSE
    assert o.market_state == "closed" and o.delay_minutes is None
    assert o.as_of == CLOSE
    assert all(i.as_of == CLOSE for i in o.indices)
    assert all(s.as_of == CLOSE for s in o.gainers + o.losers)
