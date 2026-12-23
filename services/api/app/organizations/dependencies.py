from typing import Annotated

from fastapi import Depends, HTTPException, status

from app.auth import CurrentUser, get_current_user
from app.organizations.resolve import resolve_active
from app.organizations.store import OrganizationStore, OrganizationSummary, get_store


def get_active_organization(
    user: Annotated[CurrentUser, Depends(get_current_user)],
    store: Annotated[OrganizationStore, Depends(get_store)],
) -> OrganizationSummary:
    """The organization an endpoint must scope its data to; 409 when the user has none active."""
    active = resolve_active(store.list_for_user(user.sub), store.get_active_id(user.sub))
    if active is None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="No active organization")
    return active
