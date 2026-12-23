import re

from app.migrate import MIGRATIONS_DIR, apply_migrations, migration_files


class FakeCursor:
    def __init__(self, applied):
        self.applied = set(applied)
        self.executed = []
        self._rows = []

    def execute(self, sql, params=None):
        self.executed.append((sql, params))
        if sql.strip().lower().startswith("select filename"):
            self._rows = [(f,) for f in sorted(self.applied)]
        elif sql.strip().lower().startswith("insert into schema_migrations"):
            self.applied.add(params[0])

    def fetchall(self):
        return self._rows


def inserts(cur):
    return [p[0] for s, p in cur.executed if s.strip().lower().startswith("insert into")]


def columns_of(table):
    sql = "\n".join(p.read_text() for p in migration_files())
    body = re.search(rf"create table {table}\s*\((.*?)\n\);", sql, re.DOTALL | re.IGNORECASE).group(1)
    return [
        line.split()[0].lower()
        for line in body.splitlines()
        if line.strip() and line.split()[0].lower() not in ("primary", "check", "unique")
    ]


def test_files_are_applied_in_filename_order():
    names = [p.name for p in migration_files()]
    assert names == sorted(names)
    assert all(p.parent == MIGRATIONS_DIR for p in migration_files())


def test_applying_twice_runs_each_file_once():
    cur = FakeCursor(applied=[])
    apply_migrations(cur)
    first = inserts(cur)
    assert first == [p.name for p in migration_files()]
    apply_migrations(cur)
    assert inserts(cur) == first


def test_profile_tables_have_no_approval_gate():
    cols = columns_of("providers")
    assert {"id", "name", "short_description", "photo_url"} <= set(cols)
    assert "approved" not in cols and "status" not in cols
