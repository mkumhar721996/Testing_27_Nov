import pytest

from app.main import app
from app.routers import market

from .test_market_data import AllCovered, FakeProvider


@pytest.fixture
def configured():
    app.dependency_overrides[market.get_provider] = lambda: FakeProvider(open=False)
    app.dependency_overrides[market.get_covered_securities] = lambda: AllCovered()
    yield
    app.dependency_overrides.clear()


def auth(make_token):
    return {"Authorization": f"Bearer {make_token()}"}


def test_market_overview_requires_sign_in(client, make_token, configured):
    assert client.get("/market/overview").status_code == 401
    r = client.get("/market/overview", headers=auth(make_token))
    assert r.status_code == 200 and len(r.json()["indices"]) == 3
    assert isinstance(r.json()["indices"][0]["value"], float)


def test_token_without_a_role_is_403(client, make_token, configured):
    token = make_token(role=None)
    r = client.get("/market/overview", headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 403


def test_overview_ignores_any_index_selection(client, make_token, configured):
    plain = client.get("/market/overview", headers=auth(make_token))
    selected = client.get("/market/overview?index=dow", headers=auth(make_token))
    assert selected.json() == plain.json()
    operation = client.get("/openapi.json").json()["paths"]["/market/overview"]["get"]
    assert not operation.get("parameters")


def test_unconfigured_provider_returns_503(client, make_token):
    app.dependency_overrides[market.get_covered_securities] = lambda: AllCovered()
    try:
        r = client.get("/market/overview", headers=auth(make_token))
    finally:
        app.dependency_overrides.clear()
    assert r.status_code == 503
    assert r.json() == {"detail": "Market data unavailable"}
