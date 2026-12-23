import os
from datetime import UTC, datetime, timedelta
from pathlib import Path
from uuid import uuid4

import pytest

from app.invitations import DuplicateInvitation, Invitation
from tests.fakes import InMemoryInvitationStore

NOW = datetime(2026, 1, 1, tzinfo=UTC)
MIGRATION = Path(__file__).parent.parent / "migrations" / "0002_invitations.sql"
TEST_DATABASE_URL = os.environ.get("DATABASE_URL_TEST")


class PostgresHarness:
    """Creates the STORY-082 tables the migration needs, then the real store on top."""

    def __init__(self, url: str) -> None:
        import psycopg

        from app.db import PostgresInvitationStore

        self.conn = psycopg.connect(url, autocommit=True)
        self.conn.execute("drop schema public cascade; create schema public")
        self.conn.execute(
            "create table organizations (id uuid primary key, name text not null);"
            "create table memberships (org_id uuid references organizations (id),"
            " user_sub text, role text, primary key (org_id, user_sub))"
        )
        self.conn.execute(MIGRATION.read_text())
        self.store = PostgresInvitationStore(url)

    def add_org(self, org_id: str, name: str) -> None:
        self.conn.execute("insert into organizations values (%s, %s)", (org_id, name))

    def add_member(self, org_id: str, sub: str, role: str, email: str | None = None) -> None:
        self.conn.execute("insert into memberships values (%s, %s, %s)", (org_id, sub, role))
        if email:
            self.store.upsert_user(sub, email)


class MemoryHarness:
    def __init__(self) -> None:
        self.store = InMemoryInvitationStore()
        self.add_org = self.store.add_org
        self.add_member = self.store.add_member


@pytest.fixture(
    params=[
        "memory",
        pytest.param(
            "postgres",
            marks=pytest.mark.skipif(not TEST_DATABASE_URL, reason="DATABASE_URL_TEST is not set"),
        ),
    ]
)
def harness(request):
    if request.param == "memory":
        return MemoryHarness()
    return PostgresHarness(TEST_DATABASE_URL)


ORG = str(uuid4())


def invitation(email="sam@example.com", created_at=NOW) -> Invitation:
    return Invitation(str(uuid4()), ORG, email, "member", "auth0|admin", created_at)


def test_member_role_and_email_lookup(harness):
    harness.add_org(ORG, "Acme Ltd")
    harness.add_member(ORG, "auth0|m", "member", "m@example.com")
    s = harness.store
    assert s.member_role(ORG, "auth0|m") == "member"
    assert s.member_role(ORG, "auth0|x") is None
    assert s.is_member_email(ORG, "m@example.com") is True
    assert s.is_member_email(ORG, "other@example.com") is False
    assert s.org_name(ORG) == "Acme Ltd"


def test_non_uuid_ids_find_nothing_instead_of_failing(harness):
    s = harness.store
    assert s.org_name("not-a-uuid") is None
    assert s.member_role("not-a-uuid", "auth0|m") is None
    assert s.is_member_email("not-a-uuid", "m@example.com") is False
    assert s.pending_for("not-a-uuid", "m@example.com", NOW) is None
    assert s.get("not-a-uuid") is None


def test_pending_ignores_expired_and_accepted(harness):
    harness.add_org(ORG, "Acme Ltd")
    s = harness.store
    inv = invitation()
    s.add(inv)
    assert s.pending_for(ORG, "sam@example.com", NOW + timedelta(days=6)).id == inv.id
    assert s.pending_for(ORG, "sam@example.com", NOW + timedelta(days=7)) is None
    s.accept(inv.id, "auth0|sam", NOW)
    assert s.pending_for(ORG, "sam@example.com", NOW) is None
    assert s.member_role(ORG, "auth0|sam") == "member"
    assert s.get(inv.id).accepted_at is not None


def test_accept_twice_keeps_one_membership(harness):
    harness.add_org(ORG, "Acme Ltd")
    s = harness.store
    inv = invitation()
    s.add(inv)
    s.accept(inv.id, "auth0|sam", NOW)
    s.accept(inv.id, "auth0|sam", NOW + timedelta(days=1))
    assert s.member_role(ORG, "auth0|sam") == "member"


def test_member_without_users_row_is_found_after_upsert(harness):
    harness.add_org(ORG, "Acme Ltd")
    harness.add_member(ORG, "auth0|old", "member")
    s = harness.store
    assert s.is_member_email(ORG, "old@example.com") is False
    s.upsert_user("auth0|old", "old@example.com")
    assert s.is_member_email(ORG, "old@example.com") is True


@pytest.mark.skipif(not TEST_DATABASE_URL, reason="DATABASE_URL_TEST is not set")
def test_postgres_add_refuses_a_second_pending_invitation():
    h = PostgresHarness(TEST_DATABASE_URL)
    h.add_org(ORG, "Acme Ltd")
    h.store.add(invitation())
    with pytest.raises(DuplicateInvitation):
        h.store.add(invitation())
    h.store.add(invitation(created_at=NOW + timedelta(days=7)))
