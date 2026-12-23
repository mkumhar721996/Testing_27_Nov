from dataclasses import dataclass
from datetime import date
from typing import Literal

from app.auth import CurrentUser
from app.policy_records import Payment, Policy

Status = Literal["paid", "due", "overdue"]


@dataclass(frozen=True)
class PaymentView:
    id: str
    amount_cents: int
    due_date: date
    status: Status
    days_overdue: int
    outstanding_cents: int
    confirmation_available: bool


def visible_policies(user: CurrentUser, policies: list[Policy]) -> list[Policy]:
    if user.role == "wfc_admin":
        return policies
    if user.role == "fundraising_consultant":
        return [p for p in policies if p.agent_sub == user.sub]
    return [p for p in policies if p.holder_sub == user.sub]


def to_view(payment: Payment, today: date) -> PaymentView:
    if payment.is_paid:
        status: Status = "paid"
    elif payment.due_date < today:
        status = "overdue"
    else:
        status = "due"
    return PaymentView(
        id=payment.id,
        amount_cents=payment.amount_cents,
        due_date=payment.due_date,
        status=status,
        days_overdue=(today - payment.due_date).days if status == "overdue" else 0,
        outstanding_cents=0
        if status == "paid"
        else payment.amount_cents - payment.amount_paid_cents,
        confirmation_available=payment.is_paid,
    )
