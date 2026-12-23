from datetime import datetime
from uuid import UUID

import psycopg

from app.config import settings
from app.invitations import DuplicateInvitation, Invitation, is_expired

_COLUMNS = "id::text, org_id::text, email, role, invited_by_sub, created_at, accepted_at"


def _is_uuid(value: str) -> bool:
    try:
        UUID(value)
    except ValueError:
        return False
    return True


class PostgresInvitationStore:
    """Invitation persistence on PostgreSQL; `organizations` and `memberships` belong to STORY-082."""

    def __init__(self, database_url: str | None = None) -> None:
        self._url = database_url or settings.database_url

    def _one(self, sql: str, params: tuple):
        with psycopg.connect(self._url) as conn:
            return conn.execute(sql, params).fetchone()

    def upsert_user(self, sub: str, email: str) -> None:
        with psycopg.connect(self._url) as conn:
            conn.execute(
                "insert into users (sub, email) values (%s, %s)"
                " on conflict (sub) do update set email = excluded.email",
                (sub, email),
            )

    def user_email(self, sub: str) -> str | None:
        row = self._one("select email from users where sub = %s", (sub,))
        return row[0] if row else None

    def org_name(self, org_id: str) -> str | None:
        if not _is_uuid(org_id):
            return None
        row =self._one("select name from organizations where id = %s::uuid", (org_id,))
        return row[0] if row else None

    def member_role(self, org_id: str, sub: str) -> str | None:
        if not _is_uuid(org_id):
            return None
        row =self._one(
            "select role from memberships where org_id = %s::uuid and user_sub = %s",
            (org_id, sub),
        )
        return row[0] if row else None

    def is_member_email(self, org_id: str, email: str) -> bool:
        if not _is_uuid(org_id):
            return False
        row =self._one(
            "select 1 from memberships m join users u on u.sub = m.user_sub"
            " where m.org_id = %s::uuid and u.email = %s",
            (org_id, email),
        )
        return row is not None

    def pending_for(self, org_id: str, email: str, now: datetime) -> Invitation | None:
        if not _is_uuid(org_id):
            return None
        with psycopg.connect(self._url) as conn:
            rows = conn.execute(
                f"select {_COLUMNS} from invitations"
                " where org_id = %s::uuid and email = %s and accepted_at is null",
                (org_id, email),
            ).fetchall()
        for row in rows:
            invitation = Invitation(*row)
            if not is_expired(invitation.created_at, now):
                return invitation
        return None

    def add(self, invitation: Invitation) -> None:
        with psycopg.connect(self._url) as conn:
            conn.execute(
                "select pg_advisory_xact_lock(hashtext(%s))",
                (f"{invitation.org_id}:{invitation.email}",),
            )
            rows = conn.execute(
                "select created_at from invitations"
                " where org_id = %s::uuid and email = %s and accepted_at is null",
                (invitation.org_id, invitation.email),
            ).fetchall()
            if any(not is_expired(created, invitation.created_at) for (created,) in rows):
                raise DuplicateInvitation
            conn.execute(
                "insert into invitations"
                " (id, org_id, email, role, invited_by_sub, created_at)"
                " values (%s::uuid, %s::uuid, %s, %s, %s, %s)",
                (
                    invitation.id,
                    invitation.org_id,
                    invitation.email,
                    invitation.role,
                    invitation.invited_by_sub,
                    invitation.created_at,
                ),
            )

    def get(self, invitation_id: str) -> Invitation | None:
        if not _is_uuid(invitation_id):
            return None
        row =self._one(f"select {_COLUMNS} from invitations where id = %s::uuid", (invitation_id,))
        return Invitation(*row) if row else None

    def accept(self, invitation_id: str, sub: str, now: datetime) -> None:
        with psycopg.connect(self._url) as conn:
            row = conn.execute(
                "update invitations set accepted_at = coalesce(accepted_at, %s)"
                " where id = %s::uuid returning org_id, role",
                (now, invitation_id),
            ).fetchone()
            if row is None:
                return
            conn.execute(
                "insert into memberships (org_id, user_sub, role) values (%s, %s, %s)"
                " on conflict do nothing",
                (row[0], sub, row[1]),
            )
