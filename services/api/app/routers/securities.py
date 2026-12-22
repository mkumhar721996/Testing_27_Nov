from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query

from app.auth import CurrentUser, get_current_user
from app.securities.models import Security
from app.securities.repository import SecurityRepository, get_security_repository

router = APIRouter(prefix="/securities")

SEARCH_LIMIT = 25


@router.get("/search")
def search(
    user: Annotated[CurrentUser, Depends(get_current_user)],
    repository: Annotated[SecurityRepository, Depends(get_security_repository)],
    q: Annotated[str, Query(min_length=1, max_length=64)],
) -> list[Security]:
    term = q.strip()
    if not term:
        raise HTTPException(status_code=422, detail="Search text must not be blank")
    return repository.search(term, SEARCH_LIMIT)


@router.get("/{ticker}")
def get_security(
    ticker: str,
    user: Annotated[CurrentUser, Depends(get_current_user)],
    repository: Annotated[SecurityRepository, Depends(get_security_repository)],
) -> Security:
    security = repository.get(ticker)
    if security is None:
        raise HTTPException(status_code=404, detail="Security not found")
    return security
