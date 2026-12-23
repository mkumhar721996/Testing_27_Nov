from pathlib import Path

import psycopg

from app.config import settings

SCHEMA = Path(__file__).resolve().parent.parent / "db" / "schema.sql"


def migrate(database_url: str) -> None:
    with psycopg.connect(database_url) as conn:
        conn.execute(SCHEMA.read_text())


if __name__ == "__main__":
    migrate(settings.database_url)
