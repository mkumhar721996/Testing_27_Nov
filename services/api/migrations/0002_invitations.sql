-- Invitations to an organization. `organizations` and `memberships(org_id, user_sub, role)`
-- are created by STORY-082 and must exist before this runs.
-- "Pending" is decided in code (accepted_at is null and now < created_at + 7 days), so there is
-- no unique index on (org_id, email): an expired invitation must not block a new one.

create table users (
    sub text primary key,
    email text not null
);

create index users_email_idx on users (email);

create table invitations (
    id uuid primary key,
    org_id uuid not null references organizations (id),
    email text not null,
    role text not null check (role in ('admin', 'member')),
    invited_by_sub text not null,
    created_at timestamptz not null default now(),
    accepted_at timestamptz null
);

create index invitations_org_email_idx on invitations (org_id, email);
