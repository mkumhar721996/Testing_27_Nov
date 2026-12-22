from dataclasses import dataclass
from datetime import UTC, date, datetime, time, timedelta
from typing import Literal
from zoneinfo import ZoneInfo

MARKET_TZ = ZoneInfo("America/New_York")
OPEN = time(9, 30)
CLOSE = time(16, 0)

# NYSE full-day holidays. Early closes (13:00) are not modelled.
HOLIDAYS = frozenset(
    date.fromisoformat(d)
    for d in (
        "2026-01-01", "2026-01-19", "2026-02-16", "2026-04-03", "2026-05-25",
        "2026-06-19", "2026-07-03", "2026-09-07", "2026-11-26", "2026-12-25",
        "2027-01-01", "2027-01-18", "2027-02-15", "2027-03-26", "2027-05-31",
        "2027-06-18", "2027-07-05", "2027-09-06", "2027-11-25", "2027-12-24",
    )
)  # fmt: skip


@dataclass(frozen=True)
class MarketSession:
    state: Literal["open", "closed"]
    last_close: datetime  # 16:00 ET of the most recent completed session, tz-aware


def _is_trading_day(d: date) -> bool:
    return d.weekday() < 5 and d not in HOLIDAYS


def _at(d: date, t: time) -> datetime:
    return datetime.combine(d, t, tzinfo=MARKET_TZ)


def market_session(now: datetime) -> MarketSession:
    local = now.astimezone(MARKET_TZ)
    today = local.date()
    is_open = _is_trading_day(today) and _at(today, OPEN) <= local < _at(today, CLOSE)

    day = today
    while not (_is_trading_day(day) and _at(day, CLOSE) <= local):
        day -= timedelta(days=1)
    return MarketSession(
        state="open" if is_open else "closed",
        last_close=_at(day, CLOSE).astimezone(UTC),
    )
