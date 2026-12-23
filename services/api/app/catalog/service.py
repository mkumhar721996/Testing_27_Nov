from typing import Literal, Protocol

from pydantic import BaseModel

from app.catalog.models import CategorySummary, ProviderHit

Sort = Literal["rating", "price"]
Outcome = Literal["results", "no_results", "no_coverage"]


class CatalogStore(Protocol):
    def list_categories(self) -> list[CategorySummary]: ...
    def search(self, category: str | None, postcode: str | None) -> list[ProviderHit]: ...
    def postcode_is_covered(self, postcode: str) -> bool: ...


class SearchResult(BaseModel):
    outcome: Outcome
    postcode: str | None
    category: str | None
    providers: list[ProviderHit]


def search_providers(
    store: CatalogStore,
    category: str | None,
    postcode: str | None,
    sort: Sort = "rating",
) -> SearchResult:
    postcode = (postcode or "").strip() or None
    category = (category or "").strip() or None
    if postcode and not store.postcode_is_covered(postcode):
        return SearchResult(outcome="no_coverage", postcode=postcode, category=category, providers=[])
    hits = sorted(store.search(category, postcode), key=_SORT_KEYS[sort])
    return SearchResult(
        outcome="results" if hits else "no_results",
        postcode=postcode,
        category=category,
        providers=hits,
    )


def _rating_key(hit: ProviderHit):
    # rated before unrated, highest rating first, ties by name
    return (hit.rating is None, -(hit.rating or 0), hit.name.casefold())


def _price_key(hit: ProviderHit):
    return (hit.price_cents, hit.name.casefold())


_SORT_KEYS = {"rating": _rating_key, "price": _price_key}
