from typing import Annotated

from fastapi import APIRouter, Depends

from app.auth import CurrentUser
from app.models import Payment
from app.repository import Repository, get_repository
from app.routers.policies import policy_viewer

router = APIRouter()


@router.get("/payments")
def list_payments(
    user: Annotated[CurrentUser, Depends(policy_viewer)],
    repo: Annotated[Repository, Depends(get_repository)],
) -> list[Payment]:
    return repo.list_payments(user.role, user.sub)
