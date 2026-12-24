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
create table if not exists categories (
    id uuid primary key,
    organization_id uuid not null references organizations on delete cascade,
    name text not null,
    created_at timestamptz not null default now(),
    unique (organization_id, name)
);
create table if not exists expenses (
    id uuid primary key,
    organization_id uuid not null references organizations on delete cascade,
    owner_sub text not null,
    amount numeric(12, 2) not null check (amount > 0),
    expense_date date not null,
    merchant text not null,
    category_id uuid not null references categories,
    notes text not null default '',
    status text not null default 'draft'
        check (status in ('draft', 'submitted', 'approved', 'rejected')),
    returned_by_sub text,
    returned_at timestamptz,
    returned_reason text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);
create index if not exists expenses_org_owner_idx on expenses (organization_id, owner_sub);
create index if not exists expenses_org_date_idx on expenses (organization_id, expense_date desc);
create table if not exists expense_receipts (
    expense_id uuid primary key references expenses on delete cascade,
    filename text not null,
    content_type text not null,
    size_bytes int not null,
    content bytea not null
);
"""


def ensure_schema() -> None:
    with psycopg.connect(settings.database_url) as conn:
        conn.execute(SCHEMA_SQL)
