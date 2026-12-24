from datetime import UTC, datetime
from typing import Protocol
from uuid import UUID, uuid4

import psycopg

from app.categories.repository import InMemoryCategoryRepository
from app.config import settings
from app.expenses.models import ExpenseCreate, ExpenseOut, ExpenseUpdate, ReceiptOut, ReturnedOut


class ExpenseRepository(Protocol):
    def create(self, org_id: str, owner_sub: str, data: ExpenseCreate) -> ExpenseOut: ...

    def list_for(self, org_id: str, user_sub: str, role: str) -> list[ExpenseOut]: ...

    def get(self, org_id: str, expense_id: str, user_sub: str, role: str) -> ExpenseOut | None: ...

    def update(
        self, org_id: str, expense_id: str, user_sub: str, role: str, data: ExpenseUpdate
    ) -> ExpenseOut | None: ...

    def set_receipt(
        self, expense_id: str, filename: str, content_type: str, content: bytes
    ) -> bool: ...

    def get_receipt(self, expense_id: str) -> tuple[ReceiptOut, bytes] | None: ...

    def delete_receipt(self, expense_id: str) -> None: ...


def build_out(
    *,
    id: str,
    org_id: str,
    owner_sub: str,
    data: dict,
    status: str,
    returned: tuple | None,
    receipt: ReceiptOut | None,
    user_sub: str,
    role: str,
) -> ExpenseOut:
    """A stored `rejected` status is presented as a draft that was returned for changes."""
    effective = "draft" if status == "rejected" else status
    is_owner = owner_sub == user_sub
    return ExpenseOut(
        id=id,
        organization_id=org_id,
        owner_sub=owner_sub,
        amount=data["amount"],
        date=data["date"],
        merchant=data["merchant"],
        category_id=data["category_id"],
        category=data["category"],
        notes=data["notes"],
        status=effective,  # type: ignore[arg-type]
        returned=ReturnedOut(by=returned[0], on=returned[1], reason=returned[2])
        if status == "rejected" and returned
        else None,
        receipt=receipt,
        can_edit=effective == "draft" and (role == "admin" or is_owner),
        is_owner=is_owner,
    )


class InMemoryExpenseRepository:
    """Used by tests only; production always uses PostgresExpenseRepository."""

    def __init__(self, categories: InMemoryCategoryRepository) -> None:
        self.categories = categories
        self.rows: dict[str, dict] = {}
        self.receipts: dict[str, tuple[ReceiptOut, bytes]] = {}

    def set_status(self, expense_id: str, status: str, reason: str | None = None) -> None:
        row = self.rows[expense_id]
        row["status"] = status
        row["returned"] = ("admin", datetime.now(UTC), reason) if status == "rejected" else None

    def create(self, org_id: str, owner_sub: str, data: ExpenseCreate) -> ExpenseOut:
        expense_id = str(uuid4())
        self.rows[expense_id] = {
            "org_id": org_id,
            "owner_sub": owner_sub,
            "status": "draft",
            "returned": None,
            "created": len(self.rows),
            **self._fields(data),
        }
        return self._out(expense_id, owner_sub, "member")

    def list_for(self, org_id: str, user_sub: str, role: str) -> list[ExpenseOut]:
        rows = [
            (i, r)
            for i, r in self.rows.items()
            if r["org_id"] == org_id and (role == "admin" or r["owner_sub"] == user_sub)
        ]
        rows.sort(key=lambda item: (item[1]["date"], item[1]["created"]), reverse=True)
        return [self._out(i, user_sub, role) for i, _ in rows]

    def get(self, org_id: str, expense_id: str, user_sub: str, role: str) -> ExpenseOut | None:
        row = self.rows.get(expense_id)
        if row is None or row["org_id"] != org_id:
            return None
        if role != "admin" and row["owner_sub"] != user_sub:
            return None
        return self._out(expense_id, user_sub, role)

    def update(
        self, org_id: str, expense_id: str, user_sub: str, role: str, data: ExpenseUpdate
    ) -> ExpenseOut | None:
        row = self.rows.get(expense_id)
        if row is None or row["org_id"] != org_id or row["status"] not in ("draft", "rejected"):
            return None
        row.update(self._fields(data), status="draft", returned=None)
        return self._out(expense_id, user_sub, role)

    def set_receipt(self, expense_id: str, filename: str, content_type: str, content: bytes) -> bool:
        if expense_id in self.receipts:
            return False
        meta = ReceiptOut(filename=filename, content_type=content_type, size_bytes=len(content))
        self.receipts[expense_id] = (meta, content)
        return True

    def get_receipt(self, expense_id: str) -> tuple[ReceiptOut, bytes] | None:
        return self.receipts.get(expense_id)

    def delete_receipt(self, expense_id: str) -> None:
        self.receipts.pop(expense_id, None)

    def _fields(self, data: ExpenseCreate) -> dict:
        category = self.categories.categories[str(data.category_id)]
        return {
            "amount": data.amount,
            "date": data.date,
            "merchant": data.merchant,
            "category_id": str(data.category_id),
            "category": category[1],
            "notes": data.notes,
        }

    def _out(self, expense_id: str, user_sub: str, role: str) -> ExpenseOut:
        row = self.rows[expense_id]
        receipt = self.receipts.get(expense_id)
        return build_out(
            id=expense_id,
            org_id=row["org_id"],
            owner_sub=row["owner_sub"],
            data=row,
            status=row["status"],
            returned=row["returned"],
            receipt=receipt[0] if receipt else None,
            user_sub=user_sub,
            role=role,
        )


_SELECT = """
select e.id::text, e.organization_id::text, e.owner_sub, e.amount, e.expense_date, e.merchant,
       e.category_id::text, c.name, e.notes, e.status,
       e.returned_by_sub, e.returned_at, e.returned_reason,
       r.filename, r.content_type, r.size_bytes
from expenses e
join categories c on c.id = e.category_id
left join expense_receipts r on r.expense_id = e.id
where e.organization_id = %s
"""


def _row_to_out(row: tuple, user_sub: str, role: str) -> ExpenseOut:
    receipt = ReceiptOut(filename=row[13], content_type=row[14], size_bytes=row[15]) if row[13] else None
    return build_out(
        id=row[0],
        org_id=row[1],
        owner_sub=row[2],
        data={
            "amount": row[3],
            "date": row[4],
            "merchant": row[5],
            "category_id": row[6],
            "category": row[7],
            "notes": row[8],
        },
        status=row[9],
        returned=(row[10], row[11], row[12]),
        receipt=receipt,
        user_sub=user_sub,
        role=role,
    )


def _valid_uuid(value: str) -> bool:
    try:
        UUID(value)
    except ValueError:
        return False
    return True


class PostgresExpenseRepository:
    def _connect(self) -> psycopg.Connection:
        return psycopg.connect(settings.database_url)

    def create(self, org_id: str, owner_sub: str, data: ExpenseCreate) -> ExpenseOut:
        expense_id = uuid4()
        with self._connect() as conn:
            conn.execute(
                "insert into expenses (id, organization_id, owner_sub, amount, expense_date,"
                " merchant, category_id, notes) values (%s, %s, %s, %s, %s, %s, %s, %s)",
                (expense_id, org_id, owner_sub, data.amount, data.date, data.merchant,
                 data.category_id, data.notes),
            )
        out = self.get(org_id, str(expense_id), owner_sub, "member")
        assert out is not None
        return out

    def list_for(self, org_id: str, user_sub: str, role: str) -> list[ExpenseOut]:
        sql = _SELECT
        params: list = [org_id]
        if role != "admin":
            sql += " and e.owner_sub = %s"
            params.append(user_sub)
        sql += " order by e.expense_date desc, e.created_at desc, e.id"
        with self._connect() as conn:
            rows = conn.execute(sql, params).fetchall()
        return [_row_to_out(r, user_sub, role) for r in rows]

    def get(self, org_id: str, expense_id: str, user_sub: str, role: str) -> ExpenseOut | None:
        if not _valid_uuid(expense_id):
            return None
        sql = _SELECT + " and e.id = %s"
        params: list = [org_id, expense_id]
        if role != "admin":
            sql += " and e.owner_sub = %s"
            params.append(user_sub)
        with self._connect() as conn:
            row = conn.execute(sql, params).fetchone()
        return _row_to_out(row, user_sub, role) if row else None

    def update(
        self, org_id: str, expense_id: str, user_sub: str, role: str, data: ExpenseUpdate
    ) -> ExpenseOut | None:
        if not _valid_uuid(expense_id):
            return None
        with self._connect() as conn:
            updated = conn.execute(
                "update expenses set amount = %s, expense_date = %s, merchant = %s,"
                " category_id = %s, notes = %s, status = 'draft', returned_by_sub = null,"
                " returned_at = null, returned_reason = null, updated_at = now()"
                " where id = %s and organization_id = %s and status in ('draft', 'rejected')",
                (data.amount, data.date, data.merchant, data.category_id, data.notes,
                 expense_id, org_id),
            ).rowcount
        if not updated:
            return None
        return self.get(org_id, expense_id, user_sub, role)

    def set_receipt(self, expense_id: str, filename: str, content_type: str, content: bytes) -> bool:
        with self._connect() as conn:
            inserted = conn.execute(
                "insert into expense_receipts (expense_id, filename, content_type, size_bytes,"
                " content) values (%s, %s, %s, %s, %s) on conflict (expense_id) do nothing",
                (expense_id, filename, content_type, len(content), content),
            ).rowcount
        return bool(inserted)

    def get_receipt(self, expense_id: str) -> tuple[ReceiptOut, bytes] | None:
        if not _valid_uuid(expense_id):
            return None
        with self._connect() as conn:
            row = conn.execute(
                "select filename, content_type, size_bytes, content from expense_receipts"
                " where expense_id = %s",
                (expense_id,),
            ).fetchone()
        if row is None:
            return None
        return ReceiptOut(filename=row[0], content_type=row[1], size_bytes=row[2]), bytes(row[3])

    def delete_receipt(self, expense_id: str) -> None:
        with self._connect() as conn:
            conn.execute("delete from expense_receipts where expense_id = %s", (expense_id,))
