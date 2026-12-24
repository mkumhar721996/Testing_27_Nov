from functools import lru_cache
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status

from app.auth import CurrentUser, get_current_user
from app.organizations.models import CurrencyChangeAttempt, OrganizationCreate, OrganizationOut
from app.organizations.repository import OrganizationRepository, PostgresOrganizationRepository

router = APIRouter(prefix="/organizations", dependencies=[Depends(get_current_user)])


@lru_cache
def get_repository() -> OrganizationRepository:
    return PostgresOrganizationRepository()


User = Annotated[CurrentUser, Depends(get_current_user)]
Repo = Annotated[OrganizationRepository, Depends(get_repository)]


def _get_or_404(repo: OrganizationRepository, org_id: str, user: CurrentUser) -> OrganizationOut:
    org = repo.get_for(org_id, user.sub)
    if org is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Organization not found")
    return org


@router.post("", status_code=status.HTTP_201_CREATED)
def create_organization(body: OrganizationCreate, user: User, repo: Repo) -> OrganizationOut:
    return repo.create(body.name, body.currency, user.sub)


@router.get("")
def list_organizations(user: User, repo: Repo) -> list[OrganizationOut]:
    return repo.list_for(user.sub)


@router.get("/{org_id}")
def get_organization(org_id: str, user: User, repo: Repo) -> OrganizationOut:
    return _get_or_404(repo, org_id, user)


@router.patch("/{org_id}")
def change_currency(
    org_id: str, body: CurrencyChangeAttempt, user: User, repo: Repo
) -> OrganizationOut:
    org = _get_or_404(repo, org_id, user)
    if org.role != "admin":
        raise HTTPException(status.HTTP_403_FORBIDDEN, detail="Only admins manage this organization.")
    raise HTTPException(
        status.HTTP_409_CONFLICT, detail="The currency is fixed when the organization is created."
    )
