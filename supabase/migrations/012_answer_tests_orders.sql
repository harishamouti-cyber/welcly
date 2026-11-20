-- Answer tests: owner-saved questions re-run after every resync.
-- Order status: opt-in Shopify Admin lookup; the token lives in its own
-- table with RLS on and no policies, so only the service role can read it.
-- Safe to run more than once.

create table if not exists public.answer_tests (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  question text not null check (char_length(question) between 3 and 300),
  expect text not null default '' check (char_length(expect) <= 200),
  expect_unknown boolean not null default false,
  last_status text check (last_status in ('pass', 'fail')),
  last_answer text,
  last_run_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists answer_tests_shop_idx on public.answer_tests(shop_id, created_at);
alter table public.answer_tests enable row level security;

alter table public.shops
  add column if not exists order_lookup_enabled boolean not null default false,
  add column if not exists shopify_domain text;

create table if not exists public.shop_secrets (
  shop_id uuid primary key references public.shops(id) on delete cascade,
  shopify_admin_token_enc text,
  updated_at timestamptz not null default now()
);
alter table public.shop_secrets enable row level security;
revoke all on public.shop_secrets from anon, authenticated;
