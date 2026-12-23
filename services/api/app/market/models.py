from datetime import datetime
from typing import Literal

from pydantic import BaseModel

HistoryRange = Literal["1D", "1W", "1M", "1Y", "5Y"]


class Quote(BaseModel):
    price: float
    change: float
    change_pct: float
    as_of: datetime
    open: float
    high: float
    low: float
    previous_close: float
    volume: int
    name: str
    exchange: str
    security_type: str
    currency: str = "USD"


class HistoryPoint(BaseModel):
    t: datetime
    close: float


class ProviderError(Exception):
    """The provider could not answer (network, rate limit, bad payload, not configured)."""


class SymbolNotFound(Exception):
    """The provider does not know this ticker."""


class DayFigures(BaseModel):
    open: float
    high: float
    low: float
    previous_close: float
    volume: int


class QuoteResponse(BaseModel):
    symbol: str
    name: str | None
    exchange: str | None
    security_type: str | None
    currency: str
    market_state: Literal["open", "closed"]
    freshness: Literal["delayed", "last_close", "stale", "unavailable"]
    delay_minutes: int | None
    price: float | None
    change: float | None
    change_pct: float | None
    as_of: datetime | None
    day: DayFigures | None


class HistoryResponse(BaseModel):
    symbol: str
    range: HistoryRange
    freshness: Literal["fresh", "stale", "unavailable"]
    points: list[HistoryPoint]
