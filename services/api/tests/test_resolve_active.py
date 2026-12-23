from uuid import uuid4

from app.organizations.resolve import resolve_active
from app.organizations.store import OrganizationSummary


def org(name: str) -> OrganizationSummary:
    return OrganizationSummary(id=uuid4(), name=name, role="member", member_count=1)


class TestResolveActive:
    def test_resolve_active(self):
        a, b = org("A"), org("B")
        assert resolve_active([a, b], stored_id=b.id) == b  # last-used
        assert resolve_active([a], stored_id=None) == a  # only organization
        assert resolve_active([a, b], stored_id=None) is None  # organization list
        assert resolve_active([a], stored_id=b.id) == a  # no longer a member of B
        assert resolve_active([a, b], stored_id=uuid4()) is None
        assert resolve_active([], stored_id=None) is None
