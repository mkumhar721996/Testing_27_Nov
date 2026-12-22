from typing import Protocol

from app import db
from app.securities.models import Security


class SecurityRepository(Protocol):
    def search(self, query: str, limit: int) -> list[Security]: ...

    def get(self, ticker: str) -> Security | None: ...


class PostgresSecurityRepository:
    """Eligibility (NYSE/Nasdaq common stocks and ETFs) is enforced here, in SQL."""

    SEARCH_SQL = """
        select ticker, name, security_type, exchange
        from securities
        where exchange in ('NYSE', 'Nasdaq')
          and security_type in ('common_stock', 'etf')
          and (lower(ticker) like %(term)s || '%%' escape '\\'
               or lower(name) like '%%' || %(term)s || '%%' escape '\\')
        order by (lower(ticker) = %(raw)s) desc,
                 (lower(ticker) like %(term)s || '%%' escape '\\') desc,
                 ticker
        limit %(limit)s
    """

    GET_SQL = """
        select ticker, name, security_type, exchange
        from securities
        where exchange in ('NYSE', 'Nasdaq')
          and security_type in ('common_stock', 'etf')
          and upper(ticker) = upper(%(ticker)s)
    """

    @staticmethod
    def escape_like(term: str) -> str:
        return term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")

    def search(self, query: str, limit: int) -> list[Security]:
        raw = query.lower()
        params = {"term": self.escape_like(raw), "raw": raw, "limit": limit}
        with db.connect() as conn:
            rows = conn.execute(self.SEARCH_SQL, params).fetchall()
        return [Security(ticker=r[0], name=r[1], security_type=r[2], exchange=r[3]) for r in rows]

    def get(self, ticker: str) -> Security | None:
        with db.connect() as conn:
            row = conn.execute(self.GET_SQL, {"ticker": ticker}).fetchone()
        if row is None:
            return None
        return Security(ticker=row[0], name=row[1], security_type=row[2], exchange=row[3])


def get_security_repository() -> SecurityRepository:
    return PostgresSecurityRepository()
