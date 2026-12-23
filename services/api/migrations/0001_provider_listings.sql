create table providers (
    id uuid primary key default gen_random_uuid(),
    owner_sub text not null unique,
    name text not null
);

-- name/price are what the provider saved; approved_name/approved_price are what
-- customer search reads. They are equal once operations approve the change.
create table provider_services (
    id uuid primary key default gen_random_uuid(),
    provider_id uuid not null references providers (id),
    name text not null,
    price numeric(10, 2) not null check (price > 0),
    approved_name text,
    approved_price numeric(10, 2)
);

create unique index provider_services_provider_name_key
    on provider_services (provider_id, lower(name));

create table provider_postcodes (
    provider_id uuid not null references providers (id),
    code char(4) not null check (code ~ '^[0-9]{4}$'),
    approved boolean not null default false,
    primary key (provider_id, code)
);

-- A snapshot of what was booked. No foreign key to services or postcodes, so
-- changing or removing a listing never touches a booking.
create table bookings (
    id uuid primary key default gen_random_uuid(),
    provider_id uuid not null references providers (id),
    customer_sub text not null,
    service_name text not null,
    price numeric(10, 2) not null,
    postcode text not null
);
