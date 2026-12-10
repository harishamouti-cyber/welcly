-- Funnel numbers for the founder's /ops page.
-- site_attempts: one row per "paste your site" try, so failed tries (which make no shop) are
-- counted too. Only the host is kept, never the visitor. Service role only (RLS on, no policies).
create table if not exists public.site_attempts (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  host text not null check (char_length(host) <= 255),
  ok boolean not null,
  reason text check (char_length(reason) <= 300),
  ms integer
);
alter table public.site_attempts enable row level security;
create index if not exists site_attempts_created_idx on public.site_attempts (created_at desc);

-- Every step of the funnel for shops made since `since`, in one round trip.
create or replace function public.ops_funnel(since timestamptz)
returns jsonb
language sql
stable
set search_path = public
as $$
  with s as (
    select id, owner_id, plan, plan_status, setup, created_at
    from public.shops where created_at >= since
  ),
  a as (select * from public.site_attempts where created_at >= since)
  select jsonb_build_object(
    'tried', (select count(*) from a),
    'tried_failed', (select count(*) from a where not ok),
    'made', (select count(*) from s),
    'chatted', (select count(*) from s where exists (
      select 1 from public.shop_conversations c where c.shop_id = s.id)),
    'claimed', (select count(*) from s where owner_id is not null),
    'installed', (select count(*) from s where coalesce(setup->>'widget_seen_at', '') <> ''),
    'paying', (select count(*) from s
      where plan is not null and plan not in ('draft', 'free')
        and coalesce(plan_status, '') in ('active', 'trialing')),
    'fail_reasons', coalesce((
      select jsonb_agg(jsonb_build_object('reason', reason, 'n', n) order by n desc)
      from (select coalesce(reason, 'Unknown') reason, count(*) n from a where not ok
            group by 1 order by 2 desc limit 6) r), '[]'::jsonb),
    'recent_failures', coalesce((
      select jsonb_agg(jsonb_build_object('host', host, 'reason', reason, 'at', created_at) order by created_at desc)
      from (select host, reason, created_at from a where not ok order by created_at desc limit 10) f), '[]'::jsonb),
    'median_ms', (select percentile_cont(0.5) within group (order by ms) from a where ok and ms is not null)
  );
$$;
revoke all on function public.ops_funnel(timestamptz) from public, anon, authenticated;
