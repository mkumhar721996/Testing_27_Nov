import importlib.util
from pathlib import Path

import pytest

SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "load_securities.py"
spec = importlib.util.spec_from_file_location("load_securities", SCRIPT)
load_securities = importlib.util.module_from_spec(spec)
spec.loader.exec_module(load_securities)

HEADER = "ticker,name,security_type,exchange\n"


class FakeConnection:
    """Applies the upsert to a dict keyed by ticker, like `on conflict (ticker) do update`."""

    def __init__(self):
        self.table = {}
        self.committed = False

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False

    def execute(self, sql, params):
        assert "on conflict (ticker) do update" in sql
        self.table[params[0]] = tuple(params)

    def commit(self):
        self.committed = True


def write(tmp_path, body):
    path = tmp_path / "securities.csv"
    path.write_text(HEADER + body)
    return path


def test_loading_twice_yields_the_same_rows(tmp_path):
    path = write(tmp_path, "AAPL,Apple Inc.,common_stock,Nasdaq\nTCEHY,Tencent,common_stock,OTC\n")
    conn = FakeConnection()
    load_securities.load(path, conn)
    first = dict(conn.table)
    load_securities.load(path, conn)
    assert conn.table == first
    assert len(first) == 2
    assert conn.committed


@pytest.mark.parametrize(
    "row",
    ["AAPL,Apple,warrant,Nasdaq", "AAPL,Apple,common_stock,LSE"],
)
def test_unknown_type_or_exchange_exits_non_zero(tmp_path, row):
    path = write(tmp_path, row + "\n")
    with pytest.raises(SystemExit) as exc:
        load_securities.main([str(path)], connect=lambda: FakeConnection())
    assert exc.value.code != 0
