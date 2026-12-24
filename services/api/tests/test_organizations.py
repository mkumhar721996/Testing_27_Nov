import pytest
from fastapi import Header
from fastapi.testclient import TestClient

from app.auth import CurrentUser, get_current_user
from app.main import app
from app.organizations.repository import InMemoryOrganizationRepository
from app.routers.organizations import get_repository


def auth(sub: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {sub}"}


@pytest.fixture
def repo():
    return InMemoryOrganizationRepository()


@pytest.fixture
def client(repo):
    def fake_user(authorization: str = Header(default="")) -> CurrentUser:
        return CurrentUser(sub=authorization.removeprefix("Bearer "), role="org_admin")

    app.dependency_overrides[get_current_user] = fake_user
    app.dependency_overrides[get_repository] = lambda: repo
    yield TestClient(app)
    app.dependency_overrides.clear()


def create(client, sub, name="Northwind Studio", currency="GBP"):
    return client.post("/organizations", json={"name": name, "currency": currency}, headers=auth(sub))


def test_created_organization_appears_in_my_list(client):
    r = create(client, "u1")
    assert r.status_code == 201
    assert r.json()["role"] == "admin"
    assert r.json()["member_count"] == 1
    listed = client.get("/organizations", headers=auth("u1")).json()
    assert [o["name"] for o in listed] == ["Northwind Studio"]


def test_creator_is_first_admin(client, repo):
    org_id = create(client, "u1").json()["id"]
    got = client.get(f"/organizations/{org_id}", headers=auth("u1")).json()
    assert got["role"] == "admin" and got["member_count"] == 1
    assert repo.members[org_id] == {"u1": "admin"}


def test_list_returns_every_organization_I_belong_to(client):
    create(client, "u1", name="A")
    create(client, "u1", name="B")
    assert len(client.get("/organizations", headers=auth("u1")).json()) == 2


def test_list_excludes_organizations_I_do_not_belong_to(client):
    create(client, "u1", name="A")
    c_id = create(client, "u2", name="C").json()["id"]
    listed = client.get("/organizations", headers=auth("u1")).json()
    assert [o["name"] for o in listed] == ["A"]
    assert client.get(f"/organizations/{c_id}", headers=auth("u1")).status_code == 404


def test_plain_member_cannot_change_organization(client, repo):
    org_id = create(client, "u1").json()["id"]
    repo.add_member(org_id, "u2", "member")
    r = client.patch(f"/organizations/{org_id}", json={"currency": "EUR"}, headers=auth("u2"))
    assert r.status_code == 403
    listed = client.get("/organizations", headers=auth("u2")).json()
    assert [o["role"] for o in listed] == ["member"]


def test_non_member_cannot_see_currency_change_target(client):
    org_id = create(client, "u1").json()["id"]
    r = client.patch(f"/organizations/{org_id}", json={"currency": "EUR"}, headers=auth("u2"))
    assert r.status_code == 404


def test_currency_change_is_refused_and_currency_stays(client):
    org_id = create(client, "u1").json()["id"]
    r = client.patch(f"/organizations/{org_id}", json={"currency": "EUR"}, headers=auth("u1"))
    assert r.status_code == 409
    assert r.json() == {"detail": "The currency is fixed when the organization is created."}
    assert client.get(f"/organizations/{org_id}", headers=auth("u1")).json()["currency"] == "GBP"


def test_blank_name_is_422(client):
    r = create(client, "u1", name="   ", currency="USD")
    assert r.status_code == 422
    assert r.json()["detail"][0]["loc"][-1] == "name"


def test_missing_currency_is_422(client):
    r = client.post("/organizations", json={"name": "X"}, headers=auth("u1"))
    assert r.status_code == 422
    assert r.json()["detail"][0]["loc"][-1] == "currency"


def test_unsupported_currency_is_422_and_nothing_is_created(client):
    r = create(client, "u1", name="X", currency="XYZ")
    assert r.status_code == 422
    assert r.json()["detail"][0]["loc"] == ["body", "currency"]
    assert client.get("/organizations", headers=auth("u1")).json() == []


def test_organizations_require_a_signed_in_user():
    c = TestClient(app)
    org = "00000000-0000-0000-0000-000000000000"
    assert c.post("/organizations", json={"name": "X", "currency": "USD"}).status_code == 401
    assert c.get("/organizations").status_code == 401
    assert c.get(f"/organizations/{org}").status_code == 401
    assert c.patch(f"/organizations/{org}", json={"currency": "USD"}).status_code == 401
