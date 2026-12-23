from typing import Protocol
from uuid import UUID

import psycopg
from pydantic import BaseModel

from app.config import settings


class Rating(BaseModel):
    average: float
    count: int


class ServiceOut(BaseModel):
    id: UUID
    name: str
    price_cents: int
    currency: str


class ProviderProfile(BaseModel):
    id: UUID
    name: str
    short_description: str | None
    photo_url: str | None
    rating: Rating | None
    services: list[ServiceOut]
    postcodes: list[str]


class ProviderRepository(Protocol):
    def get_profile(self, provider_id: UUID) -> ProviderProfile | None: ...


def clean_text(value: str | None) -> str | None:
    """Blank text is no text, so the page hides the description or photo."""
    return value.strip() or None if value else None


class PgProviderRepository:
    """Reads the live rows on every call: nothing is cached, so changes show on the next load."""

    def get_profile(self, provider_id: UUID) -> ProviderProfile | None:
        with psycopg.connect(settings.database_url) as conn, conn.cursor() as cur:
            cur.execute(
                "select name, short_description, photo_url from providers where id = %s",
                (provider_id,),
            )
            row = cur.fetchone()
            if row is None:
                return None
            name, description, photo_url = row
            cur.execute(
                "select id, name, price_cents, currency from provider_services"
                " where provider_id = %s order by name",
                (provider_id,),
            )
            services = [
                ServiceOut(id=i, name=n, price_cents=c, currency=cur_)
                for i, n, c, cur_ in cur.fetchall()
            ]
            cur.execute(
                "select postcode from provider_postcodes where provider_id = %s order by postcode",
                (provider_id,),
            )
            postcodes = [p for (p,) in cur.fetchall()]
            cur.execute(
                "select avg(rating), count(*) from provider_reviews where provider_id = %s",
                (provider_id,),
            )
            average, count = cur.fetchone()
        return ProviderProfile(
            id=provider_id,
            name=name,
            short_description=clean_text(description),
            photo_url=clean_text(photo_url),
            rating=Rating(average=round(float(average), 1), count=count) if count else None,
            services=services,
            postcodes=postcodes,
        )
