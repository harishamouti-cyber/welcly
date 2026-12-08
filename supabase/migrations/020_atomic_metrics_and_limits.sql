-- Atomic per-shop daily counters (product clicks, add-to-carts, offer events, MCP tool calls).
-- Replaces read-modify-write JSON mutations on shops.setup so concurrent traffic never drops counts.
-- Server-only via service role: RLS enabled, no public policies.
create table if not exists public.shop_daily_metrics (
  shop_id uuid not null references public.shops(id) on delete cascade,
  day date not null default (now() at time zone 'utc')::date,
  metric text not null,
  count bigint not null default 0,
  amount_cents bigint not null default 0,
  updated_at timestamptz not null default now(),
  primary key (shop_id, day, metric)
);

create index if not exists shop_daily_metrics_lookup_idx
  on public.shop_daily_metrics (shop_id, metric, day desc);

alter table public.shop_daily_metrics enable row level security;

create or replace function public.increment_shop_metric(
  target_shop uuid,
  metric_name text,
  delta bigint default 1,
  delta_cents bigint default 0
)
returns table (count bigint, amount_cents bigint)
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
  insert into public.shop_daily_metrics (shop_id, day, metric, count, amount_cents, updated_at)
  values (
    target_shop,
    (now() at time zone 'utc')::date,
    metric_name,
    greatest(delta, 0),
    greatest(delta_cents, 0),
    now()
  )
  on conflict (shop_id, day, metric)
  do update set
    count = public.shop_daily_metrics.count + excluded.count,
    amount_cents = public.shop_daily_metrics.amount_cents + excluded.amount_cents,
    updated_at = now()
  returning public.shop_daily_metrics.count, public.shop_daily_metrics.amount_cents;
end;
$$;

revoke all on function public.increment_shop_metric(uuid, text, bigint, bigint) from public, anon, authenticated;
grant execute on function public.increment_shop_metric(uuid, text, bigint, bigint) to service_role;
