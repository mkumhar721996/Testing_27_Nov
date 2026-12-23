from dataclasses import dataclass, replace
from decimal import Decimal
from typing import Protocol
from uuid import UUID, uuid4


class DuplicateService(Exception):
    pass


class DuplicatePostcode(Exception):
    pass


class StaleChange(Exception):
    """The service was edited after the change being approved was reviewed."""


@dataclass(frozen=True)
class Provider:
    id: UUID
    owner_sub: str
    name: str


@dataclass(frozen=True)
class ServiceRecord:
    """A service as the provider saved it, plus the copy customers can see."""

    id: UUID
    provider_id: UUID
    name: str
    price: Decimal
    approved_name: str | None = None
    approved_price: Decimal | None = None

    @property
    def pending(self) -> bool:
        return self.approved_name is None or (self.approved_name, self.approved_price) != (
            self.name,
            self.price,
        )


@dataclass(frozen=True)
class PostcodeRecord:
    provider_id: UUID
    code: str
    approved: bool = False

    @property
    def pending(self) -> bool:
        return not self.approved


@dataclass(frozen=True)
class Listing:
    provider_id: UUID
    provider_name: str
    service_name: str
    price: Decimal
    postcode: str


@dataclass(frozen=True)
class Booking:
    id: UUID
    provider_id: UUID
    customer_sub: str
    service_name: str
    price: Decimal
    postcode: str


class ListingRepository(Protocol):
    def create_provider(self, owner_sub: str, name: str) -> Provider: ...
    def get_provider_by_owner(self, owner_sub: str) -> Provider | None: ...
    def list_services(self, provider_id: UUID) -> list[ServiceRecord]: ...
    def list_postcodes(self, provider_id: UUID) -> list[PostcodeRecord]: ...
    def add_service(self, provider_id: UUID, name: str, price: Decimal) -> ServiceRecord: ...
    def update_service(
        self, provider_id: UUID, service_id: UUID, name: str, price: Decimal
    ) -> ServiceRecord | None: ...
    def remove_service(self, provider_id: UUID, service_id: UUID) -> bool: ...
    def add_postcode(self, provider_id: UUID, code: str) -> PostcodeRecord: ...
    def remove_postcode(self, provider_id: UUID, code: str) -> bool: ...
    def approve_service(self, service_id: UUID, name: str, price: Decimal) -> bool:
        """Publish the reviewed name and price; raise StaleChange if they are no longer saved."""
        ...

    def approve_postcode(self, provider_id: UUID, code: str) -> bool: ...
    def search(self, service: str, postcode: str) -> list[Listing]: ...
    def record_booking(
        self,
        provider_id: UUID,
        customer_sub: str,
        service_name: str,
        price: Decimal,
        postcode: str,
    ) -> Booking: ...
    def get_booking(self, booking_id: UUID) -> Booking | None: ...


class InMemoryListingRepository:
    def __init__(self) -> None:
        self._providers: dict[UUID, Provider] = {}
        self._services: dict[UUID, ServiceRecord] = {}
        self._postcodes: dict[tuple[UUID, str], PostcodeRecord] = {}
        self._bookings: dict[UUID, Booking] = {}

    def create_provider(self, owner_sub: str, name: str) -> Provider:
        provider = Provider(uuid4(), owner_sub, name)
        self._providers[provider.id] = provider
        return provider

    def get_provider_by_owner(self, owner_sub: str) -> Provider | None:
        return next((p for p in self._providers.values() if p.owner_sub == owner_sub), None)

    def list_services(self, provider_id: UUID) -> list[ServiceRecord]:
        found = [s for s in self._services.values() if s.provider_id == provider_id]
        return sorted(found, key=lambda s: s.name.lower())

    def list_postcodes(self, provider_id: UUID) -> list[PostcodeRecord]:
        return sorted(
            (c for (pid, _), c in self._postcodes.items() if pid == provider_id),
            key=lambda c: c.code,
        )

    def _name_taken(self, provider_id: UUID, name: str, except_id: UUID | None = None) -> bool:
        return any(
            s.provider_id == provider_id and s.id != except_id and s.name.lower() == name.lower()
            for s in self._services.values()
        )

    def add_service(self, provider_id: UUID, name: str, price: Decimal) -> ServiceRecord:
        if self._name_taken(provider_id, name):
            raise DuplicateService(name)
        service = ServiceRecord(uuid4(), provider_id, name, price)
        self._services[service.id] = service
        return service

    def update_service(
        self, provider_id: UUID, service_id: UUID, name: str, price: Decimal
    ) -> ServiceRecord | None:
        current = self._services.get(service_id)
        if current is None or current.provider_id != provider_id:
            return None
        if self._name_taken(provider_id, name, except_id=service_id):
            raise DuplicateService(name)
        updated = replace(current, name=name, price=price)
        self._services[service_id] = updated
        return updated

    def remove_service(self, provider_id: UUID, service_id: UUID) -> bool:
        current = self._services.get(service_id)
        if current is None or current.provider_id != provider_id:
            return False
        del self._services[service_id]
        return True

    def add_postcode(self, provider_id: UUID, code: str) -> PostcodeRecord:
        if (provider_id, code) in self._postcodes:
            raise DuplicatePostcode(code)
        record = PostcodeRecord(provider_id, code)
        self._postcodes[(provider_id, code)] = record
        return record

    def remove_postcode(self, provider_id: UUID, code: str) -> bool:
        return self._postcodes.pop((provider_id, code), None) is not None

    def approve_service(self, service_id: UUID, name: str, price: Decimal) -> bool:
        current = self._services.get(service_id)
        if current is None:
            return False
        if (current.name, current.price) != (name, price):
            raise StaleChange(service_id)
        self._services[service_id] = replace(
            current, approved_name=current.name, approved_price=current.price
        )
        return True

    def approve_postcode(self, provider_id: UUID, code: str) -> bool:
        current = self._postcodes.get((provider_id, code))
        if current is None:
            return False
        self._postcodes[(provider_id, code)] = replace(current, approved=True)
        return True

    def search(self, service: str, postcode: str) -> list[Listing]:
        listings = []
        for s in self._services.values():
            if s.approved_name is None or s.approved_name.lower() != service.lower():
                continue
            code = self._postcodes.get((s.provider_id, postcode))
            if code is None or not code.approved:
                continue
            provider = self._providers[s.provider_id]
            listings.append(
                Listing(provider.id, provider.name, s.approved_name, s.approved_price, postcode)
            )
        return listings

    def record_booking(
        self,
        provider_id: UUID,
        customer_sub: str,
        service_name: str,
        price: Decimal,
        postcode: str,
    ) -> Booking:
        booking = Booking(uuid4(), provider_id, customer_sub, service_name, price, postcode)
        self._bookings[booking.id] = booking
        return booking

    def get_booking(self, booking_id: UUID) -> Booking | None:
        return self._bookings.get(booking_id)
