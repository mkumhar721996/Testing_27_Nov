from datetime import datetime

from app.invitations import Invitation, is_expired


class InMemoryInvitationStore:
    def __init__(self) -> None:
        self.orgs: dict[str, str] = {}
        self.memberships: dict[tuple[str, str], str] = {}
        self.users: dict[str, str] = {}
        self.invitations: dict[str, Invitation] = {}

    def add_org(self, org_id: str, name: str) -> None:
        self.orgs[org_id] = name

    def add_member(self, org_id: str, sub: str, role: str, email: str | None = None) -> None:
        self.memberships[(org_id, sub)] = role
        if email:
            self.users[sub] = email

    def upsert_user(self, sub: str, email: str) -> None:
        self.users[sub] = email

    def user_email(self, sub: str) -> str | None:
        return self.users.get(sub)

    def org_name(self, org_id: str) -> str | None:
        return self.orgs.get(org_id)

    def member_role(self, org_id: str, sub: str) -> str | None:
        return self.memberships.get((org_id, sub))

    def is_member_email(self, org_id: str, email: str) -> bool:
        return any(self.users.get(sub) == email for (org, sub) in self.memberships if org == org_id)

    def pending_for(self, org_id: str, email: str, now: datetime) -> Invitation | None:
        for inv in self.invitations.values():
            if (
                inv.org_id == org_id
                and inv.email == email
                and inv.accepted_at is None
                and not is_expired(inv.created_at, now)
            ):
                return inv
        return None

    def add(self, invitation: Invitation) -> None:
        self.invitations[invitation.id] = invitation

    def get(self, invitation_id: str) -> Invitation | None:
        return self.invitations.get(invitation_id)

    def accept(self, invitation_id: str, sub: str, now: datetime) -> None:
        inv = self.invitations[invitation_id]
        self.memberships.setdefault((inv.org_id, sub), inv.role)
        if inv.accepted_at is None:
            inv.accepted_at = now

    def count_invitations(self, org_id: str) -> int:
        return sum(1 for i in self.invitations.values() if i.org_id == org_id)
