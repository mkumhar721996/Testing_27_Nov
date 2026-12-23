from dataclasses import dataclass, field
from datetime import UTC, date, datetime
from typing import Protocol


@dataclass(frozen=True)
class PaymentConfirmation:
    receipt_number: str
    paid_date: date
    method: str
    transaction_reference: str
    issued_at: datetime


@dataclass(frozen=True)
class Payment:
    id: str
    amount_cents: int
    due_date: date
    amount_paid_cents: int = 0
    confirmation: PaymentConfirmation | None = None

    @property
    def is_paid(self) -> bool:
        return self.confirmation is not None


@dataclass(frozen=True)
class Policy:
    policy_number: str
    holder_sub: str
    holder_name: str
    agent_sub: str
    currency: str = "USD"
    payments: list[Payment] = field(default_factory=list)


class PolicyRecords(Protocol):
    def list_policies(self) -> list[Policy]: ...


def _confirmation(n: int, paid: date, method: str) -> PaymentConfirmation:
    return PaymentConfirmation(
        receipt_number=f"RCT-{n:05d}",
        paid_date=paid,
        method=method,
        transaction_reference=f"TXN-{n:08d}",
        issued_at=datetime(paid.year, paid.month, paid.day, 10, 0, tzinfo=UTC),
    )


_SAMPLE = [
    Policy(
        policy_number="POL-1001",
        holder_sub="auth0|sample-holder-1",
        holder_name="Ada Holder",
        agent_sub="auth0|sample-agent-1",
        payments=[
            Payment(
                "pay-1001-1",
                25_000,
                date(2026, 10, 20),
                25_000,
                _confirmation(1, date(2026, 10, 18), "Card"),
            ),
            Payment(
                "pay-1001-2",
                25_000,
                date(2026, 11, 20),
                25_000,
                _confirmation(2, date(2026, 11, 19), "Card"),
            ),
            Payment("pay-1001-3", 25_000, date(2026, 12, 10), 12_500),
            Payment("pay-1001-4", 25_000, date(2026, 12, 23)),
            Payment("pay-1001-5", 25_000, date(2027, 1, 20)),
        ],
    ),
    Policy(
        policy_number="POL-1002",
        holder_sub="auth0|sample-holder-2",
        holder_name="Bob Holder",
        agent_sub="auth0|sample-agent-1",
        payments=[Payment("pay-1002-1", 18_000, date(2026, 12, 1))],
    ),
    Policy(
        policy_number="POL-1003",
        holder_sub="auth0|sample-holder-3",
        holder_name="Cy Holder",
        agent_sub="auth0|sample-agent-2",
        payments=[
            Payment(
                "pay-1003-1",
                9_900,
                date(2026, 11, 5),
                9_900,
                _confirmation(3, date(2026, 11, 5), "Bank transfer"),
            ),
            Payment("pay-1003-2", 9_900, date(2027, 2, 5)),
        ],
    ),
]


class SamplePolicyRecords:
    def list_policies(self) -> list[Policy]:
        return list(_SAMPLE)


def get_policy_records() -> PolicyRecords:
    return SamplePolicyRecords()
