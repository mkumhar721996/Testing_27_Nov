from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel

from app.auth import CurrentUser, get_current_user
from app.organizations.resolve import resolve_active
from app.organizations.store import OrganizationStore, OrganizationSummary, get_store

router = APIRouter()

User = Annotated[CurrentUser, Depends(get_current_user)]
Store = Annotated[OrganizationStore, Depends(get_store)]


class OrganizationItem(BaseModel):
    id: UUID
    name: str
    role: str
    member_count: int
    active: bool


class ActiveOrganization(BaseModel):
    id: UUID
    name: str


class ActiveOrganizationResponse(BaseModel):
    organization: ActiveOrganization | None


class SwitchRequest(BaseModel):
    organization_id: UUID


def _brief(organization: OrganizationSummary | None) -> ActiveOrganizationResponse:
    if organization is None:
        return ActiveOrganizationResponse(organization=None)
    return ActiveOrganizationResponse(
        organization=ActiveOrganization(id=organization.id, name=organization.name)
    )


@router.get("/organizations")
def list_organizations(user: User, store: Store) -> list[OrganizationItem]:
    organizations = store.list_for_user(user.sub)
    active = resolve_active(organizations, store.get_active_id(user.sub))
    return [
        OrganizationItem(**o.model_dump(), active=active is not None and o.id == active.id)
        for o in organizations
    ]


@router.get("/me/active-organization")
def get_active(user: User, store: Store) -> ActiveOrganizationResponse:
    return _brief(resolve_active(store.list_for_user(user.sub), store.get_active_id(user.sub)))


@router.put("/me/active-organization")
def switch_active(body: SwitchRequest, user: User, store: Store) -> ActiveOrganizationResponse:
    if not store.set_active(user.sub, body.organization_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Organization not found")
    organization = next(o for o in store.list_for_user(user.sub) if o.id == body.organization_id)
    return _brief(organization)
