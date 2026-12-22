from collections.abc import Callable
from datetime import datetime, timedelta

from pydantic import TypeAdapter

from app.market.cache import Cache
from app.market.hours import MarketSession, market_session
from app.market.models import (
    DayFigures,
    HistoryPoint,
    HistoryRange,
    HistoryResponse,
    ProviderError,
    Quote,
    QuoteResponse,
)
from app.market.provider import QuoteProvider

DELAY_MINUTES = 15
QUOTE_TTL = 60
_POINTS = TypeAdapter(list[HistoryPoint])


def _history_ttl(range: HistoryRange) -> int:
    return 60 if range == "1D" else 15 * 60


class StockService:
    """Decides what a stock page may show; a provider failure is never an error to the caller.

    Only SymbolNotFound propagates.
    """

    def __init__(
        self,
        provider: QuoteProvider,
        cache: Cache,
        clock: Callable[[], datetime],
        stale_after_minutes: int = 30,
    ):
        self._provider = provider
        self._cache = cache
        self._clock = clock
        self._stale_after = timedelta(minutes=stale_after_minutes)

    def get_quote(self, symbol: str) -> QuoteResponse:
        symbol = symbol.upper()
        now = self._clock()
        session = market_session(now)
        quote = self._quote(symbol)
        if quote is None:
            return QuoteResponse(symbol=symbol, market_state=session.state, freshness="unavailable")
        return self._quote_response(quote, session, now)

    def get_history(self, symbol: str, range: HistoryRange) -> HistoryResponse:
        symbol = symbol.upper()
        session = market_session(self._clock())
        fresh_key = f"history:fresh:{symbol}:{range}"
        last_key = f"history:last:{symbol}:{range}"

        cached = self._cache.get(fresh_key)
        if cached is not None:
            points, failed = _POINTS.validate_json(cached), False
        else:
            try:
                points = self._provider.get_history(symbol, range)
                failed = False
                raw = _POINTS.dump_json(points).decode()
                self._cache.set(fresh_key, raw, _history_ttl(range))
                self._cache.set(last_key, raw, None)
            except ProviderError:
                failed = True
                last = self._cache.get(last_key)
                points = _POINTS.validate_json(last) if last is not None else []

        if not points:
            return HistoryResponse(
                symbol=symbol,
                range=range,
                market_state=session.state,
                freshness="unavailable",
                points=[],
            )
        if failed:
            freshness = "stale"
        else:
            freshness = "delayed" if session.state == "open" else "last_close"
        return HistoryResponse(
            symbol=symbol,
            range=range,
            market_state=session.state,
            freshness=freshness,
            as_of=points[-1].t,
            points=points,
        )

    def _quote(self, symbol: str) -> Quote | None:
        cached = self._cache.get(f"quote:fresh:{symbol}")
        if cached is not None:
            return Quote.model_validate_json(cached)
        try:
            quote = self._provider.get_quote(symbol)
        except ProviderError:
            last = self._cache.get(f"quote:last:{symbol}")
            return Quote.model_validate_json(last) if last is not None else None
        raw = quote.model_dump_json()
        self._cache.set(f"quote:fresh:{symbol}", raw, QUOTE_TTL)
        self._cache.set(f"quote:last:{symbol}", raw, None)
        return quote

    def _quote_response(self, quote: Quote, session: MarketSession, now: datetime) -> QuoteResponse:
        if session.state == "open":
            oldest_ok = now - timedelta(minutes=DELAY_MINUTES) - self._stale_after
            current = quote.as_of >= oldest_ok
            freshness, delay = "delayed", DELAY_MINUTES
        else:
            current = quote.as_of >= session.last_close
            freshness, delay = "last_close", None
        if not current:
            freshness, delay = "stale", None
        return QuoteResponse(
            symbol=quote.symbol,
            name=quote.name,
            exchange=quote.exchange,
            security_type=quote.security_type,
            currency=quote.currency,
            market_state=session.state,
            freshness=freshness,
            delay_minutes=delay,
            price=quote.price,
            change=quote.change,
            change_pct=quote.change_pct,
            as_of=quote.as_of,
            day=DayFigures(
                open=quote.open,
                high=quote.high,
                low=quote.low,
                previous_close=quote.previous_close,
                volume=quote.volume,
            ),
        )
