from collections.abc import Iterator
from decimal import Decimal
from typing import Protocol
from uuid import uuid4

import psycopg

from app.config import settings
from app.expenses.models import ExpenseOut, ExpenseQuery

BATCH_SIZE = 500


class ExpenseRepository(Protocol):
    """`owner_sub=None` means every expense of the organization; a value restricts to its owner."""

    def find(self, org_id: str, query: ExpenseQuery, owner_sub: str | None) -> list[ExpenseOut]: ...

    def categories(self, org_id: str, owner_sub: str | None) -> list[str]: ...

    def iter_rows(
        self, org_id: str, query: ExpenseQuery, owner_sub: str | None
    ) -> Iterator[ExpenseOut]: ...


class InMemoryExpenseRepository:
    """Used by tests only; production always uses PostgresExpenseRepository."""

    def __init__(self) -> None:
        self.expenses: list[ExpenseOut] = []

    def add(self, org_id: str, owner_sub: str, **fields) -> ExpenseOut:
        expense = ExpenseOut(
            id=str(uuid4()),
            organization_id=org_id,
            owner_sub=owner_sub,
            amount=Decimal(str(fields.pop("amount"))),
            **fields,
        )
        self.expenses.append(expense)
        return expense

    def find(self, org_id: str, query: ExpenseQuery, owner_sub: str | None) -> list[ExpenseOut]:
        found = [e for e in self._visible(org_id, owner_sub) if _matches(e, query)]
        return sorted(found, key=lambda e: e.date, reverse=True)

    def categories(self, org_id: str, owner_sub: str | None) -> list[str]:
        return sorted({e.category for e in self._visible(org_id, owner_sub)})

    def iter_rows(
        self, org_id: str, query: ExpenseQuery, owner_sub: str | None
    ) -> Iterator[ExpenseOut]:
        return iter(self.find(org_id, query, owner_sub))

    def _visible(self, org_id: str, owner_sub: str | None) -> list[ExpenseOut]:
        return [
            e
            for e in self.expenses
            if e.organization_id == org_id and owner_sub in (None, e.owner_sub)
        ]


def _matches(e: ExpenseOut, q: ExpenseQuery) -> bool:
    if q.search:
        term = q.search.lower()
        if term not in e.merchant.lower() and term not in e.notes.lower():
            return False
    return (
        (q.date_from is None or e.date >= q.date_from)
        and (q.date_to is None or e.date <= q.date_to)
        and (q.category is None or e.category == q.category)
        and (q.status is None or e.status == q.status)
        and (q.amount_min is None or e.amount >= q.amount_min)
        and (q.amount_max is None or e.amount <= q.amount_max)
    )


_SELECT = """
select id::text, organization_id::text, owner_sub, expense_date, merchant, category,
       amount, notes, status
from expenses
"""
_ORDER = " order by expense_date desc, created_at desc, id"


def _escape_like(term: str) -> str:
    return term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def _where(org_id: str, query: ExpenseQuery, owner_sub: str | None) -> tuple[str, list]:
    clauses = ["organization_id = %s"]
    params: list = [org_id]
    if owner_sub is not None:
        clauses.append("owner_sub = %s")
        params.append(owner_sub)
    if query.search:
        like = f"%{_escape_like(query.search)}%"
        clauses.append("(merchant ilike %s or notes ilike %s)")
        params += [like, like]
    for column, op, value in (
        ("expense_date", ">=", query.date_from),
        ("expense_date", "<=", query.date_to),
        ("category", "=", query.category),
        ("status", "=", query.status),
        ("amount", ">=", query.amount_min),
        ("amount", "<=", query.amount_max),
    ):
        if value is not None:
            clauses.append(f"{column} {op} %s")
            params.append(value)
    return " where " + " and ".join(clauses), params


def _row_to_out(row: tuple) -> ExpenseOut:
    return ExpenseOut(
        id=row[0],
        organization_id=row[1],
        owner_sub=row[2],
        date=row[3],
        merchant=row[4],
        category=row[5],
        amount=row[6],
        notes=row[7],
        status=row[8],
    )


class PostgresExpenseRepository:
    def _connect(self) -> psycopg.Connection:
        return psycopg.connect(settings.database_url)

    def find(self, org_id: str, query: ExpenseQuery, owner_sub: str | None) -> list[ExpenseOut]:
        where, params = _where(org_id, query, owner_sub)
        with self._connect() as conn:
            rows = conn.execute(_SELECT + where + _ORDER, params).fetchall()
        return [_row_to_out(r) for r in rows]

    def categories(self, org_id: str, owner_sub: str | None) -> list[str]:
        where, params = _where(org_id, ExpenseQuery(), owner_sub)
        with self._connect() as conn:
            rows = conn.execute(
                "select distinct category from expenses" + where + " order by category", params
            ).fetchall()
        return [r[0] for r in rows]

    def iter_rows(
        self, org_id: str, query: ExpenseQuery, owner_sub: str | None
    ) -> Iterator[ExpenseOut]:
        where, params = _where(org_id, query, owner_sub)
        with self._connect() as conn, conn.cursor(name="expense_export") as cur:
            cur.execute(_SELECT + where + _ORDER, params)
            while batch := cur.fetchmany(BATCH_SIZE):
                for row in batch:
                    yield _row_to_out(row)
