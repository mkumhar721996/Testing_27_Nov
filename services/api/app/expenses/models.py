from datetime import date as Date
from datetime import datetime
from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, Field, StringConstraints

Merchant = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]


class ExpenseCreate(BaseModel):
    amount: Annotated[Decimal, Field(gt=0, max_digits=12, decimal_places=2)]
    date: Date
    merchant: Merchant
    category_id: UUID
    notes: Annotated[str, Field(max_length=2000)] = ""


class ExpenseUpdate(ExpenseCreate):
    """A save replaces the whole form, so every field is required again."""


class ReceiptOut(BaseModel):
    filename: str
    content_type: str
    size_bytes: int


class ReturnedOut(BaseModel):
    by: str | None
    on: datetime | None
    reason: str | None


class ExpenseOut(BaseModel):
    id: str
    organization_id: str
    owner_sub: str
    amount: Decimal
    date: Date
    merchant: str
    category_id: str
    category: str
    notes: str
    status: Literal["draft", "submitted", "approved"]
    returned: ReturnedOut | None
    receipt: ReceiptOut | None
    can_edit: bool
    is_owner: bool
