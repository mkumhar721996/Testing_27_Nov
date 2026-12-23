from datetime import date
from decimal import Decimal

from app.policies import Nominee, PolicyRecord

HOLDER = "auth0|u1"


def _policy(number: str, name: str, **overrides) -> PolicyRecord:
    fields = {
        "holder_sub": HOLDER,
        "policy_number": number,
        "policy_name": name,
        "policy_type": "Endowment",
        "status": "Active",
        "insurer": "Sample Life Insurance",
        "start_date": date(2020, 6, 1),
        "term_years": 10,
        "sum_assured": Decimal("200000.00"),
        "premium_amount": Decimal("1500.00"),
        "premium_frequency": "Monthly",
        "next_premium_due_date": date(2027, 1, 1),
        "maturity_date": date(2030, 6, 1),
        "maturity_amount": Decimal("250000.00"),
        "nominee": None,
    }
    fields.update(overrides)
    return PolicyRecord(**fields)


def build_sample_policies(today: date) -> dict[str, PolicyRecord]:
    records = [
        _policy(
            "POL-1001",
            "Family Protect Plan",
            nominee=Nominee(name="A. Rao", relationship="Spouse"),
            payment_history=[{"date": "2026-11-01", "amount": "1500.00"}],
            payment_status="Paid",
            overdue=True,
            overdue_amount=Decimal("1500.00"),
            payment_confirmations=["CONF-0001"],
        ),
        _policy("POL-1002", "Savings Builder"),
        _policy("POL-1003", "Future Secure", maturity_amount=None),
        _policy("POL-1004", "Legacy Endowment", maturity_date=date(2020, 1, 1)),
        _policy("POL-1005", "Maturing Today", maturity_date=today),
        _policy("POL-1006", "Whole Life Cover", policy_type="Whole life", maturity_date=None,
                maturity_amount=None),
        _policy("POL-9001", "Another Holder Plan", holder_sub="auth0|other"),
    ]
    return {r.policy_number: r for r in records}


class SamplePolicyStore:
    def __init__(self, today: date | None = None) -> None:
        self._records = build_sample_policies(today or date.today())

    def get(self, policy_id: str) -> PolicyRecord | None:
        return self._records.get(policy_id)
