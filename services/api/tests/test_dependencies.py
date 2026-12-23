from importlib.metadata import version
from pathlib import Path
import tomllib


def test_pillow_is_13_x():
    major, minor, *_ = (int(p) for p in version("pillow").split(".")[:3])
    assert (major, minor) >= (13, 0)
    assert major == 13


def test_pillow_constraint_is_bounded_to_13_x():
    pyproject = Path(__file__).parents[1] / "pyproject.toml"
    deps = tomllib.loads(pyproject.read_text())["project"]["dependencies"]
    assert "pillow>=13.0.0,<14" in deps
