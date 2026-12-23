from datetime import UTC, datetime

import httpx
import pytest

from app.market.models import ProviderError, SymbolNotFound
from app.market.providers import build_provider
from app.market.providers.alpha_vantage import AlphaVantageProvider

OVERVIEW = {"Symbol": "AAPL", "AssetType": "Common Stock", "Name": "Apple Inc", "Exchange": "NASDAQ"}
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
INTRADAY = {
    "Time Series (5min)": {
        "2026-12-22 10:30:00": {"4. close": "232.4800"},
        "2026-12-22 10:25:00": {"4. close": "232.4000"},
    }
}
DAILY = {
    "Time Series (Daily)": {
        "2026-12-22": {"4. close": "233.9100"},
        "2026-12-21": {"4. close": "233.3200"},
        "2026-12-18": {"4. close": "230.0000"},
    }
}


def provider_for(handler, key="fake-api-key"):
    client = httpx.Client(transport=httpx.MockTransport(handler))
    return AlphaVantageProvider(key, client=client)


def respond(payloads):
    def handler(request: httpx.Request) -> httpx.Response:
        assert request.url.params["apikey"] == "fake-api-key"
        return httpx.Response(200, json=payloads[request.url.params["function"]])

    return handler


class TestAlphaVantageProvider:
    def test_quote_maps_fields_and_uses_latest_intraday_bar(self):
        p = provider_for(
            respond(
                {
                    "OVERVIEW": OVERVIEW,
                    "GLOBAL_QUOTE": GLOBAL_QUOTE,
                    "TIME_SERIES_INTRADAY": INTRADAY,
                }
            )
        )
        q = p.get_quote("AAPL")
        assert (q.price, q.change, q.change_pct) == (232.48, -0.84, -0.36)
        assert (q.open, q.high, q.low, q.previous_close, q.volume) == (
            233.10,
            234.02,
            231.77,
            233.32,
            18_400_000,
        )
        assert q.as_of == datetime(2026, 12, 22, 15, 35, tzinfo=UTC)  # end of the 10:30 bar
        assert (q.name, q.exchange, q.security_type) == ("Apple Inc", "NASDAQ", "Common Stock")

    def test_last_regular_bar_means_as_of_the_close_and_extended_hours_are_ignored(self):
        intraday = {
            "Time Series (5min)": {
                "2026-12-22 15:50:00": {"4. close": "232.1000"},
                "2026-12-22 15:55:00": {"4. close": "232.4800"},
                "2026-12-22 16:00:00": {"4. close": "240.0000"},
                "2026-12-22 17:30:00": {"4. close": "241.0000"},
            }
        }
        p = provider_for(
            respond(
                {"OVERVIEW": OVERVIEW, "GLOBAL_QUOTE": GLOBAL_QUOTE, "TIME_SERIES_INTRADAY": intraday}
            )
        )
        q = p.get_quote("AAPL")
        assert q.price == 232.48
        assert q.as_of == datetime(2026, 12, 22, 21, 0, tzinfo=UTC)  # exactly 16:00 ET

    def test_quote_without_newer_intraday_bar_uses_close_of_trading_day(self):
        p = provider_for(
            respond(
                {
                    "OVERVIEW": OVERVIEW,
                    "GLOBAL_QUOTE": GLOBAL_QUOTE,
                    "TIME_SERIES_INTRADAY": {"Time Series (5min)": {}},
                }
            )
        )
        assert p.get_quote("AAPL").as_of == datetime(2026, 12, 22, 21, 0, tzinfo=UTC)

    def test_unknown_ticker_is_symbol_not_found(self):
        p = provider_for(respond({"OVERVIEW": {}, "GLOBAL_QUOTE": {"Global Quote": {}}}))
        with pytest.raises(SymbolNotFound):
            p.get_quote("ZZZZ")

    def test_server_error_is_provider_error(self):
        p = provider_for(lambda request: httpx.Response(503))
        with pytest.raises(ProviderError):
            p.get_quote("AAPL")

    def test_rate_limit_payload_is_provider_error(self):
        p = provider_for(lambda r: httpx.Response(200, json={"Information": "rate limit reached"}))
        with pytest.raises(ProviderError):
            p.get_quote("AAPL")

    def test_network_failure_is_provider_error(self):
        def boom(request):
            raise httpx.ConnectTimeout("slow")

        with pytest.raises(ProviderError):
            provider_for(boom).get_history("AAPL", "1M")

    def test_unconfigured_key_raises_provider_error_without_calling_out(self):
        def never(request):
            raise AssertionError("no request expected")

        p = provider_for(never, key="")
        with pytest.raises(ProviderError):
            p.get_quote("AAPL")
        with pytest.raises(ProviderError):
            p.get_history("AAPL", "1D")

    def test_daily_history_is_oldest_first_and_limited_to_range(self):
        p = provider_for(respond({"TIME_SERIES_DAILY": DAILY}))
        pts = p.get_history("AAPL", "1M")
        assert [x.close for x in pts] == [230.0, 233.32, 233.91]

    def test_one_day_history_keeps_only_latest_session(self):
        data = {
            "Time Series (5min)": {
                "2026-12-22 10:30:00": {"4. close": "232.48"},
                "2026-12-21 15:55:00": {"4. close": "233.32"},
            }
        }
        p = provider_for(respond({"TIME_SERIES_INTRADAY": data}))
        assert [x.close for x in p.get_history("AAPL", "1D")] == [232.48]

    def test_history_error_message_is_symbol_not_found(self):
        p = provider_for(lambda r: httpx.Response(200, json={"Error Message": "Invalid API call"}))
        with pytest.raises(SymbolNotFound):
            p.get_history("ZZZZ", "1Y")

    def test_build_provider_unconfigured_degrades_to_provider_error(self):
        p = build_provider("", "")
        with pytest.raises(ProviderError):
            p.get_quote("AAPL")
