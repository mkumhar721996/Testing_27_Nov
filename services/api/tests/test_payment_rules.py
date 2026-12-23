from datetime import UTC, date, datetime

import pytest

from app.payments import to_view
from app.policy_records import Payment, PaymentConfirmation

DUE = date(2026, 12, 10)


def unpaid(paid_so_far=0):
    return Payment(id="p1", amount_cents=25_000, due_date=DUE, amount_paid_cents=paid_so_far)


def paid():
    conf = PaymentConfirmation(
        receipt_number="R-1",
        paid_date=date(2026, 12, 1),
        method="Card",
        transaction_reference="T-1",
        issued_at=datetime(2026, 12, 1, 9, 0, tzinfo=UTC),
    )
    return Payment(
        id="p2", amount_cents=25_000, due_date=DUE, amount_paid_cents=25_000, confirmation=conf
    )


class TestPaymentRules:
    def test_due_on_the_due_date_is_not_overdue(self):
        v = to_view(unpaid(), date(2026, 12, 10))
        assert v.status == "due"
        assert v.days_overdue == 0

    def test_overdue_the_day_after(self):
        v = to_view(unpaid(), date(2026, 12, 11))
        assert v.status == "overdue"
        assert v.days_overdue == 1

    def test_days_overdue_counts_days(self):
        assert to_view(unpaid(), date(2026, 12, 15)).days_overdue == 5

    def test_original_due_date_is_kept(self):
        assert to_view(unpaid(), date(2026, 12, 11)).due_date == DUE

    def test_outstanding_is_amount_minus_paid(self):
        assert to_view(unpaid(12_500), date(2026, 12, 15)).outstanding_cents == 12_500

    @pytest.mark.parametrize("today", [date(2026, 12, 1), date(2027, 1, 30)])
    def test_paid_is_never_overdue(self, today):
        v = to_view(paid(), today)
        assert v.status == "paid"
        assert v.days_overdue == 0
        assert v.outstanding_cents == 0
        assert v.confirmation_available is True

    def test_unpaid_has_no_confirmation(self):
        assert to_view(unpaid(), date(2026, 12, 1)).confirmation_available is False
