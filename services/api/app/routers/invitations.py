from datetime import datetime
from typing import Annotated, Literal
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import JSONResponse
from pydantic import BaseModel, StringConstraints

from app.auth import AuthenticatedUser, get_authenticated_user
from app.invitations import (
    INVITATION_TTL,
    DuplicateInvitation,
    Invitation,
    InvitationStore,
    get_now,
    get_store,
    is_expired,
)

router = APIRouter()

Store = Annotated[InvitationStore, Depends(get_store)]
Now = Annotated[datetime, Depends(get_now)]
User = Annotated[AuthenticatedUser, Depends(get_authenticated_user)]


Email = Annotated[
    str,
    StringConstraints(strip_whitespace=True, max_length=254, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$"),
]


class InvitationRequest(BaseModel):
    email: Email
    role: Literal["admin", "member"]


def _days_ago(created_at: datetime, now: datetime) -> int:
    return (now - created_at).days


def _already_invited(sent_days_ago: int) -> JSONResponse:
    return JSONResponse(
        status_code=409, content={"detail": "already_invited", "sent_days_ago": sent_days_ago}
    )


def _own_invitation(store: InvitationStore, invitation_id: str, user: AuthenticatedUser):
    try:
        invitation = store.get(invitation_id)
    except ValueError:
        invitation = None
    if invitation is None or invitation.email != user.email:
        raise HTTPException(status_code=404, detail="not_found")
    return invitation


@router.post("/organizations/{org_id}/invitations", status_code=201, response_model=None)
def create_invitation(
    org_id: str, body: InvitationRequest, user: User, store: Store, now: Now
) -> dict | JSONResponse:
    store.upsert_user(user.sub, user.email)
    if store.member_role(org_id, user.sub) != "admin":
        raise HTTPException(status_code=403, detail="admin_required")
    email = body.email.lower()
    if store.is_member_email(org_id, email):
        raise HTTPException(status_code=409, detail="already_member")
    pending = store.pending_for(org_id, email, now)
    if pending is not None:
        return _already_invited(_days_ago(pending.created_at, now))
    invitation = Invitation(
        id=str(uuid4()),
        org_id=org_id,
        email=email,
        role=body.role,
        invited_by_sub=user.sub,
        created_at=now,
    )
    try:
        store.add(invitation)
    except DuplicateInvitation:
        return _already_invited(0)
    return {
        "id": invitation.id,
        "org_id": org_id,
        "email": email,
        "role": invitation.role,
        "expires_at": (now + INVITATION_TTL).isoformat(),
    }


@router.get("/invitations/{invitation_id}")
def open_invitation(invitation_id: str, user: User, store: Store, now: Now) -> dict:
    store.upsert_user(user.sub, user.email)
    invitation = _own_invitation(store, invitation_id, user)
    if invitation.accepted_at is not None:
        state = "accepted"
    elif is_expired(invitation.created_at, now):
        state = "expired"
    else:
        state = "pending"
    return {
        "id": invitation.id,
        "org_id": invitation.org_id,
        "organization_name": store.org_name(invitation.org_id),
        "role": invitation.role,
        "invited_by_name": store.user_email(invitation.invited_by_sub),
        "email": invitation.email,
        "created_at": invitation.created_at.isoformat(),
        "expires_at": (invitation.created_at + INVITATION_TTL).isoformat(),
        "days_ago": _days_ago(invitation.created_at, now),
        "status": state,
    }


@router.post("/invitations/{invitation_id}/accept")
def accept_invitation(invitation_id: str, user: User, store: Store, now: Now) -> dict:
    store.upsert_user(user.sub, user.email)
    invitation = _own_invitation(store, invitation_id, user)
    if invitation.accepted_at is None:
        if is_expired(invitation.created_at, now):
            raise HTTPException(status_code=410, detail="expired")
        store.accept(invitation.id, user.sub, now)
    return {"org_id": invitation.org_id, "role": invitation.role}
