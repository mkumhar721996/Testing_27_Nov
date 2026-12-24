import pytest

from tests.conftest import auth


def test_member_saves_expense_with_all_fields(ctx):
    r = ctx.client.post(ctx.url, json=ctx.payload(), headers=auth("m1"))
    assert r.status_code == 201
    body = r.json()
    assert body["status"] == "draft"
    assert body["merchant"] == "Café Berlin"
    assert body["amount"] == "23.50"
    assert body["category"] == "Meals"
    assert body["notes"] == "Lunch with Acme client"
    assert ctx.get(body["id"]).json() == body


def test_new_expense_status_is_draft(ctx):
    r = ctx.client.post(ctx.url, json=ctx.payload(status="approved"), headers=auth("m1"))
    assert r.json()["status"] == "draft"


def test_non_owner_member_cannot_edit_draft(ctx):
    eid = ctx.create("m1")["id"]
    r = ctx.client.patch(f"{ctx.url}/{eid}", json=ctx.payload(merchant="X"), headers=auth("m2"))
    assert r.status_code == 403
    assert ctx.get(eid).json()["merchant"] == "Café Berlin"


@pytest.mark.parametrize("status", ["submitted", "approved"])
def test_submitted_and_approved_expenses_cannot_be_edited(ctx, status):
    eid = ctx.create("m1")["id"]
    ctx.expenses.set_status(eid, status)
    r = ctx.client.patch(f"{ctx.url}/{eid}", json=ctx.payload(merchant="X"), headers=auth("m1"))
    assert r.status_code == 409
    got = ctx.get(eid).json()
    assert got["merchant"] == "Café Berlin"
    assert got["can_edit"] is False


def test_rejected_expense_reads_as_draft_and_is_editable(ctx):
    eid = ctx.create("m1")["id"]
    ctx.expenses.set_status(eid, "rejected", reason="The receipt is missing.")
    got = ctx.get(eid).json()
    assert got["status"] == "draft"
    assert got["returned"]["reason"] == "The receipt is missing."
    assert got["can_edit"] is True
    r = ctx.client.patch(f"{ctx.url}/{eid}", json=ctx.payload(merchant="Y"), headers=auth("m1"))
    assert r.status_code == 200
    assert ctx.get(eid).json()["returned"] is None


def test_owner_edits_merchant(ctx):
    eid = ctx.create("m1")["id"]
    r = ctx.client.patch(f"{ctx.url}/{eid}", json=ctx.payload(merchant="Hotel Mitte"), headers=auth("m1"))
    assert r.status_code == 200
    assert ctx.get(eid).json()["merchant"] == "Hotel Mitte"


def test_admin_edits_members_draft_merchant(ctx):
    eid = ctx.create("m1")["id"]
    r = ctx.client.patch(f"{ctx.url}/{eid}", json=ctx.payload(merchant="Hotel Mitte"), headers=auth("admin"))
    assert r.status_code == 200
    assert ctx.get(eid, "m1").json()["merchant"] == "Hotel Mitte"


def test_admin_lists_all_expenses(ctx):
    for sub in ("m1", "m2", "admin"):
        ctx.create(sub)
    listed = ctx.client.get(ctx.url, headers=auth("admin")).json()
    assert {e["owner_sub"] for e in listed} == {"m1", "m2", "admin"}


def test_member_lists_only_own_expenses(ctx):
    ctx.create("m1")
    other = ctx.create("m2")["id"]
    listed = ctx.client.get(ctx.url, headers=auth("m1")).json()
    assert [e["owner_sub"] for e in listed] == ["m1"]
    assert ctx.get(other, "m1").status_code == 404


@pytest.mark.parametrize("missing", ["amount", "date", "merchant", "category_id"])
def test_missing_required_field_is_not_saved(ctx, missing):
    data = ctx.payload()
    del data[missing]
    r = ctx.client.post(ctx.url, json=data, headers=auth("m1"))
    assert r.status_code == 422
    assert ctx.client.get(ctx.url, headers=auth("m1")).json() == []


def test_blank_merchant_is_not_saved(ctx):
    r = ctx.client.post(ctx.url, json=ctx.payload(merchant="   "), headers=auth("m1"))
    assert r.status_code == 422
    assert ctx.client.get(ctx.url, headers=auth("m1")).json() == []


def test_expense_without_notes_is_saved(ctx):
    data = ctx.payload()
    del data["notes"]
    r = ctx.client.post(ctx.url, json=data, headers=auth("m1"))
    assert r.status_code == 201
    assert r.json()["notes"] == ""


def test_non_member_gets_404(ctx):
    eid = ctx.create("m1")["id"]
    h = auth("stranger")
    assert ctx.client.get(ctx.url, headers=h).status_code == 404
    assert ctx.client.post(ctx.url, json=ctx.payload(), headers=h).status_code == 404
    assert ctx.client.get(f"{ctx.url}/{eid}", headers=h).status_code == 404
    assert ctx.client.patch(f"{ctx.url}/{eid}", json=ctx.payload(), headers=h).status_code == 404
    assert ctx.client.get(f"{ctx.url}/{eid}/receipt", headers=h).status_code == 404
    assert ctx.client.delete(f"{ctx.url}/{eid}/receipt", headers=h).status_code == 404
