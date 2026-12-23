from decimal import Decimal
from typing import Annotated
from uuid import UUID

from pydantic import BaseModel, Field, StringConstraints, field_validator

from app.catalog.pricing import parse_price


class ServiceIn(BaseModel):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
    price: Decimal

    @field_validator("price", mode="before")
    @classmethod
    def _check_price(cls, value: object) -> Decimal:
        return parse_price(value)


class PostcodeIn(BaseModel):
    code: Annotated[str, Field(pattern=r"^[0-9]{4}$")]


class ServiceOut(BaseModel):
    id: UUID
    name: str
    price: str
    pending: bool


class PostcodeOut(BaseModel):
    code: str
    pending: bool


class ProfileOut(BaseModel):
    id: UUID
    name: str
    services: list[ServiceOut]
    postcodes: list[PostcodeOut]
    listed_in_search: bool
