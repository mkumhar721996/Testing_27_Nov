"""Load a normalised securities CSV (ticker,name,security_type,exchange) into PostgreSQL.

Usage: PYTHONPATH=. python scripts/load_securities.py securities.csv
Idempotent: re-running upserts on ticker.
"""

import csv
import sys

SECURITY_TYPES = {"common_stock", "etf", "preferred", "other"}
EXCHANGES = {"NYSE", "Nasdaq", "OTC", "other"}

UPSERT_SQL = """
    insert into securities (ticker, name, security_type, exchange)
    values (%s, %s, %s, %s)
    on conflict (ticker) do update
    set name = excluded.name, security_type = excluded.security_type, exchange = excluded.exchange
"""


def read_rows(path: str) -> list[tuple[str, str, str, str]]:
    rows = []
    with open(path, newline="", encoding="utf-8") as f:
        for line, rec in enumerate(csv.DictReader(f), start=2):
            ticker, name = rec["ticker"].strip(), rec["name"].strip()
            stype, exchange = rec["security_type"].strip(), rec["exchange"].strip()
            if not ticker or not name:
                raise ValueError(f"line {line}: ticker and name are required")
            if stype not in SECURITY_TYPES:
                raise ValueError(f"line {line}: unknown security_type {stype!r}")
            if exchange not in EXCHANGES:
                raise ValueError(f"line {line}: unknown exchange {exchange!r}")
            rows.append((ticker, name, stype, exchange))
    return rows


def load(path: str, connect) -> int:
    rows = read_rows(path)
    with connect() as conn, conn.cursor() as cur:
        cur.executemany(UPSERT_SQL, rows)
    return len(rows)


def main(argv: list[str]) -> int:
    if len(argv) != 2:
        print("usage: load_securities.py <securities.csv>", file=sys.stderr)
        return 2
    from app import db

    try:
        count = load(argv[1], db.connect)
    except (ValueError, KeyError, OSError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1
    print(f"loaded {count} securities")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
