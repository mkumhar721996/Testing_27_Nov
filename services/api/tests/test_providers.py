from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.providers import ProviderProfile, Rating, ServiceOut, clean_text
from app.routers.providers import get_repository

PID = UUID("11111111-1111-1111-1111-111111111111")


class FakeRepository:
    """In-memory, stateful stand-in: every read returns the current state."""

    def __init__(self, description="Family-run team doing regular home and end-of-lease cleans."):
        self.name = "Harbour Home Cleaning"
        self.description = description
        self.photo_url = "https://img.example/p.jpg"
        self.rating = Rating(average=4.8, count=126)
        self.services = {
            "Regular home clean (2 hours)": 9000,
            "End-of-lease clean": 38000,
            "Oven and rangehood deep clean": 12000,
            "Window cleaning": 6500,
        }
        self.postcodes = ["2000", "2007", "2010"]

    def set_price(self, _pid, name, cents):
        self.services[name] = cents

    def add_service(self, _pid, name, cents):
        self.services[name] = cents

    def remove_service(self, _pid, name):
        del self.services[name]

    def set_postcodes(self, _pid, postcodes):
        self.postcodes = list(postcodes)

    def get_profile(self, provider_id):
        if provider_id != PID:
            return None
        return ProviderProfile(
            id=PID,
            name=self.name,
            short_description=clean_text(self.description),
            photo_url=clean_text(self.photo_url),
            rating=self.rating,
            services=[
                ServiceOut(id=uuid4(), name=n, price_cents=c, currency="AUD")
                for n, c in sorted(self.services.items())
            ],
            postcodes=sorted(self.postcodes),
        )


@pytest.fixture
def repo():
    r = FakeRepository()
    app.dependency_overrides[get_repository] = lambda: r
    yield r
    app.dependency_overrides.clear()


@pytest.fixture
def client(repo):
    return TestClient(app)


def names(body):
    return [s["name"] for s in body["services"]]


def price_of(body, name):
    return next(s["price_cents"] for s in body["services"] if s["name"] == name)


def test_get_provider_profile_is_public_and_complete(client):
    r = client.get(f"/providers/{PID}")
    assert r.status_code == 200
    body = r.json()
    assert body["name"] == "Harbour Home Cleaning"
    assert body["short_description"] == (
        "Family-run team doing regular home and end-of-lease cleans."
    )
    assert body["photo_url"] == "https://img.example/p.jpg"
    assert body["rating"] == {"average": 4.8, "count": 126}
    assert sorted(names(body)) == sorted(
        [
            "Regular home clean (2 hours)",
            "End-of-lease clean",
            "Oven and rangehood deep clean",
            "Window cleaning",
        ]
    )
    svc = next(s for s in body["services"] if s["name"] == "End-of-lease clean")
    assert svc["price_cents"] == 38000 and svc["currency"] == "AUD"
    assert body["postcodes"] == ["2000", "2007", "2010"]


def test_profile_reflects_service_and_postcode_changes(client, repo):
    repo.set_price(PID, "End-of-lease clean", 42000)
    r = client.get(f"/providers/{PID}")
    assert price_of(r.json(), "End-of-lease clean") == 42000
    assert r.headers["cache-control"] == "no-store"
    repo.set_price(PID, "End-of-lease clean", 43000)
    assert price_of(client.get(f"/providers/{PID}").json(), "End-of-lease clean") == 43000

    repo.add_service(PID, "Gutter clean", 15000)
    assert "Gutter clean" in names(client.get(f"/providers/{PID}").json())
    repo.remove_service(PID, "Window cleaning")
    assert "Window cleaning" not in names(client.get(f"/providers/{PID}").json())

    repo.set_postcodes(PID, ["2031", "2000"])
    assert client.get(f"/providers/{PID}").json()["postcodes"] == ["2000", "2031"]


def test_profile_has_no_approval_gate(client):
    r = client.get(f"/providers/{PID}")
    assert r.status_code == 200
    assert "approved" not in r.json() and "status" not in r.json()


def test_sparse_profile_has_null_rating_photo_and_description(client, repo):
    repo.rating = None
    repo.photo_url = "   "
    repo.description = ""
    body = client.get(f"/providers/{PID}").json()
    assert body["rating"] is None
    assert body["photo_url"] is None
    assert body["short_description"] is None


def test_provider_without_services_or_postcodes_is_still_visible(client, repo):
    repo.services = {}
    repo.postcodes = []
    r = client.get(f"/providers/{PID}")
    assert r.status_code == 200
    assert r.json()["services"] == [] and r.json()["postcodes"] == []


def test_unknown_provider_is_404(client):
    r = client.get(f"/providers/{uuid4()}")
    assert r.status_code == 404
    assert r.json() == {"detail": "Provider not found"}


def test_non_uuid_provider_is_422(client):
    assert client.get("/providers/not-a-uuid").status_code == 422
