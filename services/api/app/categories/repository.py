from typing import Protocol
from uuid import UUID, uuid4

import psycopg

from app.categories.models import CategoryOut
from app.config import settings


class CategoryRepository(Protocol):
    def list_for_org(self, org_id: str) -> list[CategoryOut]: ...

    def get_for_org(self, org_id: str, category_id: str) -> CategoryOut | None: ...


class InMemoryCategoryRepository:
    """Used by tests only; production always uses PostgresCategoryRepository."""

    def __init__(self) -> None:
        self.categories: dict[str, tuple[str, str]] = {}  # id -> (org_id, name)

    def add(self, org_id: str, name: str) -> CategoryOut:
        category_id = str(uuid4())
        self.categories[category_id] = (org_id, name)
        return CategoryOut(id=category_id, name=name)

    def list_for_org(self, org_id: str) -> list[CategoryOut]:
        return [
            CategoryOut(id=i, name=name)
            for i, (org, name) in self.categories.items()
            if org == org_id
        ]

    def get_for_org(self, org_id: str, category_id: str) -> CategoryOut | None:
        found = self.categories.get(category_id)
        if found is None or found[0] != org_id:
            return None
        return CategoryOut(id=category_id, name=found[1])


class PostgresCategoryRepository:
    def _connect(self) -> psycopg.Connection:
        return psycopg.connect(settings.database_url)

    def list_for_org(self, org_id: str) -> list[CategoryOut]:
        with self._connect() as conn:
            rows = conn.execute(
                "select id::text, name from categories where organization_id = %s"
                " order by name, id",
                (org_id,),
            ).fetchall()
        return [CategoryOut(id=r[0], name=r[1]) for r in rows]

    def get_for_org(self, org_id: str, category_id: str) -> CategoryOut | None:
        try:
            UUID(category_id)
        except ValueError:
            return None
        with self._connect() as conn:
            row = conn.execute(
                "select id::text, name from categories where organization_id = %s and id = %s",
                (org_id, category_id),
            ).fetchone()
        return CategoryOut(id=row[0], name=row[1]) if row else None
