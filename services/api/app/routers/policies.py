from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status

from app.auth import CurrentUser, get_current_user
from app.policies import (
    PolicyDetail,
    PolicyRecordsUnavailable,
    PolicyStore,
    can_view,
    to_detail,
)
from app.sample_policies import SamplePolicyStore

router = APIRouter()


def get_policy_store() -> PolicyStore:
    return SamplePolicyStore()


def get_today() -> date:
    return date.today()


@router.get("/policies/{policy_id}")
def get_policy(
    policy_id: str,
    user: Annotated[CurrentUser, Depends(get_current_user)],
    store: Annotated[PolicyStore, Depends(get_policy_store)],
    today: Annotated[date, Depends(get_today)],
) -> PolicyDetail:
    try:
        record = store.get(policy_id)
    except PolicyRecordsUnavailable:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Policy records are unavailable",
        ) from None
    if record is None or not can_view(user, record):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Policy not found")
    return to_detail(record, today)
