from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Protocol

INVITATION_TTL = timedelta(days=7)
ROLES = ("admin", "member")


@dataclass
class Invitation:
    id: str
    org_id: str
    email: str
    role: str
    invited_by_sub: str
    created_at: datetime
    accepted_at: datetime | None = None


class DuplicateInvitation(Exception):
    """A concurrent request already created a pending invitation for the same address."""


def is_expired(created_at: datetime, now: datetime) -> bool:
    return now >= created_at + INVITATION_TTL


class InvitationStore(Protocol):
    def upsert_user(self, sub: str, email: str) -> None: ...

    def user_email(self, sub: str) -> str | None: ...

    def org_name(self, org_id: str) -> str | None: ...

    def member_role(self, org_id: str, sub: str) -> str | None: ...

    def is_member_email(self, org_id: str, email: str) -> bool: ...

    def pending_for(self, org_id: str, email: str, now: datetime) -> Invitation | None: ...

    def add(self, invitation: Invitation) -> None: ...

    def get(self, invitation_id: str) -> Invitation | None: ...

    def accept(self, invitation_id: str, sub: str, now: datetime) -> None: ...


def get_store() -> InvitationStore:
    from app.db import PostgresInvitationStore

    return PostgresInvitationStore()


def get_now() -> datetime:
    return datetime.now(UTC)
