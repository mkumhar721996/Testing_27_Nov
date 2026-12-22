create table if not exists customers (
    id uuid primary key,
    user_sub text unique not null,
    name text not null
);

create table if not exists policies (
    id uuid primary key,
    customer_id uuid not null references customers (id),
    agent_sub text null,
    number text not null,
    status text not null
);

create index if not exists policies_agent_sub_idx on policies (agent_sub);

create table if not exists payments (
    id uuid primary key,
    policy_id uuid not null references policies (id),
    amount_cents bigint not null,
    paid_on date not null,
    status text not null
);
