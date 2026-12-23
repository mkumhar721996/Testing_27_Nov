from typing import Protocol
from uuid import UUID, uuid4

import psycopg

from app.config import settings
from app.organizations.models import OrganizationOut


class OrganizationRepository(Protocol):
    def create(self, name: str, currency: str, creator_sub: str) -> OrganizationOut: ...

    def list_for(self, user_sub: str) -> list[OrganizationOut]: ...

    def get_for(self, org_id: str, user_sub: str) -> OrganizationOut | None: ...


class InMemoryOrganizationRepository:
    """Used by tests only; production always uses PostgresOrganizationRepository."""

    def __init__(self) -> None:
        self.organizations: dict[str, dict[str, str]] = {}
        self.members: dict[str, dict[str, str]] = {}

    def create(self, name: str, currency: str, creator_sub: str) -> OrganizationOut:
        org_id = str(uuid4())
        self.organizations[org_id] = {"name": name, "currency": currency}
        self.members[org_id] = {creator_sub: "admin"}
        return self._out(org_id, creator_sub)

    def add_member(self, org_id: str, user_sub: str, role: str) -> None:
        self.members[org_id][user_sub] = role

    def list_for(self, user_sub: str) -> list[OrganizationOut]:
        return [self._out(i, user_sub) for i, m in self.members.items() if user_sub in m]

    def get_for(self, org_id: str, user_sub: str) -> OrganizationOut | None:
        if user_sub not in self.members.get(org_id, {}):
            return None
        return self._out(org_id, user_sub)

    def _out(self, org_id: str, user_sub: str) -> OrganizationOut:
        org = self.organizations[org_id]
        members = self.members[org_id]
        return OrganizationOut(
            id=org_id,
            name=org["name"],
            currency=org["currency"],
            role=members[user_sub],  # type: ignore[arg-type]
            member_count=len(members),
        )


_SELECT = """
select o.id::text, o.name, o.currency, m.role,
       (select count(*) from organization_members c where c.organization_id = o.id)
from organizations o
join organization_members m on m.organization_id = o.id and m.user_sub = %s
"""


def _row_to_out(row: tuple) -> OrganizationOut:
    return OrganizationOut(
        id=row[0], name=row[1], currency=row[2], role=row[3], member_count=row[4]
    )


class PostgresOrganizationRepository:
    def _connect(self) -> psycopg.Connection:
        return psycopg.connect(settings.database_url)

    def create(self, name: str, currency: str, creator_sub: str) -> OrganizationOut:
        org_id = uuid4()
        with self._connect() as conn:  # commits on exit: both inserts or neither
            conn.execute(
                "insert into organizations (id, name, currency) values (%s, %s, %s)",
                (org_id, name, currency),
            )
            conn.execute(
                "insert into organization_members (organization_id, user_sub, role)"
                " values (%s, %s, 'admin')",
                (org_id, creator_sub),
            )
        return OrganizationOut(
            id=str(org_id), name=name, currency=currency, role="admin", member_count=1
        )

    def list_for(self, user_sub: str) -> list[OrganizationOut]:
        with self._connect() as conn:
            rows = conn.execute(_SELECT + " order by o.created_at, o.id", (user_sub,)).fetchall()
        return [_row_to_out(r) for r in rows]

    def get_for(self, org_id: str, user_sub: str) -> OrganizationOut | None:
        try:
            UUID(org_id)
        except ValueError:
            return None
        with self._connect() as conn:
            row = conn.execute(_SELECT + " where o.id = %s", (user_sub, org_id)).fetchone()
        return _row_to_out(row) if row else None
