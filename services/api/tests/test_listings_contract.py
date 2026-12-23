"""One contract suite, run against the in-memory and the PostgreSQL repository."""

from decimal import Decimal
from pathlib import Path
from uuid import UUID

import psycopg
import pytest

from app.catalog.pg_repository import PgListingRepository
from app.catalog.repository import (
    DuplicatePostcode,
    DuplicateService,
    InMemoryListingRepository,
    StaleChange,
)
from app.config import settings

MIGRATIONS = Path(__file__).resolve().parent.parent / "migrations"


def _postgres_or_skip():
    # The fixture truncates tables, so only ever run against a database named for testing.
    if (
        not psycopg.conninfo.conninfo_to_dict(settings.database_url)
        .get("dbname", "")
        .endswith("_test")
    ):
        pytest.skip("settings.database_url must name a database ending in _test; it is truncated")
    try:
        conn = psycopg.connect(settings.database_url, connect_timeout=2)
    except psycopg.OperationalError:
        pytest.skip("PostgreSQL is not reachable at settings.database_url")
    conn.close()


@pytest.fixture(params=["memory", "postgres"])
def repo(request):
    if request.param == "memory":
        yield InMemoryListingRepository()
        return
    _postgres_or_skip()
    from scripts.migrate import migrate

    migrate(settings.database_url, MIGRATIONS)
    with psycopg.connect(settings.database_url, autocommit=True) as conn:
        conn.execute("truncate bookings, provider_postcodes, provider_services, providers cascade")
    yield PgListingRepository(settings.database_url)


@pytest.fixture
def live_listing(repo):
    p = repo.create_provider("auth0|p1", "Harbour")
    svc = repo.add_service(p.id, "Clean", Decimal("90.00"))
    repo.add_postcode(p.id, "2000")
    repo.approve_service(svc.id, svc.name, svc.price)
    repo.approve_postcode(p.id, "2000")
    return p, svc


def test_added_service_shows_in_own_profile_with_price(repo):
    p = repo.create_provider("auth0|p1", "Harbour")
    repo.add_service(p.id, "End-of-lease clean", Decimal("380.00"))
    assert [(s.name, s.price) for s in repo.list_services(p.id)] == [
        ("End-of-lease clean", Decimal("380.00"))
    ]


def test_repricing_replaces_the_previous_price(repo):
    p = repo.create_provider("auth0|p1", "Harbour")
    svc = repo.add_service(p.id, "Clean", Decimal("90.00"))
    repo.update_service(p.id, svc.id, "Clean", Decimal("95.00"))
    assert [s.price for s in repo.list_services(p.id)] == [Decimal("95.00")]


def test_added_postcode_shows_in_own_profile(repo):
    p = repo.create_provider("auth0|p1", "Harbour")
    repo.add_postcode(p.id, "2000")
    assert [c.code for c in repo.list_postcodes(p.id)] == ["2000"]


def test_removed_service_and_postcode_leave_the_profile(repo):
    p = repo.create_provider("auth0|p1", "Harbour")
    svc = repo.add_service(p.id, "Clean", Decimal("90.00"))
    repo.add_postcode(p.id, "2000")
    assert repo.remove_service(p.id, svc.id) is True
    assert repo.remove_postcode(p.id, "2000") is True
    assert repo.list_services(p.id) == [] and repo.list_postcodes(p.id) == []


def test_provider_with_nothing_listed_is_still_readable(repo):
    p = repo.create_provider("auth0|p1", "Harbour")
    svc = repo.add_service(p.id, "Clean", Decimal("90.00"))
    repo.add_postcode(p.id, "2000")
    repo.remove_service(p.id, svc.id)
    repo.remove_postcode(p.id, "2000")
    assert repo.get_provider_by_owner("auth0|p1") is not None


def test_duplicates_are_rejected(repo):
    p = repo.create_provider("auth0|p1", "Harbour")
    repo.add_service(p.id, "Clean", Decimal("90.00"))
    repo.add_postcode(p.id, "2000")
    with pytest.raises(DuplicateService):
        repo.add_service(p.id, "clean", Decimal("10.00"))
    with pytest.raises(DuplicatePostcode):
        repo.add_postcode(p.id, "2000")


def test_service_of_another_provider_cannot_be_changed_or_removed(repo):
    a = repo.create_provider("auth0|a", "A")
    b = repo.create_provider("auth0|b", "B")
    svc = repo.add_service(a.id, "Clean", Decimal("90.00"))
    assert repo.update_service(b.id, svc.id, "Clean", Decimal("1.00")) is None
    assert repo.remove_service(b.id, svc.id) is False
    assert [s.price for s in repo.list_services(a.id)] == [Decimal("90.00")]


def test_pending_flags(repo):
    p = repo.create_provider("auth0|p1", "Harbour")
    svc = repo.add_service(p.id, "Clean", Decimal("90.00"))
    repo.add_postcode(p.id, "2000")
    assert repo.list_services(p.id)[0].pending is True
    assert repo.list_postcodes(p.id)[0].pending is True
    repo.approve_service(svc.id, svc.name, svc.price)
    repo.approve_postcode(p.id, "2000")
    assert repo.list_services(p.id)[0].pending is False
    assert repo.list_postcodes(p.id)[0].pending is False
    repo.update_service(p.id, svc.id, "Clean", Decimal("95.00"))
    assert repo.list_services(p.id)[0].pending is True


def test_pending_price_change_is_not_shown_until_approved(repo, live_listing):
    p, svc = live_listing
    repo.update_service(p.id, svc.id, "Clean", Decimal("95.00"))
    assert repo.search("Clean", "2000")[0].price == Decimal("90.00")
    repo.approve_service(svc.id, "Clean", Decimal("95.00"))
    assert repo.search("Clean", "2000")[0].price == Decimal("95.00")


def test_approval_of_a_service_edited_after_review_is_refused(repo, live_listing):
    p, svc = live_listing
    repo.update_service(p.id, svc.id, "Clean", Decimal("95.00"))
    repo.update_service(p.id, svc.id, "Clean", Decimal("500.00"))
    with pytest.raises(StaleChange):
        repo.approve_service(svc.id, "Clean", Decimal("95.00"))
    assert repo.search("Clean", "2000")[0].price == Decimal("90.00")
    assert repo.approve_service(svc.id, "Clean", Decimal("500.00")) is True


def test_approving_an_unknown_service_returns_false(repo):
    missing = UUID("00000000-0000-0000-0000-000000000000")
    assert repo.approve_service(missing, "Clean", Decimal("90.00")) is False


def test_new_service_is_invisible_until_approved(repo, live_listing):
    p, _ = live_listing
    new = repo.add_service(p.id, "Windows", Decimal("50.00"))
    assert repo.search("Windows", "2000") == []
    repo.approve_service(new.id, new.name, new.price)
    assert [x.provider_id for x in repo.search("windows", "2000")] == [p.id]


def test_renamed_service_is_found_by_old_name_until_approved(repo, live_listing):
    p, svc = live_listing
    repo.update_service(p.id, svc.id, "Deep clean", Decimal("90.00"))
    assert repo.search("Deep clean", "2000") == []
    assert len(repo.search("Clean", "2000")) == 1


def test_added_postcode_lists_provider_only_after_approval(repo, live_listing):
    p, _ = live_listing
    assert repo.search("Clean", "2031") == []
    repo.add_postcode(p.id, "2031")
    assert repo.search("Clean", "2031") == []
    repo.approve_postcode(p.id, "2031")
    assert [x.provider_id for x in repo.search("Clean", "2031")] == [p.id]


def test_removing_the_service_hides_provider_from_search_at_once(repo, live_listing):
    p, svc = live_listing
    repo.remove_service(p.id, svc.id)
    assert repo.search("Clean", "2000") == []


def test_removing_the_postcode_hides_provider_at_once(repo, live_listing):
    p, _ = live_listing
    repo.remove_postcode(p.id, "2000")
    assert repo.search("Clean", "2000") == []


def test_last_service_removed_hides_provider_from_every_service_search(repo, live_listing):
    p, svc = live_listing
    repo.remove_service(p.id, svc.id)
    assert repo.search("Clean", "2000") == []
    assert repo.search("Windows", "2000") == []


def test_last_postcode_removed_hides_provider_at_that_postcode(repo, live_listing):
    p, _ = live_listing
    repo.remove_postcode(p.id, "2000")
    assert repo.search("Clean", "2000") == []


def test_booking_keeps_its_price_when_the_service_is_repriced(repo, live_listing):
    p, svc = live_listing
    b = repo.record_booking(p.id, "auth0|c1", "Clean", Decimal("90.00"), "2000")
    repo.update_service(p.id, svc.id, "Clean", Decimal("120.00"))
    repo.approve_service(svc.id, "Clean", Decimal("120.00"))
    assert repo.get_booking(b.id) == b


def test_booking_is_unchanged_when_service_is_removed(repo, live_listing):
    p, svc = live_listing
    b = repo.record_booking(p.id, "auth0|c1", "Clean", Decimal("90.00"), "2000")
    repo.remove_service(p.id, svc.id)
    assert repo.get_booking(b.id) == b


def test_booking_is_unchanged_when_postcode_is_removed(repo, live_listing):
    p, _ = live_listing
    b = repo.record_booking(p.id, "auth0|c1", "Clean", Decimal("90.00"), "2000")
    repo.remove_postcode(p.id, "2000")
    assert repo.get_booking(b.id) == b


def test_migrate_is_idempotent(repo):
    if isinstance(repo, InMemoryListingRepository):
        pytest.skip("migration only applies to the postgres param")
    from scripts.migrate import migrate

    migrate(settings.database_url, MIGRATIONS)
    migrate(settings.database_url, MIGRATIONS)
