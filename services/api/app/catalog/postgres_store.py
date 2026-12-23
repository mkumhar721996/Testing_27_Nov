import psycopg

from app.catalog.models import CategorySummary, ProviderHit
from app.config import settings


class PostgresCatalogStore:
    """Filters in SQL; ordering stays in app.catalog.service."""

    def __init__(self, database_url: str | None = None):
        self._url = database_url or settings.database_url

    def list_categories(self) -> list[CategorySummary]:
        sql = """
            select c.slug, c.name, c.description, count(ps.provider_id)
            from categories c
            left join provider_services ps on ps.category_id = c.id
            group by c.id
            order by c.id
        """
        with psycopg.connect(self._url) as conn:
            rows = conn.execute(sql).fetchall()
        return [
            CategorySummary(slug=s, name=n, description=d, provider_count=count)
            for s, n, d, count in rows
        ]

    def search(self, category: str | None, postcode: str | None) -> list[ProviderHit]:
        sql = """
            select p.id, p.name, p.rating_avg, p.review_count, min(ps.price_cents),
                   (array_agg(ps.unit order by ps.price_cents))[1],
                   array(select pp.postcode from provider_postcodes pp
                         where pp.provider_id = p.id order by pp.postcode)
            from providers p
            join provider_services ps on ps.provider_id = p.id
            join categories c on c.id = ps.category_id
            where (%(category)s::text is null or c.slug = %(category)s)
              and (%(postcode)s::text is null or exists (
                    select 1 from provider_postcodes m
                    where m.provider_id = p.id and m.postcode = %(postcode)s))
            group by p.id
        """
        with psycopg.connect(self._url) as conn:
            rows = conn.execute(sql, {"category": category, "postcode": postcode}).fetchall()
        return [
            ProviderHit(
                id=pid,
                name=name,
                rating=None if rating is None else float(rating),
                review_count=reviews,
                price_cents=price,
                unit=unit,
                postcodes=postcodes,
            )
            for pid, name, rating, reviews, price, unit, postcodes in rows
        ]

    def postcode_is_covered(self, postcode: str) -> bool:
        with psycopg.connect(self._url) as conn:
            row = conn.execute(
                "select exists (select 1 from provider_postcodes where postcode = %s)", (postcode,)
            ).fetchone()
        return bool(row and row[0])
