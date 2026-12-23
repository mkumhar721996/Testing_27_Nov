from datetime import date
from decimal import Decimal
from typing import Protocol

from pydantic import BaseModel

from app.auth import CurrentUser


class Nominee(BaseModel):
    name: str
    relationship: str


class PolicyRecord(BaseModel):
    """A stored policy, including payment data that belongs to Premium Payments."""

    holder_sub: str
    policy_number: str
    policy_name: str
    policy_type: str
    status: str
    insurer: str
    start_date: date
    term_years: int
    sum_assured: Decimal
    premium_amount: Decimal
    premium_frequency: str
    next_premium_due_date: date
    maturity_date: date | None = None
    maturity_amount: Decimal | None = None
    nominee: Nominee | None = None
    payment_history: list[dict] = []
    payment_status: str | None = None
    overdue: bool = False
    overdue_amount: Decimal | None = None
    payment_confirmations: list[str] = []


class PolicyDetail(BaseModel):
    policy_number: str
    policy_name: str
    policy_type: str
    status: str
    insurer: str
    start_date: date
    term_years: int
    sum_assured: Decimal
    premium_amount: Decimal
    premium_frequency: str
    next_premium_due_date: date
    maturity_date: date | None
    maturity_amount: Decimal | None
    is_matured: bool
    nominee: Nominee | None


class PolicyRecordsUnavailable(Exception):
    pass


class PolicyStore(Protocol):
    def get(self, policy_id: str) -> PolicyRecord | None:
        """Raises PolicyRecordsUnavailable when the records cannot be loaded."""
        ...


def can_view(user: CurrentUser, record: PolicyRecord) -> bool:
    # Placeholder until the Agent & Admin Management epic defines role-based access.
    return record.holder_sub == user.sub


def to_detail(record: PolicyRecord, today: date) -> PolicyDetail:
    return PolicyDetail(
        policy_number=record.policy_number,
        policy_name=record.policy_name,
        policy_type=record.policy_type,
        status=record.status,
        insurer=record.insurer,
        start_date=record.start_date,
        term_years=record.term_years,
        sum_assured=record.sum_assured,
        premium_amount=record.premium_amount,
        premium_frequency=record.premium_frequency,
        next_premium_due_date=record.next_premium_due_date,
        maturity_date=record.maturity_date,
        maturity_amount=record.maturity_amount,
        is_matured=record.maturity_date is not None and record.maturity_date < today,
        nominee=record.nominee,
    )
