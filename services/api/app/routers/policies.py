from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status

from app.auth import CurrentUser, require_policy_role
from app.models import Policy
from app.repository import Repository, get_repository

router = APIRouter()

NO_POLICY = "No policy found for this account"


def policy_viewer(
    user: Annotated[CurrentUser, Depends(require_policy_role)],
    repo: Annotated[Repository, Depends(get_repository)],
) -> CurrentUser:
    """The signed-in viewer; an end user who owns no policy is blocked, agents and admins never."""
    if user.role == "end_user" and not repo.has_policy(user.sub):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=NO_POLICY)
    return user


@router.get("/policies")
def list_policies(
    user: Annotated[CurrentUser, Depends(policy_viewer)],
    repo: Annotated[Repository, Depends(get_repository)],
) -> list[Policy]:
    return repo.list_policies(user.role, user.sub)


@router.get("/policies/{policy_id}")
def get_policy(
    policy_id: str,
    user: Annotated[CurrentUser, Depends(policy_viewer)],
    repo: Annotated[Repository, Depends(get_repository)],
) -> Policy:
    policy = repo.get_policy(policy_id, user.role, user.sub)
    if policy is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not found")
    return policy
