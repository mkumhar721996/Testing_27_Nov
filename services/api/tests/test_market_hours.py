from datetime import UTC, datetime
from zoneinfo import ZoneInfo

from app.market.hours import market_session

ET = ZoneInfo("America/New_York")


def dt(s: str) -> datetime:
    return datetime.fromisoformat(s)


class TestMarketHours:
    def test_open_during_the_session(self):
        assert market_session(dt("2026-12-22T15:45:00Z")).state == "open"

    def test_christmas_is_closed(self):
        s = market_session(dt("2026-12-25T15:45:00Z"))
        assert s.state == "closed"
        assert s.last_close == datetime(2026, 12, 24, 16, 0, tzinfo=ET)

    def test_saturday_is_closed_and_last_close_is_friday(self):
        s = market_session(dt("2026-12-26T15:00:00Z"))
        assert s.state == "closed"
        assert s.last_close.astimezone(UTC) == datetime(2026, 12, 24, 21, 0, tzinfo=UTC)

    def test_before_the_open_is_closed_with_previous_close(self):
        s = market_session(datetime(2026, 12, 22, 9, 29, tzinfo=ET))
        assert s.state == "closed"
        assert s.last_close == datetime(2026, 12, 21, 16, 0, tzinfo=ET)

    def test_open_at_09_30(self):
        assert market_session(datetime(2026, 12, 22, 9, 30, tzinfo=ET)).state == "open"

    def test_16_00_is_closed_and_is_the_last_close(self):
        s = market_session(datetime(2026, 12, 22, 16, 0, tzinfo=ET))
        assert s.state == "closed"
        assert s.last_close == datetime(2026, 12, 22, 16, 0, tzinfo=ET)

    def test_open_session_last_close_is_previous_day(self):
        s = market_session(dt("2026-12-22T15:45:00Z"))
        assert s.last_close == datetime(2026, 12, 21, 16, 0, tzinfo=ET)

    def test_monday_morning_last_close_skips_weekend(self):
        s = market_session(datetime(2026, 12, 21, 8, 0, tzinfo=ET))
        assert s.last_close == datetime(2026, 12, 18, 16, 0, tzinfo=ET)
