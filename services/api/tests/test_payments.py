from datetime import UTC, date, datetime

import pytest
from fastapi.testclient import TestClient

from app.auth import CurrentUser, get_current_user
from app.clock import get_today
from app.main import app
from app.policy_records import (
    Payment,
    PaymentConfirmation,
    Policy,
    SamplePolicyRecords,
    get_policy_records,
)

TODAY = date(2026, 12, 15)


def confirmation(n):
    return PaymentConfirmation(
        receipt_number=f"R-{n}",
        paid_date=date(2026, 11, 1),
        method="Bank transfer",
        transaction_reference=f"TX-{n}",
        issued_at=datetime(2026, 11, 1, 9, 30, tzinfo=UTC),
    )


POLICIES = [
    Policy(
        policy_number="POL-1001",
        holder_sub="auth0|h1",
        holder_name="Ada Holder",
        agent_sub="auth0|a1",
        currency="USD",
        payments=[
            Payment("1001-up", 25_000, date(2026, 12, 20)),
            Payment("1001-paid", 25_000, date(2026, 11, 1), 25_000, confirmation(1)),
            Payment("1001-late", 25_000, date(2026, 12, 10), 12_500),
        ],
    ),
    Policy(
        policy_number="POL-1002",
        holder_sub="auth0|h2",
        holder_name="Bob Holder",
        agent_sub="auth0|a2",
        currency="USD",
        payments=[Payment("1002-late", 10_000, date(2026, 12, 1))],
    ),
    Policy(
        policy_number="POL-1003",
        holder_sub="auth0|h3",
        holder_name="Cy Holder",
        agent_sub="auth0|a1",
        currency="USD",
        payments=[Payment("1003-paid", 5_000, date(2026, 10, 1), 5_000, confirmation(3))],
    ),
]


class Records:
    def list_policies(self):
        return POLICIES


@pytest.fixture
def as_user():
    def use(sub, role):
        app.dependency_overrides[get_current_user] = lambda: CurrentUser(sub=sub, role=role)
        app.dependency_overrides[get_policy_records] = lambda: Records()
        app.dependency_overrides[get_today] = lambda: TODAY
        return TestClient(app)

    yield use
    app.dependency_overrides.clear()


def numbers(client):
    return {p["policy_number"] for p in client.get("/payments").json()["payments"]}


def test_list_shows_amount_due_date_and_status_for_each_payment(as_user):
    client = as_user("auth0|h1", "org_staff")
    for p in client.get("/payments").json()["payments"]:
        assert {"amount_cents", "due_date", "status"} <= p.keys()


def test_history_includes_paid_payments(as_user):
    payments = as_user("auth0|h1", "org_admin").get("/payments").json()["payments"]
    paid = [p for p in payments if p["id"] == "1001-paid"]
    assert paid[0]["status"] == "paid"
    assert paid[0]["confirmation_available"] is True


def test_overdue_only_policy_returns_overdue_payments(as_user):
    payments = as_user("auth0|h2", "org_staff").get("/payments").json()["payments"]
    assert [(p["status"], p["days_overdue"]) for p in payments] == [("overdue", 14)]


def test_overdue_payment_shows_outstanding(as_user):
    payments = as_user("auth0|h1", "org_staff").get("/payments").json()["payments"]
    late = next(p for p in payments if p["id"] == "1001-late")
    assert late["outstanding_cents"] == 12_500 and late["days_overdue"] == 5


def test_end_user_sees_only_own_payments(as_user):
    assert numbers(as_user("auth0|h1", "org_staff")) == {"POL-1001"}


def test_agent_sees_only_assigned_clients(as_user):
    assert numbers(as_user("auth0|a1", "fundraising_consultant")) == {"POL-1001", "POL-1003"}


def test_admin_sees_all(as_user):
    assert numbers(as_user("auth0|root", "wfc_admin")) == {"POL-1001", "POL-1002", "POL-1003"}


def test_confirmation_for_paid_payment_has_all_fields(as_user):
    r = as_user("auth0|h1", "org_staff").get("/payments/1001-paid/confirmation")
    assert r.status_code == 200
    assert set(r.json()) == {
        "receipt_number",
        "client_name",
        "policy_number",
        "amount_cents",
        "currency",
        "paid_date",
        "method",
        "transaction_reference",
        "status",
        "issued_at",
    }
    assert r.json()["client_name"] == "Ada Holder"


def test_confirmation_for_unpaid_payment_is_404(as_user):
    assert as_user("auth0|h1", "org_staff").get("/payments/1001-up/confirmation").status_code == 404
    assert as_user("auth0|h1", "org_staff").get("/payments/nope/confirmation").status_code == 404


def test_confirmation_of_another_holders_payment_is_404(as_user):
    client = as_user("auth0|h1", "org_staff")
    assert client.get("/payments/1003-paid/confirmation").status_code == 404
    assert client.get("/payments/1003-paid/confirmation.pdf").status_code == 404


def test_confirmation_pdf_downloads(as_user):
    r = as_user("auth0|h1", "org_staff").get("/payments/1001-paid/confirmation.pdf")
    assert r.status_code == 200
    assert r.headers["content-type"] == "application/pdf"
    assert "attachment" in r.headers["content-disposition"]
    assert r.content.startswith(b"%PDF")
    assert b"R-1" in r.content


def test_payments_require_sign_in():
    client = TestClient(app)
    assert client.get("/payments").status_code == 401
    assert client.get("/payments/1001-paid/confirmation").status_code == 401
    assert client.get("/payments/1001-paid/confirmation.pdf").status_code == 401


def test_sample_records_feed_the_payments_view():
    sample = SamplePolicyRecords().list_policies()[0]
    app.dependency_overrides[get_current_user] = lambda: CurrentUser(
        sub=sample.holder_sub, role="org_staff"
    )
    try:
        payments = TestClient(app).get("/payments").json()["payments"]
    finally:
        app.dependency_overrides.clear()
    assert {p["id"] for p in payments} == {p.id for p in sample.payments}
