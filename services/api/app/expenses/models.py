from datetime import date
from decimal import Decimal
from typing import Annotated, Literal

from pydantic import BaseModel, PlainSerializer

ExpenseStatus = Literal["draft", "submitted", "approved"]
Money = Annotated[Decimal, PlainSerializer(lambda v: f"{v:.2f}", return_type=str)]


class ExpenseQuery(BaseModel):
    search: str | None = None
    date_from: date | None = None
    date_to: date | None = None
    category: str | None = None
    status: ExpenseStatus | None = None
    amount_min: Decimal | None = None
    amount_max: Decimal | None = None


class ExpenseOut(BaseModel):
    id: str
    organization_id: str
    owner_sub: str
    date: date
    merchant: str
    category: str
    amount: Money
    notes: str
    status: ExpenseStatus


class ExpenseList(BaseModel):
    items: list[ExpenseOut]
    categories: list[str]
