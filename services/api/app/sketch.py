import io

from PIL import Image, ImageFilter, ImageMath, ImageOps

MAX_BYTES = 10 * 1024 * 1024
MAX_PIXELS = 50_000_000
SUPPORTED_FORMATS = {"PNG", "JPEG", "WEBP"}
BLUR_RADIUS = 8


class SketchError(Exception):
    """code is one of "too_large", "unsupported_type", "unreadable"."""

    def __init__(self, code: str):
        super().__init__(code)
        self.code = code


def make_sketch(data: bytes, max_bytes: int = MAX_BYTES, max_pixels: int = MAX_PIXELS) -> bytes:
    if len(data) > max_bytes:
        raise SketchError("too_large")
    try:
        img = Image.open(io.BytesIO(data))
    except Exception as exc:
        raise SketchError("unreadable") from exc
    if img.format not in SUPPORTED_FORMATS:
        raise SketchError("unsupported_type")
    if img.width * img.height > max_pixels:
        raise SketchError("unreadable")
    try:
        img.load()
        img = ImageOps.exif_transpose(img)
    except Exception as exc:
        raise SketchError("unreadable") from exc

    rgba = img.convert("RGBA")
    flat = Image.new("RGBA", rgba.size, "white")
    flat.alpha_composite(rgba)
    grey = flat.convert("L")

    blurred = ImageOps.invert(grey).filter(ImageFilter.GaussianBlur(BLUR_RADIUS))
    # Colour dodge: base * 255 / (255 - blend), where the blend is the blurred inverse.
    divisor = ImageOps.invert(blurred)
    # The result is mode "I"; converting to "L" clips anything above 255 to white.
    sketch = ImageMath.lambda_eval(
        lambda a: a["base"] * 255 / (a["divisor"] + 1), base=grey, divisor=divisor
    ).convert("L")

    out = io.BytesIO()
    sketch.save(out, format="PNG")
    return out.getvalue()
