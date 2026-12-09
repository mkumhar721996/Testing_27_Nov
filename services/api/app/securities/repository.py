from typing import Protocol

from app import db
from app.securities.models import Security


class SecurityRepository(Protocol):
    def search(self, query: str, limit: int) -> list[Security]: ...

    def get(self, ticker: str) -> Security | None: ...


def _escape_like(term: str) -> str:
    return term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


class PostgresSecurityRepository:
    ELIGIBLE = "exchange in ('NYSE', 'Nasdaq') and security_type in ('common_stock', 'etf')"

    SEARCH_SQL = f"""
        select ticker, name, security_type, exchange
        from securities
        where {ELIGIBLE}
          and (lower(ticker) like %(term)s || '%%' or lower(name) like '%%' || %(term)s || '%%')
        order by lower(ticker) = %(raw)s desc,
                 lower(ticker) like %(term)s || '%%' desc,
                 ticker
        limit %(limit)s
    """

    GET_SQL = f"""
        select ticker, name, security_type, exchange
        from securities
        where {ELIGIBLE} and ticker = %(ticker)s
    """

    def search(self, query: str, limit: int) -> list[Security]:
        raw = query.lower()
        params = {"term": _escape_like(raw), "raw": raw, "limit": limit}
        with db.connect() as conn:
            rows = conn.execute(self.SEARCH_SQL, params).fetchall()
        return [Security(ticker=r[0], name=r[1], security_type=r[2], exchange=r[3]) for r in rows]

    def get(self, ticker: str) -> Security | None:
        with db.connect() as conn:
            row = conn.execute(self.GET_SQL, {"ticker": ticker.upper()}).fetchone()
        if row is None:
            return None
        return Security(ticker=row[0], name=row[1], security_type=row[2], exchange=row[3])
