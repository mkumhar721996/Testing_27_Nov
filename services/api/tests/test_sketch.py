import io
import os
import struct
import zlib

import pytest
from PIL import Image

from app.sketch import MAX_BYTES, SketchError, make_sketch

MB = 1024 * 1024


def _gradient(size=(120, 90)):
    img = Image.new("RGB", size)
    w, h = size
    img.putdata([(x * 255 // w, y * 255 // h, 128) for y in range(h) for x in range(w)])
    for x in range(30, 80):
        for y in range(20, 60):
            img.putpixel((x, y), (0, 0, 0))
    return img


def _image_bytes(fmt, size=(120, 90)):
    img = _gradient(size)
    if fmt == "GIF":
        img = img.convert("P")
    buf = io.BytesIO()
    img.save(buf, format=fmt)
    return buf.getvalue()


def _padded_png(total):
    """A valid PNG followed by a trailing ancillary chunk, exactly `total` bytes long."""
    base = _image_bytes("PNG")
    pad = total - len(base) - 12
    body = b"tEXt" + b"k\x00" + b"x" * (pad - 2)
    chunk = struct.pack(">I", pad) + body + struct.pack(">I", zlib.crc32(body))
    out = base + chunk
    assert len(out) == total
    return out


@pytest.mark.parametrize("fmt", ["PNG", "JPEG", "WEBP"])
def test_sketch_returned_as_png_for_each_format(fmt):
    data = _image_bytes(fmt)
    out = make_sketch(data)
    img = Image.open(io.BytesIO(out))
    assert img.format == "PNG"
    assert img.size == (120, 90)
    assert out != data
    grey = img.convert("L")
    assert grey.getextrema()[0] < 80 and grey.histogram()[255] > 0


@pytest.mark.parametrize("size", [1 * MB, 10 * MB])
def test_images_up_to_ten_mb_succeed(size):
    out = make_sketch(_padded_png(size))
    assert Image.open(io.BytesIO(out)).format == "PNG"


def test_ten_and_a_half_mb_is_too_large():
    data = _padded_png(10 * MB + MB // 2)
    with pytest.raises(SketchError) as e:
        make_sketch(data)
    assert e.value.code == "too_large"


def test_limit_is_ten_mib():
    assert MAX_BYTES == 10 * MB


def test_gif_is_unsupported():
    with pytest.raises(SketchError) as e:
        make_sketch(_image_bytes("GIF"))
    assert e.value.code == "unsupported_type"


@pytest.mark.parametrize("fmt", ["PNG", "JPEG", "WEBP"])
def test_truncated_image_is_unreadable(fmt):
    data = _image_bytes(fmt)
    with pytest.raises(SketchError) as e:
        make_sketch(data[: len(data) // 2])
    assert e.value.code == "unreadable"


def test_png_signature_with_random_bytes_is_unreadable():
    with pytest.raises(SketchError) as e:
        make_sketch(b"\x89PNG\r\n\x1a\n" + os.urandom(200))
    assert e.value.code == "unreadable"


def test_empty_is_unreadable():
    with pytest.raises(SketchError) as e:
        make_sketch(b"")
    assert e.value.code == "unreadable"


def test_too_many_pixels_is_unreadable():
    data = _image_bytes("PNG", size=(300, 200))
    with pytest.raises(SketchError) as e:
        make_sketch(data, max_pixels=1000)
    assert e.value.code == "unreadable"
