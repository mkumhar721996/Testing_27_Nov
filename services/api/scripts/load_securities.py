"""Load a normalised securities CSV (ticker,name,security_type,exchange) into PostgreSQL.

Usage: uv run python scripts/load_securities.py securities.csv
Idempotent: re-running upserts on ticker. Every row is stored, including OTC and preferred;
which ones are searchable is decided by the API query.
"""

import csv
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

SECURITY_TYPES = {"common_stock", "etf", "preferred", "other"}
EXCHANGES = {"NYSE", "Nasdaq", "OTC", "other"}

UPSERT_SQL = """
insert into securities (ticker, name, security_type, exchange)
values (%s, %s, %s, %s)
on conflict (ticker) do update
set name = excluded.name, security_type = excluded.security_type, exchange = excluded.exchange
"""


def read_rows(path: Path) -> list[tuple[str, str, str, str]]:
    rows = []
    with open(path, newline="", encoding="utf-8") as f:
        for number, row in enumerate(csv.DictReader(f), start=2):
            ticker = (row.get("ticker") or "").strip()
            name = (row.get("name") or "").strip()
            security_type = (row.get("security_type") or "").strip()
            exchange = (row.get("exchange") or "").strip()
            if not ticker or not name:
                raise ValueError(f"line {number}: ticker and name are required")
            if security_type not in SECURITY_TYPES:
                raise ValueError(f"line {number}: unknown security_type {security_type!r}")
            if exchange not in EXCHANGES:
                raise ValueError(f"line {number}: unknown exchange {exchange!r}")
            rows.append((ticker, name, security_type, exchange))
    return rows


def load(path: Path, conn) -> int:
    rows = read_rows(path)
    for row in rows:
        conn.execute(UPSERT_SQL, row)
    conn.commit()
    return len(rows)


def main(argv: list[str], connect=None) -> None:
    if len(argv) != 1:
        sys.exit("usage: load_securities.py <securities.csv>")
    if connect is None:
        from app import db

        connect = db.connect
    try:
        with connect() as conn:
            count = load(Path(argv[0]), conn)
    except (ValueError, OSError) as error:
        sys.exit(f"error: {error}")
    print(f"loaded {count} securities")


if __name__ == "__main__":
    main(sys.argv[1:])
