from datetime import UTC, datetime

import httpx
import pytest

from app.market.models import ProviderError, SymbolNotFound
from app.market.providers.alpha_vantage import AlphaVantageProvider

GLOBAL_QUOTE = {
    "Global Quote": {
        "01. symbol": "AAPL",
        "02. open": "233.1000",
        "03. high": "234.0200",
        "04. low": "231.7700",
        "05. price": "232.4800",
        "06. volume": "18400000",
        "07. latest trading day": "2026-12-22",
        "08. previous close": "233.3200",
        "09. change": "-0.8400",
        "10. change percent": "-0.3600%",
    }
}
OVERVIEW = {
    "Symbol": "AAPL",
    "AssetType": "Common Stock",
    "Name": "Apple Inc.",
    "Exchange": "NASDAQ",
    "Currency": "USD",
}
INTRADAY = {
    "Time Series (5min)": {
        "2026-12-22 10:30:00": {"4. close": "232.4800"},
        "2026-12-22 10:25:00": {"4. close": "232.5100"},
        "2026-12-21 16:00:00": {"4. close": "233.3200"},
    }
}
DAILY = {
    "Time Series (Daily)": {
        "2026-12-22": {"4. close": "232.48"},
        "2026-12-21": {"4. close": "233.32"},
        "2025-01-02": {"4. close": "190.00"},
    }
}


def provider(handler, key="fake-api-key") -> AlphaVantageProvider:
    client = httpx.Client(transport=httpx.MockTransport(handler))
    return AlphaVantageProvider(api_key=key, client=client)


def route(payloads):
    def handler(request: httpx.Request) -> httpx.Response:
        fn = request.url.params["function"]
        assert request.url.params["apikey"] == "fake-api-key"
        return httpx.Response(200, json=payloads[fn])

    return handler


GOOD = {
    "GLOBAL_QUOTE": GLOBAL_QUOTE,
    "OVERVIEW": OVERVIEW,
    "TIME_SERIES_INTRADAY": INTRADAY,
    "TIME_SERIES_DAILY": DAILY,
}


class TestAlphaVantageProvider:
    def test_quote_is_mapped(self):
        q = provider(route(GOOD)).get_quote("AAPL")
        assert (q.name, q.exchange, q.security_type, q.currency) == (
            "Apple Inc.",
            "NASDAQ",
            "Common Stock",
            "USD",
        )
        assert (q.price, q.change, q.change_pct) == (232.48, -0.84, -0.36)
        assert (q.open, q.high, q.low, q.previous_close, q.volume) == (
            233.10,
            234.02,
            231.77,
            233.32,
            18_400_000,
        )
        # latest 5-minute bar, 10:30 ET, is 15:30 UTC in December
        assert q.as_of == datetime(2026, 12, 22, 15, 30, tzinfo=UTC)

    def test_intraday_history_keeps_latest_day_ascending(self):
        points = provider(route(GOOD)).get_history("AAPL", "1D")
        assert [p.close for p in points] == [232.51, 232.48]

    def test_daily_history_filters_to_range(self):
        points = provider(route(GOOD)).get_history("AAPL", "1M")
        assert [p.close for p in points] == [233.32, 232.48]

    def test_http_5xx_is_provider_error(self):
        p = provider(lambda r: httpx.Response(503))
        with pytest.raises(ProviderError):
            p.get_quote("AAPL")

    def test_timeout_is_provider_error(self):
        def boom(request):
            raise httpx.ConnectTimeout("slow")

        with pytest.raises(ProviderError):
            provider(boom).get_history("AAPL", "1W")

    def test_rate_limit_payload_is_provider_error(self):
        note = {"Information": "Thank you for using Alpha Vantage! rate limit is 25 requests"}
        p = provider(lambda r: httpx.Response(200, json=note))
        with pytest.raises(ProviderError):
            p.get_quote("AAPL")

    def test_unknown_ticker_is_symbol_not_found(self):
        empty = {"GLOBAL_QUOTE": {"Global Quote": {}}, "OVERVIEW": {}}
        with pytest.raises(SymbolNotFound):
            provider(route(empty)).get_quote("ZZZZ")

    def test_error_message_payload_is_symbol_not_found(self):
        err = {"Error Message": "Invalid API call."}
        p = provider(lambda r: httpx.Response(200, json=err))
        with pytest.raises(SymbolNotFound):
            p.get_history("ZZZZ", "1M")

    def test_unconfigured_key_raises_provider_error_without_calling(self):
        def never(request):
            raise AssertionError("network used")

        p = provider(never, key="")
        with pytest.raises(ProviderError):
            p.get_quote("AAPL")
        with pytest.raises(ProviderError):
            p.get_history("AAPL", "1D")
