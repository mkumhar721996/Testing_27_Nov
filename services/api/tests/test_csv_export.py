from datetime import date
from decimal import Decimal

from app.expenses.csv_export import csv_chunks
from app.expenses.models import ExpenseOut


def make(i: int) -> ExpenseOut:
    return ExpenseOut(
        id=str(i),
        organization_id="o",
        owner_sub="u",
        date=date(2026, 1, 1),
        merchant=f"M{i}",
        category="Meals",
        amount=Decimal("1.50"),
        notes="",
        status="draft",
    )


def test_csv_chunks_streams_in_batches():
    pulled = 0

    def rows():
        nonlocal pulled
        for i in range(1200):
            pulled += 1
            yield make(i)

    gen = csv_chunks(rows(), "GBP")
    assert pulled == 0  # nothing is read until the response is consumed
    first = next(gen)
    assert pulled < 1200  # the first chunk is produced before all rows are read
    assert first.startswith(b"\xef\xbb\xbfDate,Merchant")
    assert len(list(gen)) + 1 > 1
