import os
from pathlib import Path
from uuid import uuid4

import psycopg
import pytest

from app.migrate import migrate
from app.organizations.store import PostgresOrganizationStore

URL = os.environ.get("TEST_DATABASE_URL")
pytestmark = pytest.mark.skipif(not URL, reason="TEST_DATABASE_URL is not set")


@pytest.fixture
def seeded():
    migrate(URL)
    a, b = uuid4(), uuid4()
    sub = f"auth0|{uuid4()}"
    with psycopg.connect(URL, autocommit=True) as conn:
        for oid, name in ((a, "A"), (b, "B")):
            conn.execute(
                "INSERT INTO organizations (id, name, currency) VALUES (%s, %s, 'EUR')", (oid, name)
            )
            conn.execute(
                "INSERT INTO memberships (organization_id, user_sub, role) VALUES (%s, %s, 'member')",
                (oid, sub),
            )
    return PostgresOrganizationStore(URL), sub, a, b


def test_list_switch_and_membership_check(seeded):
    store, sub, a, b = seeded
    assert {o.id for o in store.list_for_user(sub)} == {a, b}
    assert store.get_active_id(sub) is None
    assert store.set_active(sub, a) is True
    assert store.set_active(sub, b) is True
    assert store.get_active_id(sub) == b
    assert store.set_active(sub, uuid4()) is False
    assert store.get_active_id(sub) == b


def test_migrate_is_idempotent_and_keeps_rows(seeded):
    store, sub, a, b = seeded
    migrate(URL)
    assert {o.id for o in store.list_for_user(sub)} == {a, b}
    assert Path("db/schema.sql").exists()
