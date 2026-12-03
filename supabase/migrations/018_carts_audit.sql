-- Abandoned-cart follow-up and the owner activity log. Additive only.

-- The cart of a shopper who chatted and agreed to be contacted (titles, quantities, total), when
-- it was last seen, when the one follow-up email went, and when they bought (no email then).
alter table public.shop_conversations add column if not exists cart jsonb;
alter table public.shop_conversations add column if not exists cart_at timestamptz;
alter table public.shop_conversations add column if not exists cart_reminded_at timestamptz;
alter table public.shop_conversations add column if not exists converted_at timestamptz;
create index if not exists shop_conversations_cart_idx
  on public.shop_conversations (cart_at)
  where cart is not null and cart_reminded_at is null and converted_at is null;

-- Who changed what, for owners and their team. Server-only: RLS on, no policies.
create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  actor_id uuid,
  actor_email text,
  action text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists audit_log_shop_idx on public.audit_log (shop_id, created_at desc);
alter table public.audit_log enable row level security;
