from functools import lru_cache
from typing import Annotated

from fastapi import APIRouter, Depends

from app.auth import CurrentUser, get_current_user
from app.categories.models import CategoryOut
from app.categories.repository import CategoryRepository, PostgresCategoryRepository
from app.organizations.repository import OrganizationRepository
from app.routers.organizations import _get_or_404
from app.routers.organizations import get_repository as get_organization_repository

router = APIRouter(prefix="/organizations/{org_id}/categories", dependencies=[Depends(get_current_user)])


@lru_cache
def get_repository() -> CategoryRepository:
    return PostgresCategoryRepository()


@router.get("")
def list_categories(
    org_id: str,
    user: Annotated[CurrentUser, Depends(get_current_user)],
    organizations: Annotated[OrganizationRepository, Depends(get_organization_repository)],
    repo: Annotated[CategoryRepository, Depends(get_repository)],
) -> list[CategoryOut]:
    _get_or_404(organizations, org_id, user)
    return repo.list_for_org(org_id)
