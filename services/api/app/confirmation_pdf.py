from datetime import date, datetime

from pydantic import BaseModel


class ConfirmationView(BaseModel):
    receipt_number: str
    client_name: str
    policy_number: str
    amount_cents: int
    currency: str
    paid_date: date
    method: str
    transaction_reference: str
    status: str
    issued_at: datetime


def _escape(text: str) -> str:
    text = text.encode("latin-1", "replace").decode("latin-1")
    return text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def render_confirmation_pdf(confirmation: ConfirmationView) -> bytes:
    lines = [
        "Payment confirmation",
        f"Receipt number: {confirmation.receipt_number}",
        f"Client: {confirmation.client_name}",
        f"Policy: {confirmation.policy_number}",
        f"Amount: {confirmation.amount_cents / 100:.2f} {confirmation.currency}",
        f"Date: {confirmation.paid_date.isoformat()}",
        f"Method: {confirmation.method}",
        f"Transaction reference: {confirmation.transaction_reference}",
        f"Status: {confirmation.status}",
        f"Issued: {confirmation.issued_at.isoformat()}",
    ]
    text = ["BT", "/F1 14 Tf", "20 TL", "72 760 Td"]
    text += [f"({_escape(line)}) Tj T*" for line in lines]
    text.append("ET")
    stream = "\n".join(text).encode("latin-1")
    objects = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        (
            b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
            b"/Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>"
        ),
        b"<< /Length %d >>\nstream\n" % len(stream) + stream + b"\nendstream",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ]
    out = bytearray(b"%PDF-1.4\n")
    offsets = []
    for number, body in enumerate(objects, start=1):
        offsets.append(len(out))
        out += b"%d 0 obj\n" % number + body + b"\nendobj\n"
    xref = len(out)
    out += b"xref\n0 %d\n0000000000 65535 f \n" % (len(objects) + 1)
    for offset in offsets:
        out += b"%010d 00000 n \n" % offset
    out += b"trailer\n<< /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n" % (
        len(objects) + 1,
        xref,
    )
    return bytes(out)
