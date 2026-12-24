import csv
import io
from datetime import date
from decimal import Decimal

import pytest
from fastapi import Header
from fastapi.testclient import TestClient

from app.auth import CurrentUser, get_current_user
from app.expenses.models import ExpenseQuery
from app.expenses.repository import InMemoryExpenseRepository, _escape_like, _where
from app.main import app
from app.organizations.repository import InMemoryOrganizationRepository
from app.routers.expenses import get_expense_repository
from app.routers.organizations import get_repository


def auth(sub: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {sub}"}


@pytest.fixture
def orgs():
    return InMemoryOrganizationRepository()


@pytest.fixture
def expenses():
    return InMemoryExpenseRepository()


@pytest.fixture
def client(orgs, expenses):
    def fake_user(authorization: str = Header(default="")) -> CurrentUser:
        return CurrentUser(sub=authorization.removeprefix("Bearer "), role="org_admin")

    app.dependency_overrides[get_current_user] = fake_user
    app.dependency_overrides[get_repository] = lambda: orgs
    app.dependency_overrides[get_expense_repository] = lambda: expenses
    yield TestClient(app)
    app.dependency_overrides.clear()


@pytest.fixture
def org_id(orgs):
    org = orgs.create("Northwind", "GBP", "adm")
    orgs.add_member(org.id, "m1", "member")
    orgs.add_member(org.id, "A", "member")
    orgs.add_member(org.id, "B", "member")
    return org.id


def add(expenses, org_id, owner="m1", **fields):
    values = {
        "date": date(2026, 1, 10),
        "merchant": "Cafe",
        "category": "Meals",
        "amount": "10.00",
        "notes": "",
        "status": "draft",
    }
    values.update(fields)
    return expenses.add(org_id, owner, **values)


def url(org_id, export=False):
    return f"/organizations/{org_id}/expenses" + ("/export" if export else "")


def items(client, org_id, sub="m1", **params):
    r = client.get(url(org_id), params=params, headers=auth(sub))
    assert r.status_code == 200, r.text
    return r.json()["items"]


def export_rows(client, org_id, sub="m1", **params):
    r = client.get(url(org_id, True), params=params, headers=auth(sub))
    assert r.status_code == 200, r.text
    return list(csv.DictReader(io.StringIO(r.content.decode("utf-8-sig"))))


def test_search_matches_merchant_and_notes(client, expenses, org_id):
    add(expenses, org_id, merchant="Acme Travel")
    add(expenses, org_id, merchant="Cafe", notes="Acme client lunch")
    merchants = {e["merchant"] for e in items(client, org_id, search="Acme")}
    assert merchants == {"Acme Travel", "Cafe"}


def test_search_excludes_non_matching(client, expenses, org_id):
    add(expenses, org_id, merchant="Acme Travel")
    add(expenses, org_id, merchant="Hotel", notes="Stay")
    merchants = {e["merchant"] for e in items(client, org_id, search="acme")}
    assert "Hotel" not in merchants
    assert merchants == {"Acme Travel"}


def test_in_memory_search_treats_percent_and_underscore_literally(client, expenses, org_id):
    # In-memory fake only; the SQL escaping is covered by the _escape_like/_where tests below.
    add(expenses, org_id, merchant="Hotel")
    add(expenses, org_id, merchant="50% off")
    assert [e["merchant"] for e in items(client, org_id, search="%")] == ["50% off"]
    assert items(client, org_id, search="_") == []


def test_escape_like_escapes_wildcards_and_backslash():
    assert _escape_like("50%_off\\") == "50\\%\\_off\\\\"
    assert _escape_like("plain") == "plain"


def test_where_escapes_search_term_in_ilike_params():
    sql, params = _where("org1", ExpenseQuery(search="50%_"), None)
    assert sql == (
        " where organization_id = %s and (merchant ilike %s or notes ilike %s)"
    )
    assert params == ["org1", "%50\\%\\_%", "%50\\%\\_%"]


def test_where_uses_inclusive_bounds_in_order():
    query = ExpenseQuery(
        date_from=date(2026, 1, 1),
        date_to=date(2026, 1, 31),
        category="Travel",
        status="draft",
        amount_min=Decimal("100"),
        amount_max=Decimal("200"),
    )
    sql, params = _where("org1", query, "m1")
    assert sql == (
        " where organization_id = %s and owner_sub = %s"
        " and expense_date >= %s and expense_date <= %s"
        " and category = %s and status = %s"
        " and amount >= %s and amount <= %s"
    )
    assert params == [
        "org1",
        "m1",
        date(2026, 1, 1),
        date(2026, 1, 31),
        "Travel",
        "draft",
        Decimal("100"),
        Decimal("200"),
    ]


def test_where_without_filters_only_scopes_to_org():
    assert _where("org1", ExpenseQuery(), None) == (" where organization_id = %s", ["org1"])


def test_date_range_filters_inclusive(client, expenses, org_id):
    add(expenses, org_id, date=date(2026, 1, 10))
    add(expenses, org_id, date=date(2026, 3, 5))
    params = {"date_from": "2026-01-01", "date_to": "2026-01-31"}
    assert [e["date"] for e in items(client, org_id, **params)] == ["2026-01-10"]
    add(expenses, org_id, date=date(2026, 1, 31))
    assert len(items(client, org_id, **params)) == 2


def test_category_filter(client, expenses, org_id):
    add(expenses, org_id, category="Travel")
    add(expenses, org_id, category="Meals")
    assert [e["category"] for e in items(client, org_id, category="Travel")] == ["Travel"]


def test_categories_listed_ignoring_filters(client, expenses, org_id):
    add(expenses, org_id, category="Travel")
    add(expenses, org_id, category="Meals")
    r = client.get(url(org_id), params={"category": "Travel"}, headers=auth("m1"))
    assert r.json()["categories"] == ["Meals", "Travel"]


def test_status_filter(client, expenses, org_id):
    add(expenses, org_id, status="draft")
    add(expenses, org_id, status="submitted")
    assert [e["status"] for e in items(client, org_id, status="draft")] == ["draft"]


def test_bad_status_is_422(client, org_id):
    r = client.get(url(org_id), params={"status": "bogus"}, headers=auth("m1"))
    assert r.status_code == 422


def test_amount_range_excludes_outside(client, expenses, org_id):
    add(expenses, org_id, amount="20.00")
    add(expenses, org_id, amount="150.00")
    found = items(client, org_id, amount_min="100", amount_max="200")
    assert [e["amount"] for e in found] == ["150.00"]


def test_inverted_ranges_are_422(client, org_id):
    r = client.get(url(org_id), params={"amount_min": "5", "amount_max": "1"}, headers=auth("m1"))
    assert r.status_code == 422
    r = client.get(
        url(org_id),
        params={"date_from": "2026-02-01", "date_to": "2026-01-01"},
        headers=auth("m1"),
    )
    assert r.status_code == 422


def test_amount_bounds_are_inclusive(client, expenses, org_id):
    add(expenses, org_id, amount="20.00")
    add(expenses, org_id, amount="150.00")
    assert len(items(client, org_id, amount_min="20.00", amount_max="150.00")) == 2


def test_export_applies_active_filters(client, expenses, org_id):
    add(expenses, org_id, merchant="D1", status="draft")
    add(expenses, org_id, merchant="D2", status="draft")
    add(expenses, org_id, merchant="S1", status="submitted")
    rows = export_rows(client, org_id, status="draft")
    assert len(rows) == 2
    assert {r["Merchant"] for r in rows} == {"D1", "D2"}


def test_export_matches_list_for_same_query(client, expenses, org_id):
    add(expenses, org_id, merchant="Acme Air", category="Travel", amount="100.00")
    add(expenses, org_id, merchant="Acme Cab", category="Travel", amount="500.00")
    add(expenses, org_id, merchant="Acme Cafe", category="Meals", amount="100.00")
    add(expenses, org_id, merchant="Acme Old", category="Travel", amount="100.00",
        date=date(2025, 1, 1))
    params = {
        "search": "acme",
        "category": "Travel",
        "date_from": "2026-01-01",
        "amount_max": "200",
    }
    listed = [e["merchant"] for e in items(client, org_id, **params)]
    exported = [r["Merchant"] for r in export_rows(client, org_id, **params)]
    assert listed == exported == ["Acme Air"]


def test_export_is_csv(client, expenses, org_id):
    add(expenses, org_id, merchant="Cafe", amount="150.00")
    r = client.get(url(org_id, True), headers=auth("m1"))
    assert r.headers["content-type"].startswith("text/csv")
    assert r.headers["content-disposition"] == 'attachment; filename="expenses.csv"'
    text = r.content.decode("utf-8-sig")
    assert text.splitlines()[0] == "Date,Merchant,Category,Amount,Currency,Status,Notes"
    assert text.splitlines()[1] == "2026-01-10,Cafe,Meals,150.00,GBP,draft,"


def test_csv_escapes_commas_quotes_and_formula_cells(client, expenses, org_id):
    add(expenses, org_id, merchant="=SUM(A1)", notes='lunch, "team"')
    rows = export_rows(client, org_id)
    assert rows[0]["Merchant"] == "'=SUM(A1)"
    assert rows[0]["Notes"] == 'lunch, "team"'


def test_member_sees_only_own_expenses(client, expenses, org_id):
    add(expenses, org_id, owner="A")
    add(expenses, org_id, owner="A")
    add(expenses, org_id, owner="B")
    found = items(client, org_id, sub="A")
    assert len(found) == 2
    assert all(e["owner_sub"] == "A" for e in found)


def test_member_export_contains_only_own_expenses(client, expenses, org_id):
    add(expenses, org_id, owner="A", merchant="MineOne")
    add(expenses, org_id, owner="A", merchant="MineTwo")
    add(expenses, org_id, owner="B", merchant="Theirs")
    rows = export_rows(client, org_id, sub="A")
    assert {r["Merchant"] for r in rows} == {"MineOne", "MineTwo"}


def test_admin_sees_all_expenses(client, expenses, org_id):
    add(expenses, org_id, owner="A")
    add(expenses, org_id, owner="A")
    add(expenses, org_id, owner="B")
    assert len(items(client, org_id, sub="adm")) == 3


def test_admin_export_contains_all_expenses(client, expenses, org_id):
    add(expenses, org_id, owner="A")
    add(expenses, org_id, owner="A")
    add(expenses, org_id, owner="B")
    assert len(export_rows(client, org_id, sub="adm")) == 3


def test_non_member_gets_404(client, org_id):
    assert client.get(url(org_id), headers=auth("stranger")).status_code == 404
    assert client.get(url(org_id, True), headers=auth("stranger")).status_code == 404


def test_unauthenticated_is_401():
    app.dependency_overrides.clear()
    r = TestClient(app).get("/organizations/x/expenses")
    assert r.status_code == 401
