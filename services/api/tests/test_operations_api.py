from decimal import Decimal

from app.catalog.service import search_listings


def test_pending_change_is_hidden_then_visible_after_operations_approve(
    client, repo, provider, provider_headers, operations_headers
):
    sid = client.post(
        "/provider/services", json={"name": "Clean", "price": "90"}, headers=provider_headers
    ).json()["id"]
    client.post("/provider/postcodes", json={"code": "2000"}, headers=provider_headers)
    assert search_listings(repo, "Clean", "2000") == []
    r = client.post(
        f"/operations/services/{sid}/approve",
        json={"name": "Clean", "price": "90"},
        headers=operations_headers,
    )
    assert r.status_code == 204
    r = client.post(
        f"/operations/providers/{provider.id}/postcodes/2000/approve", headers=operations_headers
    )
    assert r.status_code == 204
    assert [x.price for x in search_listings(repo, "Clean", "2000")] == [Decimal("90.00")]


def test_approving_a_service_edited_after_review_is_409_and_stays_hidden(
    client, repo, provider_headers, operations_headers
):
    sid = client.post(
        "/provider/services", json={"name": "Clean", "price": "90"}, headers=provider_headers
    ).json()["id"]
    client.post("/provider/postcodes", json={"code": "2000"}, headers=provider_headers)
    client.put(
        f"/provider/services/{sid}",
        json={"name": "Clean", "price": "900"},
        headers=provider_headers,
    )
    r = client.post(
        f"/operations/services/{sid}/approve",
        json={"name": "Clean", "price": "90"},
        headers=operations_headers,
    )
    assert r.status_code == 409
    assert search_listings(repo, "Clean", "2000") == []


def test_approving_something_unknown_is_404(client, provider, operations_headers):
    missing = "00000000-0000-0000-0000-000000000000"
    assert (
        client.post(
            f"/operations/services/{missing}/approve",
            json={"name": "Clean", "price": "90"},
            headers=operations_headers,
        ).status_code
        == 404
    )
    url = f"/operations/providers/{provider.id}/postcodes/2000/approve"
    assert client.post(url, headers=operations_headers).status_code == 404


def test_provider_cannot_approve_own_change(client, provider, provider_headers):
    missing = "00000000-0000-0000-0000-000000000000"
    r = client.post(
        f"/operations/services/{missing}/approve",
        json={"name": "Clean", "price": "90"},
        headers=provider_headers,
    )
    assert r.status_code == 403
    url = f"/operations/providers/{provider.id}/postcodes/2000/approve"
    assert client.post(url, headers=provider_headers).status_code == 403
