import os

import psycopg
import pytest

from app.catalog.postgres_store import PostgresCatalogStore
from app.catalog.service import search_providers
from app.db.migrate import migrate
from app.db.seed_dev_providers import seed

DATABASE_URL = os.environ.get("TEST_DATABASE_URL")

pytestmark = pytest.mark.skipif(not DATABASE_URL, reason="needs TEST_DATABASE_URL (Postgres)")


@pytest.fixture
def store():
    with psycopg.connect(DATABASE_URL) as conn:
        conn.execute(
            "drop table if exists provider_postcodes, provider_services, providers, "
            "categories, schema_migrations cascade"
        )
    migrate(DATABASE_URL)
    seed(DATABASE_URL)
    return PostgresCatalogStore(DATABASE_URL)


def test_migration_is_idempotent():
    migrate(DATABASE_URL)
    assert migrate(DATABASE_URL) == []


def test_postgres_matches_service_rules(store):
    names = [p.name for p in search_providers(store, "cleaning", "2000").providers]
    assert names == [
        "Harbour Home Cleaning",
        "Brightside Cleaners",
        "Kestrel Clean Co",
        "Fresh Start Services",
    ]
    assert search_providers(store, "cleaning", "200").outcome == "no_coverage"
    priced = search_providers(store, "cleaning", "2000", sort="price").providers
    assert priced[0].name == "Fresh Start Services"
    assert search_providers(store, "cleaning", "4650").outcome == "no_coverage"
    assert search_providers(store, "plumbing", "2000").outcome == "no_results"
