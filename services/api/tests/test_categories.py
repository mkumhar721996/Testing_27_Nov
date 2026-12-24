from tests.conftest import auth


def test_categories_endpoint_lists_organization_categories(ctx):
    other = ctx.orgs.create("Other", "EUR", "admin").id
    ctx.categories.add(ctx.org_id, "Travel")
    ctx.categories.add(other, "Secret")
    r = ctx.client.get(f"/organizations/{ctx.org_id}/categories", headers=auth("m1"))
    assert r.status_code == 200
    assert sorted(c["name"] for c in r.json()) == ["Meals", "Travel"]


def test_categories_are_hidden_from_non_members(ctx):
    r = ctx.client.get(f"/organizations/{ctx.org_id}/categories", headers=auth("stranger"))
    assert r.status_code == 404


def test_expense_category_must_belong_to_organization(ctx):
    other = ctx.orgs.create("Other", "EUR", "admin").id
    foreign = ctx.categories.add(other, "Secret")
    r = ctx.client.post(ctx.url, json=ctx.payload(category_id=foreign.id), headers=auth("m1"))
    assert r.status_code == 422
    assert ctx.client.get(ctx.url, headers=auth("m1")).json() == []
