from collections.abc import Iterator
from typing import Protocol
from uuid import UUID

import psycopg
from pydantic import BaseModel

from app.config import settings


class OrganizationSummary(BaseModel):
    id: UUID
    name: str
    role: str
    member_count: int


class OrganizationStore(Protocol):
    def list_for_user(self, sub: str) -> list[OrganizationSummary]: ...

    def get_active_id(self, sub: str) -> UUID | None: ...

    def set_active(self, sub: str, organization_id: UUID) -> bool:
        """Make the organization active; False when the user is not a member of it."""
        ...


class PostgresOrganizationStore:
    def __init__(self, database_url: str) -> None:
        self._url = database_url

    def list_for_user(self, sub: str) -> list[OrganizationSummary]:
        with psycopg.connect(self._url) as conn:
            rows = conn.execute(
                """
                SELECT o.id, o.name, m.role,
                       (SELECT count(*) FROM memberships c WHERE c.organization_id = o.id)
                FROM memberships m
                JOIN organizations o ON o.id = m.organization_id
                WHERE m.user_sub = %s
                ORDER BY o.name, o.id
                """,
                (sub,),
            ).fetchall()
        return [
            OrganizationSummary(id=r[0], name=r[1], role=r[2], member_count=r[3]) for r in rows
        ]

    def get_active_id(self, sub: str) -> UUID | None:
        with psycopg.connect(self._url) as conn:
            row = conn.execute(
                "SELECT organization_id FROM active_organizations WHERE user_sub = %s", (sub,)
            ).fetchone()
        return row[0] if row else None

    def set_active(self, sub: str, organization_id: UUID) -> bool:
        with psycopg.connect(self._url) as conn:
            row = conn.execute(
                """
                INSERT INTO active_organizations (user_sub, organization_id, updated_at)
                SELECT user_sub, organization_id, now() FROM memberships
                WHERE user_sub = %s AND organization_id = %s
                ON CONFLICT (user_sub)
                DO UPDATE SET organization_id = EXCLUDED.organization_id, updated_at = now()
                RETURNING organization_id
                """,
                (sub, organization_id),
            ).fetchone()
        return row is not None


def get_store() -> Iterator[OrganizationStore]:
    yield PostgresOrganizationStore(settings.database_url)
