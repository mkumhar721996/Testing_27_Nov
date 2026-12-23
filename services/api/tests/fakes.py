from uuid import UUID

from app.organizations.store import OrganizationSummary


class InMemoryOrganizationStore:
    """Same contract as PostgresOrganizationStore, without a database."""

    def __init__(self) -> None:
        self.organizations: dict[UUID, tuple[str, int]] = {}
        self.memberships: dict[str, dict[UUID, str]] = {}
        self.active: dict[str, UUID] = {}

    def add_organization(self, organization_id: UUID, name: str, members: dict[str, str]) -> None:
        self.organizations[organization_id] = (name, len(members))
        for sub, role in members.items():
            self.memberships.setdefault(sub, {})[organization_id] = role

    def list_for_user(self, sub: str) -> list[OrganizationSummary]:
        rows = [
            OrganizationSummary(
                id=oid,
                name=self.organizations[oid][0],
                role=role,
                member_count=self.organizations[oid][1],
            )
            for oid, role in self.memberships.get(sub, {}).items()
        ]
        return sorted(rows, key=lambda o: o.name)

    def get_active_id(self, sub: str) -> UUID | None:
        return self.active.get(sub)

    def set_active(self, sub: str, organization_id: UUID) -> bool:
        if organization_id not in self.memberships.get(sub, {}):
            return False
        self.active[sub] = organization_id
        return True
