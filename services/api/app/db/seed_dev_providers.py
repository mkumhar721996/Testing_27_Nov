"""Dev-only: load the four sample Cleaning providers. Never run by a migration or deployment.

Usage: python -m app.db.seed_dev_providers
"""

import psycopg

from app.config import settings

# (name, rating, review_count, price_cents, postcodes)
SAMPLE_CLEANING_PROVIDERS = [
    ("Harbour Home Cleaning", 4.8, 126, 4500, ["2000", "2010"]),
    ("Kestrel Clean Co", 4.6, 58, 4800, ["2000", "2026"]),
    ("Brightside Cleaners", 4.6, 203, 5200, ["2000"]),
    ("Fresh Start Services", None, 0, 4000, ["2000", "2031"]),
]


def seed(database_url: str | None = None) -> None:
    with psycopg.connect(database_url or settings.database_url) as conn:
        (category_id,) = conn.execute("select id from categories where slug = 'cleaning'").fetchone()
        for name, rating, reviews, price, postcodes in SAMPLE_CLEANING_PROVIDERS:
            row = conn.execute(
                "insert into providers (name, rating_avg, review_count) values (%s, %s, %s) "
                "on conflict (name) do nothing returning id",
                (name, rating, reviews),
            ).fetchone()
            if row is None:
                continue
            conn.execute(
                "insert into provider_services (provider_id, category_id, price_cents) "
                "values (%s, %s, %s)",
                (row[0], category_id, price),
            )
            for postcode in postcodes:
                conn.execute(
                    "insert into provider_postcodes (provider_id, postcode) values (%s, %s)",
                    (row[0], postcode),
                )


if __name__ == "__main__":
    seed()
