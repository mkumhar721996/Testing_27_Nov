from datetime import UTC, datetime

from app.market.hours import market_session


def dt(s: str) -> datetime:
    return datetime.fromisoformat(s)


class TestMarketHours:
    def test_open_during_session(self):
        assert market_session(dt("2026-12-22T15:45:00Z")).state == "open"

    def test_closed_on_christmas(self):
        s = market_session(dt("2026-12-25T15:45:00Z"))
        assert s.state == "closed"
        assert s.last_close == datetime(2026, 12, 24, 21, 0, tzinfo=UTC)

    def test_closed_on_saturday_last_close_is_friday(self):
        s = market_session(dt("2026-12-19T15:45:00Z"))
        assert s.state == "closed"
        assert s.last_close == datetime(2026, 12, 18, 21, 0, tzinfo=UTC)

    def test_closed_before_open(self):
        s = market_session(dt("2026-12-22T14:29:00Z"))  # 09:29 ET
        assert s.state == "closed"
        assert s.last_close == datetime(2026, 12, 21, 21, 0, tzinfo=UTC)

    def test_opens_at_0930(self):
        assert market_session(dt("2026-12-22T14:30:00Z")).state == "open"

    def test_closed_at_1600(self):
        s = market_session(dt("2026-12-22T21:00:00Z"))
        assert s.state == "closed"
        assert s.last_close == datetime(2026, 12, 22, 21, 0, tzinfo=UTC)

    def test_open_session_last_close_is_previous_session(self):
        s = market_session(dt("2026-12-22T15:45:00Z"))
        assert s.last_close == datetime(2026, 12, 21, 21, 0, tzinfo=UTC)

    def test_summer_time_uses_utc_minus_four(self):
        assert market_session(dt("2026-07-01T13:30:00Z")).state == "open"
        assert market_session(dt("2026-07-01T13:29:00Z")).state == "closed"

    def test_holiday_skipped_for_last_close(self):
        s = market_session(dt("2026-11-27T15:00:00Z"))  # day after Thanksgiving, open
        assert s.state == "open"
        assert s.last_close == datetime(2026, 11, 25, 21, 0, tzinfo=UTC)
