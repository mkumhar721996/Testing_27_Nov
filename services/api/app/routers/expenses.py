from datetime import date
from decimal import Decimal
from functools import lru_cache
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import StreamingResponse

from app.auth import CurrentUser, get_current_user
from app.expenses.csv_export import csv_chunks
from app.expenses.models import ExpenseList, ExpenseQuery, ExpenseStatus
from app.expenses.repository import ExpenseRepository, PostgresExpenseRepository
from app.organizations.models import OrganizationOut
from app.organizations.repository import OrganizationRepository
from app.routers.organizations import get_repository

router = APIRouter(
    prefix="/organizations/{org_id}/expenses", dependencies=[Depends(get_current_user)]
)


@lru_cache
def get_expense_repository() -> ExpenseRepository:
    return PostgresExpenseRepository()


Repo = Annotated[ExpenseRepository, Depends(get_expense_repository)]


def _query(
    search: str | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
    category: str | None = None,
    status: ExpenseStatus | None = None,
    amount_min: Annotated[Decimal | None, Query(ge=0)] = None,
    amount_max: Annotated[Decimal | None, Query(ge=0)] = None,
) -> ExpenseQuery:
    if amount_min is not None and amount_max is not None and amount_min > amount_max:
        raise HTTPException(422, detail="The minimum amount is above the maximum amount.")
    if date_from is not None and date_to is not None and date_from > date_to:
        raise HTTPException(422, detail="The start date is after the end date.")
    return ExpenseQuery(
        search=search.strip() or None if search else None,
        date_from=date_from,
        date_to=date_to,
        category=category or None,
        status=status,
        amount_min=amount_min,
        amount_max=amount_max,
    )


class Scope:
    """What the caller may see: the organization, and every owner (admin) or only their own."""

    def __init__(self, org: OrganizationOut, owner_sub: str | None) -> None:
        self.org = org
        self.owner_sub = owner_sub


def _scope(
    org_id: str,
    user: Annotated[CurrentUser, Depends(get_current_user)],
    orgs: Annotated[OrganizationRepository, Depends(get_repository)],
) -> Scope:
    org = orgs.get_for(org_id, user.sub)
    if org is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Organization not found")
    return Scope(org, None if org.role == "admin" else user.sub)


Visible = Annotated[Scope, Depends(_scope)]
Filters = Annotated[ExpenseQuery, Depends(_query)]


@router.get("")
def list_expenses(scope: Visible, query: Filters, repo: Repo) -> ExpenseList:
    org_id = scope.org.id
    return ExpenseList(
        items=repo.find(org_id, query, scope.owner_sub),
        categories=repo.categories(org_id, scope.owner_sub),
    )


@router.get("/export")
def export_expenses(scope: Visible, query: Filters, repo: Repo) -> StreamingResponse:
    rows = repo.iter_rows(scope.org.id, query, scope.owner_sub)
    return StreamingResponse(
        csv_chunks(rows, scope.org.currency),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="expenses.csv"'},
    )
