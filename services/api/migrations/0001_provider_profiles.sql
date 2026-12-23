create table providers (
    id uuid primary key default gen_random_uuid(),
    name text not null,
    short_description text,
    photo_url text
);

create table provider_services (
    id uuid primary key default gen_random_uuid(),
    provider_id uuid not null references providers (id) on delete cascade,
    name text not null,
    price_cents integer not null check (price_cents >= 0),
    currency char(3) not null default 'AUD'
);
create index provider_services_provider_id_idx on provider_services (provider_id);

create table provider_postcodes (
    provider_id uuid not null references providers (id) on delete cascade,
    postcode text not null,
    primary key (provider_id, postcode)
);
create index provider_postcodes_provider_id_idx on provider_postcodes (provider_id);

create table provider_reviews (
    id uuid primary key default gen_random_uuid(),
    provider_id uuid not null references providers (id) on delete cascade,
    rating smallint not null check (rating between 1 and 5)
);
create index provider_reviews_provider_id_idx on provider_reviews (provider_id);
