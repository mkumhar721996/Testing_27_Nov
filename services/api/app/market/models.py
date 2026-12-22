from datetime import datetime
from typing import Literal

from pydantic import BaseModel

HistoryRange = Literal["1D", "1W", "1M", "1Y", "5Y"]
MarketState = Literal["open", "closed"]
Freshness = Literal["delayed", "last_close", "stale", "unavailable"]


class ProviderError(Exception):
    """The market-data provider could not answer (outage, rate limit, no key)."""


class SymbolNotFound(Exception):
    """The provider does not know the ticker."""


class Quote(BaseModel):
    symbol: str
    name: str
    exchange: str
    security_type: str
    currency: str = "USD"
    price: float
    change: float
    change_pct: float
    as_of: datetime
    open: float
    high: float
    low: float
    previous_close: float
    volume: int


class HistoryPoint(BaseModel):
    t: datetime
    close: float


class DayFigures(BaseModel):
    open: float
    high: float
    low: float
    previous_close: float
    volume: int


class QuoteResponse(BaseModel):
    symbol: str
    name: str | None = None
    exchange: str | None = None
    security_type: str | None = None
    currency: str | None = None
    market_state: MarketState
    freshness: Freshness
    delay_minutes: int | None = None
    price: float | None = None
    change: float | None = None
    change_pct: float | None = None
    as_of: datetime | None = None
    day: DayFigures | None = None


class HistoryResponse(BaseModel):
    symbol: str
    range: HistoryRange
    market_state: MarketState
    freshness: Freshness
    as_of: datetime | None = None
    points: list[HistoryPoint]
