from decimal import Decimal
from uuid import UUID

import pytest


def _profile(client, headers):
    r = client.get("/provider/profile", headers=headers)
    assert r.status_code == 200
    return r.json()


def test_post_service_returns_201_and_profile_lists_it_with_price(client, provider_headers):
    r = client.post(
        "/provider/services", json={"name": "Clean", "price": "89.50"}, headers=provider_headers
    )
    assert r.status_code == 201
    service = _profile(client, provider_headers)["services"][0]
    assert service["price"] == "89.50" and service["pending"] is True


def test_number_price_is_accepted_and_returned_with_two_decimals(client, provider_headers):
    r = client.post(
        "/provider/services", json={"name": "Clean", "price": 90}, headers=provider_headers
    )
    assert r.status_code == 201
    assert r.json()["price"] == "90.00"


@pytest.mark.parametrize("price", ["0", "-5", "abc", "89.505", 0, None])
def test_invalid_price_is_422_and_nothing_is_saved(client, provider_headers, price):
    r = client.post(
        "/provider/services", json={"name": "Clean", "price": price}, headers=provider_headers
    )
    assert r.status_code == 422
    assert _profile(client, provider_headers)["services"] == []


def test_invalid_price_on_update_is_422_and_old_price_stays(client, provider_headers):
    sid = client.post(
        "/provider/services", json={"name": "Clean", "price": "90"}, headers=provider_headers
    ).json()["id"]
    r = client.put(
        f"/provider/services/{sid}", json={"name": "Clean", "price": "0"}, headers=provider_headers
    )
    assert r.status_code == 422
    assert _profile(client, provider_headers)["services"][0]["price"] == "90.00"


def test_put_replaces_the_price(client, provider_headers):
    sid = client.post(
        "/provider/services", json={"name": "Clean", "price": "90"}, headers=provider_headers
    ).json()["id"]
    r = client.put(
        f"/provider/services/{sid}",
        json={"name": "Clean", "price": "95.5"},
        headers=provider_headers,
    )
    assert r.status_code == 200
    assert [s["price"] for s in _profile(client, provider_headers)["services"]] == ["95.50"]


def test_delete_service_is_204_and_it_leaves_the_profile(client, provider_headers):
    sid = client.post(
        "/provider/services", json={"name": "Clean", "price": "90"}, headers=provider_headers
    ).json()["id"]
    assert client.delete(f"/provider/services/{sid}", headers=provider_headers).status_code == 204
    assert _profile(client, provider_headers)["services"] == []


def test_postcode_add_and_remove(client, provider_headers):
    r = client.post("/provider/postcodes", json={"code": "2000"}, headers=provider_headers)
    assert r.status_code == 201
    assert _profile(client, provider_headers)["postcodes"] == [{"code": "2000", "pending": True}]
    assert client.delete("/provider/postcodes/2000", headers=provider_headers).status_code == 204
    assert _profile(client, provider_headers)["postcodes"] == []


def test_profile_stays_200_with_listed_in_search_false_after_last_removal(
    client, repo, provider, provider_headers
):
    sid = client.post(
        "/provider/services", json={"name": "Clean", "price": "90"}, headers=provider_headers
    ).json()["id"]
    client.post("/provider/postcodes", json={"code": "2000"}, headers=provider_headers)
    repo.approve_service(UUID(sid), "Clean", Decimal("90.00"))
    repo.approve_postcode(provider.id, "2000")
    assert _profile(client, provider_headers)["listed_in_search"] is True
    client.delete(f"/provider/services/{sid}", headers=provider_headers)
    client.delete("/provider/postcodes/2000", headers=provider_headers)
    profile = _profile(client, provider_headers)
    assert profile["listed_in_search"] is False
    assert profile["services"] == [] and profile["postcodes"] == []


def test_service_of_another_provider_is_404(client, repo, provider_headers):
    other = repo.create_provider("auth0|p2", "Other")
    svc = repo.add_service(other.id, "Clean", Decimal("90.00"))
    body = {"name": "Clean", "price": "1"}
    assert (
        client.put(f"/provider/services/{svc.id}", json=body, headers=provider_headers).status_code
        == 404
    )
    assert (
        client.delete(f"/provider/services/{svc.id}", headers=provider_headers).status_code == 404
    )
    assert client.delete("/provider/postcodes/2000", headers=provider_headers).status_code == 404


def test_duplicate_service_name_and_postcode_are_409(client, provider_headers):
    body = {"name": "Clean", "price": "90"}
    assert client.post("/provider/services", json=body, headers=provider_headers).status_code == 201
    assert client.post("/provider/services", json=body, headers=provider_headers).status_code == 409
    pc = {"code": "2000"}
    assert client.post("/provider/postcodes", json=pc, headers=provider_headers).status_code == 201
    assert client.post("/provider/postcodes", json=pc, headers=provider_headers).status_code == 409


@pytest.mark.parametrize("code", ["200", "20000", "abcd", " 200"])
def test_bad_postcode_is_422(client, provider_headers, code):
    r = client.post("/provider/postcodes", json={"code": code}, headers=provider_headers)
    assert r.status_code == 422


def test_blank_service_name_is_422(client, provider_headers):
    r = client.post(
        "/provider/services", json={"name": "  ", "price": "90"}, headers=provider_headers
    )
    assert r.status_code == 422


def test_provider_without_a_profile_is_404(client, make_token):
    token = make_token(role="provider", sub="auth0|nobody")
    r = client.get("/provider/profile", headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 404


def test_non_provider_role_is_403_and_no_token_is_401(client, make_token, provider):
    for role in ("operations", "org_admin"):
        headers = {"Authorization": f"Bearer {make_token(role=role, sub='auth0|p1')}"}
        assert client.get("/provider/profile", headers=headers).status_code == 403
    assert client.get("/provider/profile").status_code == 401
