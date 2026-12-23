import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.routers.catalog import get_store
from tests.fakes import FakeStore


@pytest.fixture
def client():
    app.dependency_overrides[get_store] = FakeStore
    yield TestClient(app)
    app.dependency_overrides.clear()


def test_categories_are_public(client):
    r = client.get("/catalog/categories")
    assert r.status_code == 200
    assert {"slug": "cleaning", "provider_count": 4}.items() <= r.json()[0].items()


def test_search_is_public(client):
    r = client.get("/catalog/providers", params={"category": "cleaning", "postcode": "2000"})
    assert r.status_code == 200 and r.json()["outcome"] == "results"


def test_category_without_postcode_lists_only_that_category(client):
    body = client.get("/catalog/providers", params={"category": "cleaning"}).json()
    assert body["outcome"] == "results"
    assert len(body["providers"]) == 4


def test_price_sort_and_unknown_sort(client):
    body = client.get(
        "/catalog/providers", params={"category": "cleaning", "postcode": "2000", "sort": "price"}
    ).json()
    assert body["providers"][0]["name"] == "Fresh Start"
    assert client.get("/catalog/providers", params={"sort": "bogus"}).status_code == 422


def test_uncovered_postcode_reports_no_coverage(client):
    body = client.get("/catalog/providers", params={"postcode": "4650"}).json()
    assert body["outcome"] == "no_coverage" and body["providers"] == []
