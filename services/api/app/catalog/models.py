from pydantic import BaseModel


class CategorySummary(BaseModel):
    slug: str
    name: str
    description: str
    provider_count: int


class ProviderHit(BaseModel):
    id: int
    name: str
    rating: float | None
    review_count: int
    price_cents: int
    unit: str
    postcodes: list[str]
