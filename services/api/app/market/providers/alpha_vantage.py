from datetime import UTC, datetime, time, timedelta
from typing import Any

import httpx

from app.market.hours import MARKET_TZ
from app.market.models import HistoryPoint, HistoryRange, ProviderError, Quote, SymbolNotFound

BASE_URL = "https://www.alphavantage.co/query"
TIMEOUT_SECONDS = 5.0

# range -> (function, extra params, how far back from the latest point)
_HISTORY: dict[HistoryRange, tuple[str, dict[str, str], timedelta]] = {
    "1D": ("TIME_SERIES_INTRADAY", {"interval": "5min", "outputsize": "full"}, timedelta(0)),
    "1W": ("TIME_SERIES_INTRADAY", {"interval": "60min", "outputsize": "full"}, timedelta(days=7)),
    "1M": ("TIME_SERIES_DAILY", {"outputsize": "compact"}, timedelta(days=30)),
    "1Y": ("TIME_SERIES_DAILY", {"outputsize": "full"}, timedelta(days=365)),
    "5Y": ("TIME_SERIES_WEEKLY", {}, timedelta(days=5 * 365)),
}


class AlphaVantageProvider:
    def __init__(self, api_key: str, client: httpx.Client | None = None):
        self._api_key = api_key
        self._client = client or httpx.Client(timeout=TIMEOUT_SECONDS)

    def get_quote(self, symbol: str) -> Quote:
        raw = self._call("GLOBAL_QUOTE", symbol).get("Global Quote") or {}
        if not raw:
            raise SymbolNotFound(symbol)
        overview = self._call("OVERVIEW", symbol)
        if not overview:
            raise SymbolNotFound(symbol)
        bars = self._series(self._call("TIME_SERIES_INTRADAY", symbol, interval="5min"))
        try:
            return Quote(
                symbol=symbol,
                name=overview["Name"],
                exchange=overview["Exchange"],
                security_type=overview["AssetType"],
                currency=overview.get("Currency", "USD"),
                price=float(raw["05. price"]),
                change=float(raw["09. change"]),
                change_pct=float(raw["10. change percent"].rstrip("%")),
                as_of=bars[-1][0],
                open=float(raw["02. open"]),
                high=float(raw["03. high"]),
                low=float(raw["04. low"]),
                previous_close=float(raw["08. previous close"]),
                volume=int(raw["06. volume"]),
            )
        except (KeyError, ValueError, IndexError) as exc:
            raise ProviderError(f"unexpected quote payload for {symbol}") from exc

    def get_history(self, symbol: str, range: HistoryRange) -> list[HistoryPoint]:
        function, params, span = _HISTORY[range]
        bars = self._series(self._call(function, symbol, **params))
        if not bars:
            return []
        latest = bars[-1][0]
        if range == "1D":
            day = latest.astimezone(MARKET_TZ).date()
            bars = [b for b in bars if b[0].astimezone(MARKET_TZ).date() == day]
        else:
            bars = [b for b in bars if b[0] >= latest - span]
        return [HistoryPoint(t=t, close=close) for t, close in bars]

    def _call(self, function: str, symbol: str, **params: str) -> dict[str, Any]:
        if not self._api_key:
            raise ProviderError("market data provider is not configured")
        query = {"function": function, "symbol": symbol, "apikey": self._api_key, **params}
        try:
            response = self._client.get(BASE_URL, params=query, timeout=TIMEOUT_SECONDS)
            response.raise_for_status()
            payload = response.json()
        except (httpx.HTTPError, ValueError) as exc:
            raise ProviderError(f"{function} failed: {type(exc).__name__}") from exc
        if "Error Message" in payload:
            raise SymbolNotFound(symbol)
        if "Note" in payload or "Information" in payload:
            raise ProviderError("provider rate limit reached")
        return payload

    @staticmethod
    def _series(payload: dict[str, Any]) -> list[tuple[datetime, float]]:
        """Parse the `Time Series ...` block into (UTC time, close), oldest first."""
        key = next((k for k in payload if "Time Series" in k), None)
        if key is None:
            raise ProviderError("provider answered without a time series")
        out = []
        try:
            for stamp, bar in payload[key].items():
                if len(stamp) == 10:  # daily or weekly bar: stamped at the 16:00 ET close
                    local = datetime.combine(
                        datetime.fromisoformat(stamp).date(), time(16, 0), tzinfo=MARKET_TZ
                    )
                else:
                    local = datetime.fromisoformat(stamp).replace(tzinfo=MARKET_TZ)
                out.append((local.astimezone(UTC), float(bar["4. close"])))
        except (KeyError, ValueError) as exc:
            raise ProviderError("unexpected time series payload") from exc
        return sorted(out)
