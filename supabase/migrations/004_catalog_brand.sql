-- Structured catalog cards + optional brand theme extracted on crawl.
alter table public.shops
  add column if not exists logo_url text,
  add column if not exists brand_font text,
  add column if not exists brand_locked boolean not null default false,
  add column if not exists catalog jsonb not null default '[]'::jsonb,
  add column if not exists catalog_fetched_at timestamptz;
