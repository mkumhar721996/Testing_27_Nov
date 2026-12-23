from app.catalog.models import CategorySummary, ProviderHit

# (name, category, rating, review_count, price_cents, postcodes)
PROVIDERS = [
    ("Harbour", "cleaning", 4.8, 126, 4500, ["2000", "2010"]),
    ("Kestrel", "cleaning", 4.6, 58, 4800, ["2000", "2026"]),
    ("Brightside", "cleaning", 4.6, 203, 5200, ["2000"]),
    ("Fresh Start", "cleaning", None, 0, 4000, ["2000", "2031"]),
    ("Pipe Pro", "plumbing", 4.0, 10, 9000, ["2010"]),
]
CATEGORIES = [
    ("cleaning", "Cleaning", "Home cleans"),
    ("plumbing", "Plumbing", "Leaks and drains"),
]


class FakeStore:
    def list_categories(self) -> list[CategorySummary]:
        return [
            CategorySummary(
                slug=slug,
                name=name,
                description=description,
                provider_count=sum(1 for p in PROVIDERS if p[1] == slug),
            )
            for slug, name, description in CATEGORIES
        ]

    def search(self, category: str | None, postcode: str | None) -> list[ProviderHit]:
        hits: dict[str, ProviderHit] = {}
        for name, cat, rating, reviews, price, postcodes in PROVIDERS:
            if category and cat != category:
                continue
            if postcode and postcode not in postcodes:
                continue
            known = hits.get(name)
            if known and known.price_cents <= price:
                continue
            hits[name] = ProviderHit(
                id=len(hits) + 1,
                name=name,
                rating=rating,
                review_count=reviews,
                price_cents=price,
                unit="hour",
                postcodes=postcodes,
            )
        return list(hits.values())

    def postcode_is_covered(self, postcode: str) -> bool:
        return any(postcode in p[5] for p in PROVIDERS)
