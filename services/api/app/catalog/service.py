"""Use cases for the provider-managed listing. Routers stay thin and call these."""

from decimal import Decimal
from uuid import UUID

from app.catalog.models import PostcodeOut, ProfileOut, ServiceOut
from app.catalog.repository import (
    Listing,
    ListingRepository,
    PostcodeRecord,
    Provider,
    ServiceRecord,
)


class ProfileNotFound(Exception):
    pass


class ListingNotFound(Exception):
    pass


def _service_out(s: ServiceRecord) -> ServiceOut:
    return ServiceOut(id=s.id, name=s.name, price=f"{s.price:.2f}", pending=s.pending)


def _postcode_out(c: PostcodeRecord) -> PostcodeOut:
    return PostcodeOut(code=c.code, pending=c.pending)


def _provider(repo: ListingRepository, owner_sub: str) -> Provider:
    provider = repo.get_provider_by_owner(owner_sub)
    if provider is None:
        raise ProfileNotFound(owner_sub)
    return provider


def get_profile(repo: ListingRepository, owner_sub: str) -> ProfileOut:
    provider = _provider(repo, owner_sub)
    services = repo.list_services(provider.id)
    postcodes = repo.list_postcodes(provider.id)
    return ProfileOut(
        id=provider.id,
        name=provider.name,
        services=[_service_out(s) for s in services],
        postcodes=[_postcode_out(c) for c in postcodes],
        listed_in_search=any(s.approved_name is not None for s in services)
        and any(c.approved for c in postcodes),
    )


def add_service(repo: ListingRepository, owner_sub: str, name: str, price: Decimal) -> ServiceOut:
    return _service_out(repo.add_service(_provider(repo, owner_sub).id, name, price))


def update_service(
    repo: ListingRepository, owner_sub: str, service_id: UUID, name: str, price: Decimal
) -> ServiceOut:
    updated = repo.update_service(_provider(repo, owner_sub).id, service_id, name, price)
    if updated is None:
        raise ListingNotFound(service_id)
    return _service_out(updated)


def remove_service(repo: ListingRepository, owner_sub: str, service_id: UUID) -> None:
    if not repo.remove_service(_provider(repo, owner_sub).id, service_id):
        raise ListingNotFound(service_id)


def add_postcode(repo: ListingRepository, owner_sub: str, code: str) -> PostcodeOut:
    return _postcode_out(repo.add_postcode(_provider(repo, owner_sub).id, code))


def remove_postcode(repo: ListingRepository, owner_sub: str, code: str) -> None:
    if not repo.remove_postcode(_provider(repo, owner_sub).id, code):
        raise ListingNotFound(code)


def approve_service(repo: ListingRepository, service_id: UUID, name: str, price: Decimal) -> None:
    if not repo.approve_service(service_id, name, price):
        raise ListingNotFound(service_id)


def approve_postcode(repo: ListingRepository, provider_id: UUID, code: str) -> None:
    if not repo.approve_postcode(provider_id, code):
        raise ListingNotFound(code)


def search_listings(repo: ListingRepository, service: str, postcode: str) -> list[Listing]:
    return repo.search(service, postcode)
