from decimal import Decimal
from uuid import UUID

import psycopg
from psycopg import errors

from app.catalog.repository import (
    Booking,
    DuplicatePostcode,
    DuplicateService,
    Listing,
    PostcodeRecord,
    Provider,
    ServiceRecord,
    StaleChange,
)

_SERVICE_COLUMNS = "id, provider_id, name, price, approved_name, approved_price"


class PgListingRepository:
    """PostgreSQL implementation; one connection per call, committed on exit."""

    def __init__(self, database_url: str) -> None:
        self._url = database_url

    def _connect(self) -> psycopg.Connection:
        return psycopg.connect(self._url)

    def create_provider(self, owner_sub: str, name: str) -> Provider:
        with self._connect() as conn:
            row = conn.execute(
                "insert into providers (owner_sub, name) values (%s, %s) returning id",
                (owner_sub, name),
            ).fetchone()
        return Provider(row[0], owner_sub, name)

    def get_provider_by_owner(self, owner_sub: str) -> Provider | None:
        with self._connect() as conn:
            row = conn.execute(
                "select id, owner_sub, name from providers where owner_sub = %s", (owner_sub,)
            ).fetchone()
        return Provider(*row) if row else None

    def list_services(self, provider_id: UUID) -> list[ServiceRecord]:
        with self._connect() as conn:
            rows = conn.execute(
                f"select {_SERVICE_COLUMNS} from provider_services"
                " where provider_id = %s order by lower(name)",
                (provider_id,),
            ).fetchall()
        return [ServiceRecord(*row) for row in rows]

    def list_postcodes(self, provider_id: UUID) -> list[PostcodeRecord]:
        with self._connect() as conn:
            rows = conn.execute(
                "select provider_id, code, approved from provider_postcodes"
                " where provider_id = %s order by code",
                (provider_id,),
            ).fetchall()
        return [PostcodeRecord(*row) for row in rows]

    def add_service(self, provider_id: UUID, name: str, price: Decimal) -> ServiceRecord:
        try:
            with self._connect() as conn:
                row = conn.execute(
                    "insert into provider_services (provider_id, name, price)"
                    f" values (%s, %s, %s) returning {_SERVICE_COLUMNS}",
                    (provider_id, name, price),
                ).fetchone()
        except errors.UniqueViolation:
            raise DuplicateService(name) from None
        return ServiceRecord(*row)

    def update_service(
        self, provider_id: UUID, service_id: UUID, name: str, price: Decimal
    ) -> ServiceRecord | None:
        try:
            with self._connect() as conn:
                row = conn.execute(
                    "update provider_services set name = %s, price = %s"
                    f" where id = %s and provider_id = %s returning {_SERVICE_COLUMNS}",
                    (name, price, service_id, provider_id),
                ).fetchone()
        except errors.UniqueViolation:
            raise DuplicateService(name) from None
        return ServiceRecord(*row) if row else None

    def remove_service(self, provider_id: UUID, service_id: UUID) -> bool:
        with self._connect() as conn:
            cur = conn.execute(
                "delete from provider_services where id = %s and provider_id = %s",
                (service_id, provider_id),
            )
        return cur.rowcount == 1

    def add_postcode(self, provider_id: UUID, code: str) -> PostcodeRecord:
        try:
            with self._connect() as conn:
                conn.execute(
                    "insert into provider_postcodes (provider_id, code) values (%s, %s)",
                    (provider_id, code),
                )
        except errors.UniqueViolation:
            raise DuplicatePostcode(code) from None
        return PostcodeRecord(provider_id, code, False)

    def remove_postcode(self, provider_id: UUID, code: str) -> bool:
        with self._connect() as conn:
            cur = conn.execute(
                "delete from provider_postcodes where provider_id = %s and code = %s",
                (provider_id, code),
            )
        return cur.rowcount == 1

    def approve_service(self, service_id: UUID, name: str, price: Decimal) -> bool:
        with self._connect() as conn:
            cur = conn.execute(
                "update provider_services set approved_name = name, approved_price = price"
                " where id = %s and name = %s and price = %s",
                (service_id, name, price),
            )
            if cur.rowcount == 1:
                return True
            exists = conn.execute(
                "select 1 from provider_services where id = %s", (service_id,)
            ).fetchone()
        if exists:
            raise StaleChange(service_id)
        return False

    def approve_postcode(self, provider_id: UUID, code: str) -> bool:
        with self._connect() as conn:
            cur = conn.execute(
                "update provider_postcodes set approved = true"
                " where provider_id = %s and code = %s",
                (provider_id, code),
            )
        return cur.rowcount == 1

    def search(self, service: str, postcode: str) -> list[Listing]:
        # Reads only approved_name and approved_price: pending changes stay hidden.
        with self._connect() as conn:
            rows = conn.execute(
                "select p.id, p.name, s.approved_name, s.approved_price, c.code"
                " from provider_services s"
                " join providers p on p.id = s.provider_id"
                " join provider_postcodes c on c.provider_id = s.provider_id"
                " where s.approved_name is not null"
                " and lower(s.approved_name) = lower(%s)"
                " and c.approved and c.code = %s",
                (service, postcode),
            ).fetchall()
        return [Listing(*row) for row in rows]

    def record_booking(
        self,
        provider_id: UUID,
        customer_sub: str,
        service_name: str,
        price: Decimal,
        postcode: str,
    ) -> Booking:
        with self._connect() as conn:
            row = conn.execute(
                "insert into bookings (provider_id, customer_sub, service_name, price, postcode)"
                " values (%s, %s, %s, %s, %s) returning id",
                (provider_id, customer_sub, service_name, price, postcode),
            ).fetchone()
        return Booking(row[0], provider_id, customer_sub, service_name, price, postcode)

    def get_booking(self, booking_id: UUID) -> Booking | None:
        with self._connect() as conn:
            row = conn.execute(
                "select id, provider_id, customer_sub, service_name, price, postcode"
                " from bookings where id = %s",
                (booking_id,),
            ).fetchone()
        return Booking(*row) if row else None
