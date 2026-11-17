-- Shop chatbot builder: bookings, lead phone, sync timestamp, hours.
-- New tables are owner-readable via RLS. Writes stay on the service role
-- (same pattern as pages, chunks, and leads). Each row is scoped by shop_id.

alter table public.leads
  add column if not exists phone text;

alter table public.shops
  add column if not exists last_synced_at timestamptz,
  add column if not exists booking_link text,
  add column if not exists hours_open text,
  add column if not exists hours_close text,
  add column if not exists hours_tz text default 'America/Toronto';

create table if not exists public.booking_services (
  id uuid primary key,
  shop_id uuid not null references public.shops(id) on delete cascade,
  name text not null,
  duration_min integer not null default 30,
  price text,
  created_at timestamptz not null default now()
);
create index if not exists booking_services_shop_idx
  on public.booking_services(shop_id, created_at desc);

create table if not exists public.booking_slots (
  id uuid primary key,
  shop_id uuid not null references public.shops(id) on delete cascade,
  service_id uuid not null references public.booking_services(id) on delete cascade,
  starts_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists booking_slots_shop_idx
  on public.booking_slots(shop_id, starts_at);

create table if not exists public.bookings (
  id uuid primary key,
  shop_id uuid not null references public.shops(id) on delete cascade,
  service_id uuid references public.booking_services(id) on delete set null,
  slot_id uuid references public.booking_slots(id) on delete set null,
  visitor_name text,
  email text not null,
  phone text,
  note text,
  status text not null default 'requested',
  created_at timestamptz not null default now()
);
create index if not exists bookings_shop_idx
  on public.bookings(shop_id, created_at desc);
create unique index if not exists bookings_slot_unique
  on public.bookings(slot_id)
  where slot_id is not null and status <> 'cancelled';

alter table public.booking_services enable row level security;
alter table public.booking_slots enable row level security;
alter table public.bookings enable row level security;

drop policy if exists "Own booking services" on public.booking_services;
create policy "Own booking services" on public.booking_services
  for select to authenticated
  using (exists (
    select 1 from public.shops
    where shops.id = booking_services.shop_id and shops.owner_id = auth.uid()
  ));

drop policy if exists "Own booking slots" on public.booking_slots;
create policy "Own booking slots" on public.booking_slots
  for select to authenticated
  using (exists (
    select 1 from public.shops
    where shops.id = booking_slots.shop_id and shops.owner_id = auth.uid()
  ));

drop policy if exists "Own bookings" on public.bookings;
create policy "Own bookings" on public.bookings
  for select to authenticated
  using (exists (
    select 1 from public.shops
    where shops.id = bookings.shop_id and shops.owner_id = auth.uid()
  ));
