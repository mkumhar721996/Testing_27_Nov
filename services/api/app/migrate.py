from pathlib import Path

import psycopg

from app.config import settings

MIGRATIONS_DIR = Path(__file__).resolve().parent.parent / "migrations"


def migration_files() -> list[Path]:
    return sorted(MIGRATIONS_DIR.glob("*.sql"), key=lambda p: p.name)


def apply_migrations(cur) -> None:
    """Apply each migration file once, in filename order, recording it in schema_migrations."""
    cur.execute(
        "create table if not exists schema_migrations ("
        "filename text primary key, applied_at timestamptz not null default now())"
    )
    cur.execute("select filename from schema_migrations")
    applied = {row[0] for row in cur.fetchall()}
    for path in migration_files():
        if path.name in applied:
            continue
        cur.execute(path.read_text())
        cur.execute("insert into schema_migrations (filename) values (%s)", (path.name,))


def main() -> None:
    with psycopg.connect(settings.database_url) as conn, conn.cursor() as cur:
        apply_migrations(cur)


if __name__ == "__main__":
    main()
