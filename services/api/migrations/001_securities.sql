create table if not exists securities (
    id bigserial primary key,
    ticker text not null,
    name text not null,
    security_type text not null check (security_type in ('common_stock', 'etf', 'preferred', 'other')),
    exchange text not null check (exchange in ('NYSE', 'Nasdaq', 'OTC', 'other')),
    unique (ticker)
);

create index if not exists securities_ticker_prefix_idx on securities (lower(ticker) text_pattern_ops);
create index if not exists securities_name_idx on securities (lower(name));
