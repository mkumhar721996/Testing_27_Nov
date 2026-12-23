from typing import Annotated

from fastapi import APIRouter, Depends

from app.catalog.models import CategorySummary
from app.catalog.postgres_store import PostgresCatalogStore
from app.catalog.service import CatalogStore, SearchResult, Sort, search_providers

# Public: customers browse the catalog without signing in, so no get_current_user here.
router = APIRouter(prefix="/catalog")


def get_store() -> CatalogStore:
    return PostgresCatalogStore()


Store = Annotated[CatalogStore, Depends(get_store)]


@router.get("/categories")
def categories(store: Store) -> list[CategorySummary]:
    return store.list_categories()


@router.get("/providers")
def providers(
    store: Store,
    category: str | None = None,
    postcode: str | None = None,
    sort: Sort = "rating",
) -> SearchResult:
    return search_providers(store, category, postcode, sort)
