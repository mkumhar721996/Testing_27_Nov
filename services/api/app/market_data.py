from datetime import datetime, timedelta
from typing import Literal, Protocol

from pydantic import BaseModel

DELAY_MINUTES = 15
DELAY = timedelta(minutes=DELAY_MINUTES)
INDEX_ORDER = ["S&P 500", "Dow Jones Industrial Average", "Nasdaq Composite"]
EXCHANGES = {"NYSE", "Nasdaq"}
TYPES = {"Common stock", "ETF"}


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


class MarketDataUnavailable(Exception):
    pass


class MarketDataProvider(Protocol):
    def is_open(self, at: datetime) -> bool: ...
    def last_close(self, at: datetime) -> datetime: ...
    def indices(self, as_of: datetime) -> list[IndexQuote]: ...
    def candidates(self, as_of: datetime) -> list[RawQuote]: ...


class CoveredSecurities(Protocol):
    def covers(self, ticker: str) -> bool: ...


def build_overview(
    provider: MarketDataProvider, covered: CoveredSecurities, now: datetime, limit: int = 5
) -> MarketOverview:
    is_open = provider.is_open(now)
    as_of = now - DELAY if is_open else provider.last_close(now)

    indices = {i.name: i for i in provider.indices(as_of)}
    if not all(name in indices for name in INDEX_ORDER):
        raise MarketDataUnavailable("missing index quote")

    # Filter the raw quotes first, so an unlisted or other-type quote is dropped, not rejected.
    securities = [
        Security(**q.model_dump())
        for q in provider.candidates(as_of)
        if q.exchange in EXCHANGES and q.type in TYPES and covered.covers(q.ticker)
    ]
    gainers = sorted((s for s in securities if s.change_percent > 0), key=lambda s: -s.change_percent)
    losers = sorted((s for s in securities if s.change_percent < 0), key=lambda s: s.change_percent)

    return MarketOverview(
        market_state="open" if is_open else "closed",
        delay_minutes=DELAY_MINUTES if is_open else None,
        as_of=as_of,
        indices=[indices[name] for name in INDEX_ORDER],
        gainers=gainers[:limit],
        losers=losers[:limit],
    )
