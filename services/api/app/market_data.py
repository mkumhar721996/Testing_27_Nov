from datetime import datetime, timedelta
from typing import Literal, Protocol

from pydantic import BaseModel

DELAY_MINUTES = 15
EXCHANGES = ("NYSE", "Nasdaq")
SECURITY_TYPES = ("Common stock", "ETF")


class MarketDataUnavailable(Exception):
    pass


class RawQuote(BaseModel):
    ticker: str
    name: str
    exchange: str
    type: str
    price: float
    change_percent: float
    as_of: datetime


class Security(BaseModel):
    ticker: str
    name: str
    exchange: Literal["NYSE", "Nasdaq"]
    type: Literal["Common stock", "ETF"]
    price: float
    change_percent: float
    as_of: datetime


class IndexQuote(BaseModel):
    name: str
    value: float
    change_percent: float
    as_of: datetime


class MarketOverview(BaseModel):
    market_state: Literal["open", "closed"]
    delay_minutes: int | None
    as_of: datetime
    indices: list[IndexQuote]
    gainers: list[Security]
    losers: list[Security]


class MarketDataProvider(Protocol):
    def is_open(self, at: datetime) -> bool: ...
    def last_close(self, at: datetime) -> datetime: ...
    def indices(self, as_of: datetime) -> list[IndexQuote]: ...
    def candidates(self, as_of: datetime) -> list[RawQuote]: ...


class CoveredSecurities(Protocol):
    def covers(self, ticker: str) -> bool: ...


def build_overview(
    provider: MarketDataProvider,
    covered: CoveredSecurities,
    now: datetime,
    limit: int = 5,
) -> MarketOverview:
    if provider.is_open(now):
        state = "open"
        delay = DELAY_MINUTES
        as_of = now - timedelta(minutes=DELAY_MINUTES)
    else:
        state = "closed"
        delay = None
        as_of = provider.last_close(now)

    # Filter the raw quotes first so an OTC or warrant quote is dropped, never a validation error.
    securities = [
        Security(**q.model_dump())
        for q in provider.candidates(as_of)
        if q.exchange in EXCHANGES and q.type in SECURITY_TYPES and covered.covers(q.ticker)
    ]
    ranked = sorted(securities, key=lambda s: s.change_percent, reverse=True)
    gainers = [s for s in ranked if s.change_percent > 0][:limit]
    losers = [s for s in reversed(ranked) if s.change_percent < 0][:limit]

    return MarketOverview(
        market_state=state,
        delay_minutes=delay,
        as_of=as_of,
        indices=provider.indices(as_of),
        gainers=gainers,
        losers=losers,
    )
