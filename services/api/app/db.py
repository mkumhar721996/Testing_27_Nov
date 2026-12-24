import psycopg

from app.config import settings

SCHEMA_SQL = """
create table if not exists organizations (
    id uuid primary key,
    name text not null,
    currency char(3) not null,
    created_at timestamptz not null default now()
);
create table if not exists organization_members (
    organization_id uuid not null references organizations on delete cascade,
    user_sub text not null,
    role text not null check (role in ('admin', 'member')),
    primary key (organization_id, user_sub)
);
create index if not exists organization_members_user_sub_idx
    on organization_members (user_sub);
"""


def ensure_schema() -> None:
    with psycopg.connect(settings.database_url) as conn:
        conn.execute(SCHEMA_SQL)
