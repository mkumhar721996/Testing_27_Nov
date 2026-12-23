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
QUOTE_TTL_SECONDS = 60
HISTORY_TTL_SECONDS = {"1D": 60, "1W": 900, "1M": 900, "1Y": 900, "5Y": 900}

_points = TypeAdapter(list[HistoryPoint])


class StockService:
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
        self._tolerance = timedelta(minutes=stale_after_minutes)

    def get_quote(self, symbol: str) -> QuoteResponse:
        symbol = symbol.upper()
        session = market_session(self._clock())
        quote = self._load_quote(symbol)
        if quote is None:
            return self._unavailable(symbol, session)
        return self._respond(symbol, quote, session)

    def get_history(self, symbol: str, range: HistoryRange) -> HistoryResponse:
        symbol = symbol.upper()
        fresh_key = f"history:fresh:{symbol}:{range}"
        last_key = f"history:last:{symbol}:{range}"
        cached = self._cache.get(fresh_key)
        if cached is not None:
            return HistoryResponse(
                symbol=symbol, range=range, freshness="fresh", points=_points.validate_json(cached)
            )
        try:
            points = self._provider.get_history(symbol, range)
        except ProviderError:
            last = self._cache.get(last_key)
            if last is None:
                return HistoryResponse(symbol=symbol, range=range, freshness="unavailable", points=[])
            return HistoryResponse(
                symbol=symbol, range=range, freshness="stale", points=_points.validate_json(last)
            )
        payload = _points.dump_json(points).decode()
        self._cache.set(fresh_key, payload, HISTORY_TTL_SECONDS[range])
        self._cache.set(last_key, payload, None)
        return HistoryResponse(symbol=symbol, range=range, freshness="fresh", points=points)

    def _load_quote(self, symbol: str) -> Quote | None:
        fresh_key = f"quote:fresh:{symbol}"
        last_key = f"quote:last:{symbol}"
        cached = self._cache.get(fresh_key)
        if cached is not None:
            return Quote.model_validate_json(cached)
        try:
            quote = self._provider.get_quote(symbol)
        except ProviderError:
            last = self._cache.get(last_key)
            return None if last is None else Quote.model_validate_json(last)
        payload = quote.model_dump_json()
        self._cache.set(fresh_key, payload, QUOTE_TTL_SECONDS)
        self._cache.set(last_key, payload, None)
        return quote

    def _is_stale(self, quote: Quote, session: MarketSession) -> bool:
        if session.state == "open":
            expected = self._clock() - timedelta(minutes=DELAY_MINUTES) - self._tolerance
            return quote.as_of < expected
        return quote.as_of < session.last_close

    def _respond(self, symbol: str, quote: Quote, session: MarketSession) -> QuoteResponse:
        if self._is_stale(quote, session):
            freshness, delay = "stale", None
        elif session.state == "open":
            freshness, delay = "delayed", DELAY_MINUTES
        else:
            freshness, delay = "last_close", None
        return QuoteResponse(
            symbol=symbol,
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

    def _unavailable(self, symbol: str, session: MarketSession) -> QuoteResponse:
        return QuoteResponse(
            symbol=symbol,
            name=None,
            exchange=None,
            security_type=None,
            currency="USD",
            market_state=session.state,
            freshness="unavailable",
            delay_minutes=None,
            price=None,
            change=None,
            change_pct=None,
            as_of=None,
            day=None,
        )
