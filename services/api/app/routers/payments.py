from dataclasses import asdict
from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Response

from app.auth import CurrentUser, get_current_user
from app.clock import get_today
from app.confirmation_pdf import ConfirmationView, render_confirmation_pdf
from app.payments import to_view, visible_policies
from app.policy_records import PolicyRecords, get_policy_records

router = APIRouter()

User = Annotated[CurrentUser, Depends(get_current_user)]
Records = Annotated[PolicyRecords, Depends(get_policy_records)]


def _confirmation(payment_id: str, user: CurrentUser, records: PolicyRecords) -> ConfirmationView:
    for policy in visible_policies(user, records.list_policies()):
        for payment in policy.payments:
            if payment.id == payment_id and payment.confirmation is not None:
                c = payment.confirmation
                return ConfirmationView(
                    receipt_number=c.receipt_number,
                    client_name=policy.holder_name,
                    policy_number=policy.policy_number,
                    amount_cents=payment.amount_cents,
                    currency=policy.currency,
                    paid_date=c.paid_date,
                    method=c.method,
                    transaction_reference=c.transaction_reference,
                    status="Paid",
                    issued_at=c.issued_at,
                )
    raise HTTPException(status_code=404, detail="Not found")


@router.get("/payments")
def list_payments(user: User, records: Records, today: Annotated[date, Depends(get_today)]):
    payments = [
        {
            **asdict(to_view(payment, today)),
            "policy_number": policy.policy_number,
            "holder_name": policy.holder_name,
            "currency": policy.currency,
        }
        for policy in visible_policies(user, records.list_policies())
        for payment in policy.payments
    ]
    return {"payments": payments}


@router.get("/payments/{payment_id}/confirmation")
def get_confirmation(payment_id: str, user: User, records: Records) -> ConfirmationView:
    return _confirmation(payment_id, user, records)


@router.get("/payments/{payment_id}/confirmation.pdf")
def get_confirmation_pdf(payment_id: str, user: User, records: Records) -> Response:
    pdf = render_confirmation_pdf(_confirmation(payment_id, user, records))
    return Response(
        content=pdf,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="confirmation-{payment_id}.pdf"'},
    )
