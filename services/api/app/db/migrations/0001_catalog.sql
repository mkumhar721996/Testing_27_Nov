create table if not exists categories (
    id serial primary key,
    slug text not null unique,
    name text not null,
    description text not null default ''
);

create table if not exists providers (
    id serial primary key,
    name text not null,
    rating_avg numeric(2, 1),
    review_count int not null default 0
);
create unique index if not exists providers_name_key on providers (name);

create table if not exists provider_services (
    provider_id int not null references providers (id) on delete cascade,
    category_id int not null references categories (id),
    price_cents int not null,
    unit text not null default 'hour',
    primary key (provider_id, category_id)
);
create index if not exists provider_services_category_idx
    on provider_services (category_id, provider_id);

create table if not exists provider_postcodes (
    provider_id int not null references providers (id) on delete cascade,
    postcode text not null,
    primary key (provider_id, postcode)
);
create index if not exists provider_postcodes_postcode_idx
    on provider_postcodes (postcode, provider_id);

insert into categories (slug, name, description) values
    ('cleaning', 'Cleaning', 'Home, office and end-of-lease cleans'),
    ('plumbing', 'Plumbing', 'Leaks, blocked drains, hot water'),
    ('electrical', 'Electrical', 'Wiring, lighting, safety checks'),
    ('gardening', 'Gardening', 'Mowing, pruning, landscaping')
on conflict do nothing;
