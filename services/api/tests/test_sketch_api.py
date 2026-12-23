import io

import pytest
from PIL import Image, ImageDraw

from app.config import settings


def _image(fmt, color):
    img = Image.new("RGB", (80, 60), "white")
    ImageDraw.Draw(img).rectangle((10, 10, 50, 40), fill=color)
    if fmt == "GIF":
        img = img.convert("P")
    buf = io.BytesIO()
    img.save(buf, format=fmt)
    return buf.getvalue()


@pytest.fixture
def auth(make_token):
    return {"Authorization": f"Bearer {make_token()}"}


def test_valid_image_returns_png(client, auth):
    r = client.post("/sketch", content=_image("PNG", "black"), headers=auth)
    assert r.status_code == 200
    assert r.headers["content-type"] == "image/png"
    assert Image.open(io.BytesIO(r.content)).format == "PNG"


def test_requires_token(client):
    assert client.post("/sketch", content=_image("PNG", "black")).status_code == 401


def test_too_large_is_413(client, auth, monkeypatch):
    monkeypatch.setattr(settings, "sketch_max_bytes", 1000)
    r = client.post("/sketch", content=b"x" * 1001, headers=auth)
    assert r.status_code == 413
    assert r.json() == {"code": "too_large"}
    assert r.headers["content-type"] != "image/png"


def test_exactly_at_limit_is_not_too_large(client, auth, monkeypatch):
    data = _image("PNG", "black")
    monkeypatch.setattr(settings, "sketch_max_bytes", len(data))
    assert client.post("/sketch", content=data, headers=auth).status_code == 200


def test_gif_is_415(client, auth):
    r = client.post("/sketch", content=_image("GIF", "black"), headers=auth)
    assert r.status_code == 415
    assert r.json() == {"code": "unsupported_type"}


@pytest.mark.parametrize("body", [b"garbage", b""])
def test_unreadable_is_422(client, auth, body):
    r = client.post("/sketch", content=body, headers=auth)
    assert r.status_code == 422
    assert r.json() == {"code": "unreadable"}
    assert r.headers["content-type"] != "image/png"


def test_nothing_is_kept_between_requests(client, auth):
    first = client.post("/sketch", content=_image("PNG", "black"), headers=auth)
    second = client.post("/sketch", content=_image("PNG", "white"), headers=auth)
    assert first.content != second.content
