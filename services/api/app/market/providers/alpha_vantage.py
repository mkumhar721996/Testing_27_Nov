from datetime import UTC, datetime, timedelta
from typing import Any
from zoneinfo import ZoneInfo

import httpx

from app.market.hours import CLOSE_TIME, EXCHANGE_TZ
from app.market.models import HistoryPoint, HistoryRange, ProviderError, Quote, SymbolNotFound

BASE_URL = "https://www.alphavantage.co/query"
TIMEOUT_SECONDS = 5.0
BAR_LENGTH = timedelta(minutes=5)

# range -> (function, interval, series key, how many points / sessions to keep)
_HISTORY: dict[str, tuple[str, str | None, str, int]] = {
    "1D": ("TIME_SERIES_INTRADAY", "5min", "Time Series (5min)", 1),
    "1W": ("TIME_SERIES_INTRADAY", "30min", "Time Series (30min)", 5),
    "1M": ("TIME_SERIES_DAILY", None, "Time Series (Daily)", 22),
    "1Y": ("TIME_SERIES_DAILY", None, "Time Series (Daily)", 252),
    "5Y": ("TIME_SERIES_WEEKLY", None, "Weekly Time Series", 260),
}


def _utc(local: str) -> datetime:
    """Parse an Alpha Vantage exchange-time stamp ('2026-12-22 10:30:00' or a date) to UTC."""
    parsed = datetime.fromisoformat(local)
    return parsed.replace(tzinfo=ZoneInfo("America/New_York")).astimezone(UTC)


class AlphaVantageProvider:
    def __init__(self, api_key: str, client: httpx.Client | None = None, base_url: str = BASE_URL):
        self._key = api_key
        self._client = client or httpx.Client(timeout=TIMEOUT_SECONDS)
        self._base_url = base_url

    def _call(self, **params: str) -> dict[str, Any]:
        if not self._key:
            raise ProviderError("market data provider is not configured")
        try:
            response = self._client.get(
                self._base_url,
                params={**params, "apikey": self._key, "entitlement": "delayed"},
                timeout=TIMEOUT_SECONDS,
            )
            response.raise_for_status()
            data = response.json()
        except (httpx.HTTPError, ValueError) as exc:
            raise ProviderError(str(exc)) from exc
        if not isinstance(data, dict):
            raise ProviderError("unexpected payload")
        if "Error Message" in data:
            raise SymbolNotFound(params.get("symbol", ""))
        if "Note" in data or "Information" in data:
            raise ProviderError(data.get("Note") or data["Information"])
        return data

    def get_quote(self, symbol: str) -> Quote:
        raw = self._call(function="GLOBAL_QUOTE", symbol=symbol).get("Global Quote") or {}
        overview = self._call(function="OVERVIEW", symbol=symbol)
        if not raw or not overview:
            raise SymbolNotFound(symbol)
        intraday = self._call(
            function="TIME_SERIES_INTRADAY", symbol=symbol, interval="5min", outputsize="compact"
        ).get("Time Series (5min)")
        try:
            previous_close = float(raw["08. previous close"])
            day = raw["07. latest trading day"]
            price = float(raw["05. price"])
            as_of = datetime.combine(
                datetime.fromisoformat(day).date(), CLOSE_TIME, tzinfo=EXCHANGE_TZ
            ).astimezone(UTC)
            # Bars are stamped at their start: a bar covers [start, start + 5min). Ignore
            # extended-hours bars and report the end of the last regular bar, so the 15:55
            # bar means "as of 16:00".
            regular = [
                s
                for s in (intraday or {})
                if s[:10] == day and datetime.fromisoformat(s).time() < CLOSE_TIME
            ]
            if regular:
                latest = max(regular)
                price = float(intraday[latest]["4. close"])
                as_of = min(_utc(latest) + BAR_LENGTH, as_of)
            change = round(price - previous_close, 2)
            return Quote(
                price=price,
                change=change,
                change_pct=round(change / previous_close * 100, 2),
                as_of=as_of,
                open=float(raw["02. open"]),
                high=float(raw["03. high"]),
                low=float(raw["04. low"]),
                previous_close=previous_close,
                volume=int(raw["06. volume"]),
                name=overview.get("Name", symbol),
                exchange=overview.get("Exchange", ""),
                security_type=overview.get("AssetType", ""),
                currency=overview.get("Currency", "USD"),
            )
        except (KeyError, ValueError, ZeroDivisionError) as exc:
            raise ProviderError(f"unexpected quote payload: {exc}") from exc

    def get_history(self, symbol: str, range: HistoryRange) -> list[HistoryPoint]:
        function, interval, series_key, keep = _HISTORY[range]
        params = {"function": function, "symbol": symbol, "outputsize": "full" if keep > 100 else "compact"}
        if interval:
            params["interval"] = interval
        series = self._call(**params).get(series_key)
        if not series:
            raise ProviderError("no history in payload")
        stamps = sorted(series)
        if interval:  # keep the last `keep` sessions
            days = sorted({s[:10] for s in stamps})[-keep:]
            stamps = [s for s in stamps if s[:10] in days]
        else:
            stamps = stamps[-keep:]
        try:
            return [HistoryPoint(t=_utc(s), close=float(series[s]["4. close"])) for s in stamps]
        except (KeyError, ValueError) as exc:
            raise ProviderError(f"unexpected history payload: {exc}") from exc
