from tests.conftest import auth

MB10 = 10 * 1024 * 1024
PDF = b"%PDF-1.4 receipt"
PNG = b"\x89PNG\r\n\x1a\n" + b"0" * 20


def test_receipt_of_exactly_10mb_is_attached(ctx):
    eid = ctx.create()["id"]
    body = b"%PDF-" + b"0" * (MB10 - 5)
    assert ctx.upload(eid, body).status_code == 201
    assert ctx.get(eid).json()["receipt"]["size_bytes"] == MB10


def test_png_of_exactly_10mb_is_attached(ctx):
    eid = ctx.create()["id"]
    body = PNG + b"0" * (MB10 - len(PNG))
    assert ctx.upload(eid, body, "image/png", "t.png").status_code == 201
    assert ctx.get(eid).json()["receipt"]["size_bytes"] == MB10


def test_receipt_over_10mb_is_refused_and_not_attached(ctx):
    eid = ctx.create()["id"]
    r = ctx.upload(eid, b"%PDF-" + b"0" * (MB10 - 4))
    assert r.status_code == 413
    assert ctx.get(eid).json()["receipt"] is None
    assert ctx.client.get(f"{ctx.url}/{eid}/receipt", headers=auth("m1")).status_code == 404


def test_receipt_of_wrong_type_is_refused_and_not_attached(ctx):
    eid = ctx.create()["id"]
    docx = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    assert ctx.upload(eid, b"PK\x03\x04", docx, "n.docx").status_code == 415
    assert ctx.upload(eid, b"not a pdf at all").status_code == 415
    assert ctx.get(eid).json()["receipt"] is None
    assert ctx.client.get(f"{ctx.url}/{eid}/receipt", headers=auth("m1")).status_code == 404


def test_second_receipt_is_refused_and_first_is_kept(ctx):
    eid = ctx.create()["id"]
    assert ctx.upload(eid, PDF + b" one", filename="first.pdf").status_code == 201
    assert ctx.upload(eid, PDF + b" two", filename="second.pdf").status_code == 409
    got = ctx.get(eid).json()
    assert got["receipt"]["filename"] == "first.pdf"
    r = ctx.client.get(f"{ctx.url}/{eid}/receipt", headers=auth("m1"))
    assert r.content == PDF + b" one"


def test_receipt_is_served_with_its_expense(ctx):
    eid = ctx.create()["id"]
    ctx.upload(eid, PDF)
    r = ctx.client.get(f"{ctx.url}/{eid}/receipt", headers=auth("m1"))
    assert r.headers["content-type"] == "application/pdf"
    assert r.headers["x-content-type-options"] == "nosniff"
    assert r.content == PDF
    assert ctx.client.get(f"{ctx.url}/{eid}/receipt", headers=auth("m2")).status_code == 404
    ctx.expenses.set_status(eid, "approved")
    assert ctx.client.get(f"{ctx.url}/{eid}/receipt", headers=auth("m1")).content == PDF


def test_receipt_cannot_be_attached_to_locked_expense(ctx):
    eid = ctx.create()["id"]
    ctx.expenses.set_status(eid, "submitted")
    assert ctx.upload(eid, PDF).status_code == 409
    assert ctx.get(eid).json()["receipt"] is None


def test_other_member_cannot_attach_receipt(ctx):
    eid = ctx.create("m1")["id"]
    assert ctx.upload(eid, PDF, sub="m2").status_code == 403


def test_receipt_can_be_removed_then_replaced(ctx):
    eid = ctx.create()["id"]
    ctx.upload(eid, PDF, filename="first.pdf")
    assert ctx.client.delete(f"{ctx.url}/{eid}/receipt", headers=auth("m1")).status_code == 204
    assert ctx.get(eid).json()["receipt"] is None
    assert ctx.upload(eid, PNG, "image/png", "second.png").status_code == 201
    assert ctx.get(eid).json()["receipt"]["filename"] == "second.png"
