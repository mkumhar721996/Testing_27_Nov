from datetime import date

from pydantic import BaseModel


class Customer(BaseModel):
    id: str
    name: str


class Policy(BaseModel):
    id: str
    customer_id: str
    number: str
    status: str


class Payment(BaseModel):
    id: str
    policy_id: str
    amount_cents: int
    paid_on: date
    status: str
