from typing import Annotated, Literal

from pydantic import BaseModel, StringConstraints, field_validator

from app.organizations.currencies import SUPPORTED_CURRENCIES


class OrganizationCreate(BaseModel):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
    currency: str

    @field_validator("currency")
    @classmethod
    def currency_is_supported(cls, value: str) -> str:
        if value not in SUPPORTED_CURRENCIES:
            raise ValueError(f"{value} is not supported. Choose {', '.join(SUPPORTED_CURRENCIES)}.")
        return value


class OrganizationOut(BaseModel):
    id: str
    name: str
    currency: str
    role: Literal["admin", "member"]
    member_count: int


class CurrencyChangeAttempt(BaseModel):
    currency: str
