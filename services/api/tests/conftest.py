import pytest
from fastapi import Header
from fastapi.testclient import TestClient

from app.auth import CurrentUser, get_current_user
from app.categories.repository import InMemoryCategoryRepository
from app.expenses.repository import InMemoryExpenseRepository
from app.main import app
from app.organizations.repository import InMemoryOrganizationRepository
from app.routers import categories, expenses, organizations


def auth(sub: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {sub}"}


class Ctx:
    """An organization with admin `admin` and members `m1`, `m2`, plus one category."""

    def __init__(self, client, orgs, categories_repo, expenses_repo):
        self.client = client
        self.orgs = orgs
        self.categories = categories_repo
        self.expenses = expenses_repo
        self.org_id = orgs.create("Northwind Studio", "EUR", "admin").id
        orgs.add_member(self.org_id, "m1", "member")
        orgs.add_member(self.org_id, "m2", "member")
        self.category = categories_repo.add(self.org_id, "Meals")
        self.url = f"/organizations/{self.org_id}/expenses"

    def payload(self, **over):
        data = {
            "amount": "23.50",
            "date": "2026-12-14",
            "merchant": "Café Berlin",
            "category_id": self.category.id,
            "notes": "Lunch with Acme client",
        }
        data.update(over)
        return data

    def create(self, sub="m1", **over) -> dict:
        r = self.client.post(self.url, json=self.payload(**over), headers=auth(sub))
        assert r.status_code == 201, r.text
        return r.json()

    def get(self, eid, sub="m1"):
        return self.client.get(f"{self.url}/{eid}", headers=auth(sub))

    def upload(self, eid, body, content_type="application/pdf", filename="t.pdf", sub="m1"):
        return self.client.post(
            f"{self.url}/{eid}/receipt?filename={filename}",
            content=body,
            headers={**auth(sub), "Content-Type": content_type},
        )


@pytest.fixture
def ctx():
    def fake_user(authorization: str = Header(default="")) -> CurrentUser:
        return CurrentUser(sub=authorization.removeprefix("Bearer "), role="org_staff")

    orgs = InMemoryOrganizationRepository()
    cats = InMemoryCategoryRepository()
    exps = InMemoryExpenseRepository(cats)
    app.dependency_overrides[get_current_user] = fake_user
    app.dependency_overrides[organizations.get_repository] = lambda: orgs
    app.dependency_overrides[categories.get_repository] = lambda: cats
    app.dependency_overrides[expenses.get_repository] = lambda: exps
    yield Ctx(TestClient(app), orgs, cats, exps)
    app.dependency_overrides.clear()
