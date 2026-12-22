import importlib.util
from pathlib import Path

import pytest

spec = importlib.util.spec_from_file_location(
    "load_securities", Path(__file__).parent.parent / "scripts" / "load_securities.py"
)
loader = importlib.util.module_from_spec(spec)
spec.loader.exec_module(loader)

HEADER = "ticker,name,security_type,exchange\n"


class FakeDb:
    def __init__(self):
        self.table = {}

    def connect(self):
        return self

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False

    def cursor(self):
        return self

    def executemany(self, sql, rows):
        assert "on conflict (ticker) do update" in sql
        for ticker, name, stype, exchange in rows:
            self.table[ticker] = (name, stype, exchange)


def write(tmp_path, body):
    path = tmp_path / "s.csv"
    path.write_text(HEADER + body, encoding="utf-8")
    return str(path)


def test_loading_twice_yields_the_same_rows(tmp_path):
    path = write(tmp_path, "AAPL,Apple Inc.,common_stock,Nasdaq\nTCEHY,Tencent,common_stock,OTC\n")
    db = FakeDb()
    loader.load(path, db.connect)
    first = dict(db.table)
    loader.load(path, db.connect)
    assert db.table == first
    assert len(db.table) == 2


@pytest.mark.parametrize("row", ["X,X Corp,warrant,NYSE", "X,X Corp,etf,LSE"])
def test_unknown_type_or_exchange_exits_non_zero(tmp_path, row, capsys):
    path = write(tmp_path, row + "\n")
    assert loader.main(["load_securities.py", path]) == 1
    assert "error" in capsys.readouterr().err
