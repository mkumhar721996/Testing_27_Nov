from decimal import Decimal

import pytest

from app.catalog.pricing import InvalidPrice, parse_price


@pytest.mark.parametrize(
    "raw,expected",
    [
        ("90", "90.00"),
        ("89.5", "89.50"),
        ("89.50", "89.50"),
        (".5", "0.50"),
        (89.5, "89.50"),
        (1, "1.00"),
    ],
)
def test_valid_prices_are_accepted(raw, expected):
    assert parse_price(raw) == Decimal(expected)


@pytest.mark.parametrize(
    "raw",
    [
        0,
        "0",
        "0.00",
        -1,
        "-5",
        "abc",
        "",
        "1e2",
        None,
        True,
        "89.505",
        89.505,
        "12.999",
        "100000000",
    ],
)
def test_zero_negative_non_numeric_too_precise_or_too_large_are_rejected(raw):
    with pytest.raises(InvalidPrice):
        parse_price(raw)
