"""Apply app/db/migrations/*.sql in name order. Safe to re-run: `python -m app.db.migrate`."""

from pathlib import Path

import psycopg

from app.config import settings

MIGRATIONS_DIR = Path(__file__).parent / "migrations"


def migrate(database_url: str | None = None) -> list[str]:
    """Apply the pending migrations and return their names."""
    applied_now: list[str] = []
    with psycopg.connect(database_url or settings.database_url) as conn:
        conn.execute("create table if not exists schema_migrations (name text primary key)")
        done = {row[0] for row in conn.execute("select name from schema_migrations")}
        for path in sorted(MIGRATIONS_DIR.glob("*.sql")):
            if path.name in done:
                continue
            conn.execute(path.read_text())
            conn.execute("insert into schema_migrations (name) values (%s)", (path.name,))
            applied_now.append(path.name)
    return applied_now


if __name__ == "__main__":
    for name in migrate():
        print(f"applied {name}")
