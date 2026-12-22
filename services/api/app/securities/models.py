from typing import Literal

from pydantic import BaseModel


class Security(BaseModel):
    ticker: str
    name: str
    security_type: Literal["common_stock", "etf"]
    exchange: Literal["NYSE", "Nasdaq"]
