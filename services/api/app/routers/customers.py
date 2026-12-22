from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status

from app.auth import CurrentUser, require_policy_role
from app.models import Customer
from app.repository import Repository, get_repository

router = APIRouter()


@router.get("/customers")
def list_customers(
    user: Annotated[CurrentUser, Depends(require_policy_role)],
    repo: Annotated[Repository, Depends(get_repository)],
) -> list[Customer]:
    if user.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Admin only")
    return repo.list_customers()
