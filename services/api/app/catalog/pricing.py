import re
from decimal import Decimal

MAX_PRICE = Decimal("99999999.99")
_PRICE_TEXT = re.compile(r"^(\d+(\.\d{1,2})?|\.\d{1,2})$")


class InvalidPrice(ValueError):
    """The price is not a positive amount with at most two decimal places."""


def parse_price(value: object) -> Decimal:
    if isinstance(value, bool) or not isinstance(value, (int, float, str)):
        raise InvalidPrice("Price must be a number")
    text = str(value).strip() if isinstance(value, str) else str(value)
    if not _PRICE_TEXT.match(text):
        raise InvalidPrice("Price must be a positive amount with up to two decimal places")
    price = Decimal(text).quantize(Decimal("0.01"))
    if price <= 0:
        raise InvalidPrice("Price must be more than 0")
    if price > MAX_PRICE:
        raise InvalidPrice("Price is too large")
    return price
