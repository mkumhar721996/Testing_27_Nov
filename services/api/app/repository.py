from typing import Protocol

import psycopg
from psycopg.rows import dict_row

from app.config import settings
from app.models import Customer, Payment, Policy


class Repository(Protocol):
    def has_policy(self, user_sub: str) -> bool: ...
    def list_policies(self, role: str, sub: str) -> list[Policy]: ...
    def get_policy(self, policy_id: str, role: str, sub: str) -> Policy | None: ...
    def list_payments(self, role: str, sub: str) -> list[Payment]: ...
    def list_customers(self) -> list[Customer]: ...


_POLICY_COLUMNS = (
    "policies.id::text as id, policies.customer_id::text as customer_id, "
    "policies.number, policies.status"
)
_PAYMENT_COLUMNS = (
    "payments.id::text as id, payments.policy_id::text as policy_id, "
    "payments.amount_cents, payments.paid_on, payments.status"
)
_POLICY_FROM = "from policies join customers on customers.id = policies.customer_id"

# The role decides the WHERE clause; every call reads the database afresh.
_SCOPES = {
    "end_user": "customers.user_sub = %s",
    "agent": "policies.agent_sub = %s",
    "admin": "true",
}


def _scope(role: str, sub: str) -> tuple[str, tuple[str, ...]]:
    return _SCOPES[role], (() if role == "admin" else (sub,))


class PgRepository:
    def _rows(self, sql: str, params: tuple = ()) -> list[dict]:
        with psycopg.connect(settings.database_url, row_factory=dict_row) as conn:
            return conn.execute(sql, params).fetchall()

    def has_policy(self, user_sub: str) -> bool:
        return bool(
            self._rows(
                f"select 1 {_POLICY_FROM} where customers.user_sub = %s limit 1", (user_sub,)
            )
        )

    def list_policies(self, role: str, sub: str) -> list[Policy]:
        where, params = _scope(role, sub)
        rows = self._rows(
            f"select {_POLICY_COLUMNS} {_POLICY_FROM} where {where} order by policies.number",
            params,
        )
        return [Policy(**r) for r in rows]

    def get_policy(self, policy_id: str, role: str, sub: str) -> Policy | None:
        where, params = _scope(role, sub)
        rows = self._rows(
            f"select {_POLICY_COLUMNS} {_POLICY_FROM} where policies.id::text = %s and {where}",
            (policy_id, *params),
        )
        return Policy(**rows[0]) if rows else None

    def list_payments(self, role: str, sub: str) -> list[Payment]:
        where, params = _scope(role, sub)
        rows = self._rows(
            f"select {_PAYMENT_COLUMNS} from payments "
            "join policies on policies.id = payments.policy_id "
            f"join customers on customers.id = policies.customer_id where {where} "
            "order by payments.paid_on desc",
            params,
        )
        return [Payment(**r) for r in rows]

    def list_customers(self) -> list[Customer]:
        rows = self._rows("select id::text as id, name from customers order by name")
        return [Customer(**r) for r in rows]


def get_repository() -> Repository:
    return PgRepository()
