import inspect

from app import repository


def test_pg_repository_scopes_in_sql():
    src = inspect.getsource(repository)
    assert "customers.user_sub = %s" in src
    assert "policies.agent_sub = %s" in src
    assert "cache" not in src.lower()
    assert repository._scope("agent", "a1") == ("policies.agent_sub = %s", ("a1",))
    assert repository._scope("end_user", "u1") == ("customers.user_sub = %s", ("u1",))
    assert repository._scope("admin", "ad") == ("true", ())
