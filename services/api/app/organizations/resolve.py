from uuid import UUID

from app.organizations.store import OrganizationSummary


def resolve_active(
    organizations: list[OrganizationSummary], stored_id: UUID | None
) -> OrganizationSummary | None:
    """The stored organization if the user is still a member, else their only one, else none."""
    for organization in organizations:
        if organization.id == stored_id:
            return organization
    return organizations[0] if len(organizations) == 1 else None
