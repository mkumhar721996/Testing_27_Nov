from datetime import date

import pytest
from fastapi.testclient import TestClient

from app.auth import CurrentUser, get_current_user
from app.main import app
from app.policies import PolicyRecordsUnavailable
from app.routers.policies import get_policy_store, get_today


@pytest.fixture
def client():
    app.dependency_overrides[get_current_user] = lambda: CurrentUser(
        sub="auth0|u1", role="org_admin"
    )
    yield TestClient(app)
    app.dependency_overrides.clear()


def _set_today(day: date) -> None:
    app.dependency_overrides[get_today] = lambda: day


def test_details_return_all_listed_fields(client):
    r = client.get("/policies/POL-1001")
    assert r.status_code == 200
    body = r.json()
    for key in (
        "policy_number",
        "policy_name",
        "policy_type",
        "status",
        "insurer",
        "start_date",
        "term_years",
        "sum_assured",
        "premium_amount",
        "premium_frequency",
        "next_premium_due_date",
    ):
        assert body[key] is not None


def test_maturity_values_match_record(client):
    body = client.get("/policies/POL-1001").json()
    assert body["maturity_date"] == "2030-06-01"
    assert body["maturity_amount"] == "250000.00"


def test_policy_past_maturity_is_matured(client):
    _set_today(date(2031, 1, 1))
    assert client.get("/policies/POL-1001").json()["is_matured"] is True


def test_matured_policy_still_returns_maturity_values(client):
    _set_today(date(2031, 1, 1))
    body = client.get("/policies/POL-1001").json()
    assert body["maturity_date"] == "2030-06-01"
    assert body["maturity_amount"] == "250000.00"


def test_records_unavailable_is_503(client):
    class Broken:
        def get(self, policy_id):
            raise PolicyRecordsUnavailable

    app.dependency_overrides[get_policy_store] = lambda: Broken()
    r = client.get("/policies/POL-1001")
    assert r.status_code == 503
    assert set(r.json()) == {"detail"}


def test_nominee_returned_when_stored(client):
    body = client.get("/policies/POL-1001").json()
    assert body["nominee"] == {"name": "A. Rao", "relationship": "Spouse"}


def test_only_selected_policy_is_returned(client):
    body = client.get("/policies/POL-1002").json()
    assert isinstance(body, dict)
    assert body["policy_number"] == "POL-1002"


def test_policy_of_another_holder_is_not_found(client):
    r = client.get("/policies/POL-9001")
    assert r.status_code == 404
    assert r.json() == {"detail": "Policy not found"}
    assert client.get("/policies/NOPE").json() == r.json()


def test_payment_fields_are_not_exposed(client):
    body = client.get("/policies/POL-1001").json()
    for key in (
        "payment_history",
        "payment_status",
        "overdue",
        "overdue_amount",
        "payment_confirmations",
    ):
        assert key not in body


def test_no_nominee_returns_null(client):
    assert client.get("/policies/POL-1002").json()["nominee"] is None


def test_missing_maturity_amount_is_null(client):
    assert client.get("/policies/POL-1003").json()["maturity_amount"] is None


def test_missing_maturity_amount_keeps_maturity_date(client):
    assert client.get("/policies/POL-1003").json()["maturity_date"] == "2030-06-01"


def test_maturity_date_today_is_not_matured(client):
    _set_today(date(2030, 6, 1))
    assert client.get("/policies/POL-1001").json()["is_matured"] is False


def test_maturity_date_yesterday_is_matured(client):
    _set_today(date(2030, 6, 2))
    assert client.get("/policies/POL-1001").json()["is_matured"] is True


def test_policy_without_maturity_date_is_not_matured(client):
    body = client.get("/policies/POL-1006").json()
    assert body["maturity_date"] is None
    assert body["is_matured"] is False


def test_sample_policy_maturing_today_is_not_matured(client):
    body = client.get("/policies/POL-1005").json()
    assert body["maturity_date"] == date.today().isoformat()
    assert body["is_matured"] is False


def test_sample_policy_past_maturity_is_matured(client):
    assert client.get("/policies/POL-1004").json()["is_matured"] is True


def test_policy_requires_authentication():
    assert TestClient(app).get("/policies/POL-1001").status_code == 401
