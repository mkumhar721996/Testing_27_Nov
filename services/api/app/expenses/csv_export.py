import csv
import io
from collections.abc import Iterable, Iterator

from app.expenses.models import ExpenseOut

HEADER = ["Date", "Merchant", "Category", "Amount", "Currency", "Status", "Notes"]
BATCH_ROWS = 500
_BOM = b"\xef\xbb\xbf"
_FORMULA_STARTS = ("=", "+", "-", "@", "\t", "\r")


def _safe(cell: str) -> str:
    """Stops a spreadsheet from running a user-entered cell as a formula."""
    return "'" + cell if cell.startswith(_FORMULA_STARTS) else cell


def csv_chunks(rows: Iterable[ExpenseOut], currency: str) -> Iterator[bytes]:
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(HEADER)
    pending = 0

    def flush(prefix: bytes = b"") -> bytes:
        chunk = prefix + buffer.getvalue().encode("utf-8")
        buffer.seek(0)
        buffer.truncate()
        return chunk

    first = True
    for e in rows:
        writer.writerow(
            [
                e.date.isoformat(),
                _safe(e.merchant),
                _safe(e.category),
                f"{e.amount:.2f}",
                currency,
                e.status,
                _safe(e.notes),
            ]
        )
        pending += 1
        if pending >= BATCH_ROWS:
            yield flush(_BOM if first else b"")
            first = False
            pending = 0
    if pending or first:
        yield flush(_BOM if first else b"")
