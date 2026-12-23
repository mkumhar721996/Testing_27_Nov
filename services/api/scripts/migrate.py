"""Apply migrations/*.sql in order, recording each in schema_migrations."""

from pathlib import Path

import psycopg

DEFAULT_DIR = Path(__file__).resolve().parent.parent / "migrations"


def migrate(database_url: str, directory: Path = DEFAULT_DIR) -> list[str]:
    applied_now = []
    with psycopg.connect(database_url) as conn:
        conn.execute("create table if not exists schema_migrations (name text primary key)")
        conn.execute("select pg_advisory_xact_lock(76)")
        done = {row[0] for row in conn.execute("select name from schema_migrations")}
        for path in sorted(directory.glob("*.sql")):
            if path.name in done:
                continue
            conn.execute(path.read_text())
            conn.execute("insert into schema_migrations (name) values (%s)", (path.name,))
            applied_now.append(path.name)
    return applied_now


if __name__ == "__main__":
    from app.config import settings

    for name in migrate(settings.database_url):
        print(f"applied {name}")
