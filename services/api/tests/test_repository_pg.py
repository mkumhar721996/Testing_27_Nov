import os
import pathlib
import uuid

import psycopg
import pytest

from app.config import settings
from app.repository import PgRepository

pytestmark = pytest.mark.skipif(not os.environ.get("TEST_DATABASE_URL"), reason="needs Postgres")

SCHEMA = pathlib.Path(__file__).parent.parent / "db" / "schema.sql"


@pytest.fixture
def repo(monkeypatch):
    url = os.environ["TEST_DATABASE_URL"]
    monkeypatch.setattr(settings, "database_url", url)
    with psycopg.connect(url, autocommit=True) as conn:
        conn.execute(SCHEMA.read_text())
        conn.execute("truncate payments, policies, customers cascade")
        ids = {k: str(uuid.uuid4()) for k in ("c1", "c2", "p1", "p2", "p3", "p4")}
        conn.execute(
            "insert into customers (id, user_sub, name) values (%s,'u1','One'), (%s,'u2','Two')",
            (ids["c1"], ids["c2"]),
        )
        conn.execute(
            "insert into policies (id, customer_id, agent_sub, number, status) values "
            "(%s,%s,'a1','N1','active'), (%s,%s,'a2','N2','active'),"
            "(%s,%s,'a2','N3','active'), (%s,%s,null,'N4','active')",
            (
                ids["p1"],
                ids["c1"],
                ids["p2"],
                ids["c2"],
                ids["p3"],
                ids["c2"],
                ids["p4"],
                ids["c1"],
            ),
        )
        for key in ("p1", "p2", "p3", "p4"):
            conn.execute(
                "insert into payments (id, policy_id, amount_cents, paid_on, status) "
                "values (%s,%s,100,'2025-01-01','ok')",
                (str(uuid.uuid4()), ids[key]),
            )
        repo = PgRepository()
        repo.ids = ids
        repo.conn = conn
        yield repo


def test_pg_repository_against_real_postgres(repo):
    ids = repo.ids
    assert {p.id for p in repo.list_policies("end_user", "u1")} == {ids["p1"], ids["p4"]}
    assert repo.has_policy("u1") and not repo.has_policy("nobody")
    assert repo.get_policy(ids["p2"], "end_user", "u1") is None
    assert [p.id for p in repo.list_policies("agent", "a1")] == [ids["p1"]]
    assert {p.id for p in repo.list_policies("admin", "ad")} == {
        ids[k] for k in ("p1", "p2", "p3", "p4")
    }
    assert len(repo.list_payments("admin", "ad")) == 4
    assert len(repo.list_customers()) == 2

    repo.conn.execute("update policies set agent_sub = 'a2' where id = %s", (ids["p1"],))
    assert repo.get_policy(ids["p1"], "agent", "a1") is None
    assert ids["p1"] not in [p.id for p in repo.list_policies("agent", "a1")]
    assert ids["p1"] in [p.id for p in repo.list_policies("agent", "a2")]
    assert ids["p1"] not in [p.policy_id for p in repo.list_payments("agent", "a1")]
