-- Welcly is a chatbot builder. Each row in public.shops is one chatbot.
-- One owner (the shop) can have several chatbots within plan limits.
--
-- Safe to run more than once. Keeps all data, RLS and existing policies.
-- Old names stay as thin aliases so a running deploy keeps working while
-- the new code rolls out. A later migration can drop them.

-- 1. Chatbot settings ------------------------------------------------------
alter table public.shops
  add column if not exists bot_name text not null default 'Mae',
  add column if not exists tone text not null default 'friendly',
  add column if not exists leads_enabled boolean not null default true,
  add column if not exists booking_enabled boolean not null default true,
  add column if not exists languages text[] not null default '{}';

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'shops_tone_check'
  ) then
    alter table public.shops
      add constraint shops_tone_check
      check (tone in ('friendly', 'professional', 'playful', 'concise'));
  end if;
end $$;

-- 2. Chatbot naming in the database ---------------------------------------
-- Read-only view with chatbot naming. security_invoker keeps the RLS
-- policies of public.shops ("Own shops") in force for whoever queries it.
create or replace view public.chatbots
with (security_invoker = true) as
  select * from public.shops;

revoke all on public.chatbots from anon;
grant select on public.chatbots to authenticated, service_role;

-- 3. Account usage: one monthly message pool per owner --------------------
create table if not exists public.account_usage (
  owner_id uuid not null references auth.users(id) on delete cascade,
  period text not null,
  message_count integer not null default 0,
  primary key (owner_id, period)
);
alter table public.account_usage enable row level security;

drop policy if exists "Own usage" on public.account_usage;
create policy "Own usage" on public.account_usage
  for select to authenticated
  using (owner_id = auth.uid());

-- Atomic: counts one message against the owner's pool and the chatbot row.
create or replace function public.consume_account_message(
  target_owner uuid,
  target_chatbot uuid,
  max_messages integer
)
returns boolean
language plpgsql
set search_path = public
as $$
declare
  changed integer;
  current_period text := to_char(now() at time zone 'UTC', 'YYYY-MM');
begin
  insert into public.account_usage(owner_id, period, message_count)
  values (target_owner, current_period, 0)
  on conflict (owner_id, period) do nothing;

  update public.account_usage
  set message_count = message_count + 1
  where owner_id = target_owner
    and period = current_period
    and message_count < max_messages;
  get diagnostics changed = row_count;

  if changed = 1 then
    update public.shops
    set message_count = case when message_period = current_period then message_count + 1 else 1 end,
        message_period = current_period
    where id = target_chatbot;
  end if;
  return changed = 1;
end;
$$;

revoke all on function public.consume_account_message(uuid, uuid, integer) from public, anon, authenticated;
grant execute on function public.consume_account_message(uuid, uuid, integer) to service_role;

-- 4. create_clerk -> create_chatbot ---------------------------------------
-- max_chatbots: when set and the chatbot has an owner, refuse to go over it.
-- An advisory lock per owner stops two parallel creates both slipping in.
create or replace function public.create_chatbot(
  shop_data jsonb,
  page_data jsonb,
  max_chatbots integer default null
)
returns void
language plpgsql
set search_path to 'public'
as $function$
declare
  owner uuid := nullif(shop_data->>'owner_id', '')::uuid;
  existing integer;
begin
  if owner is not null and max_chatbots is not null then
    perform pg_advisory_xact_lock(hashtext('welcly-chatbots:' || owner::text));
    select count(*) into existing from public.shops where owner_id = owner;
    if existing >= max_chatbots then
      raise exception 'chatbot_limit_reached' using errcode = 'P0001';
    end if;
  end if;

  insert into public.shops
  select * from jsonb_populate_record(
    null::public.shops,
    jsonb_build_object(
      'resync_interval', 'off',
      'starter_questions', '[]'::jsonb,
      'launcher_position', 'right',
      'show_powered_by', true,
      'auto_language', true,
      'plan', 'draft',
      'plan_status', 'inactive',
      'allowed_domains', '[]'::jsonb,
      'excluded_paths', '[]'::jsonb,
      'instructions', '',
      'bot_name', 'Mae',
      'tone', 'friendly',
      'leads_enabled', true,
      'booking_enabled', true,
      'languages', '[]'::jsonb
    ) || coalesce(shop_data, '{}'::jsonb)
  );
  insert into public.pages
  select * from jsonb_populate_recordset(
    null::public.pages,
    coalesce(page_data, '[]'::jsonb)
  );
end;
$function$;

revoke all on function public.create_chatbot(jsonb, jsonb, integer) from public, anon, authenticated;
grant execute on function public.create_chatbot(jsonb, jsonb, integer) to service_role;

-- Old name kept as an alias during the rollout. No plan check, same as before.
create or replace function public.create_clerk(shop_data jsonb, page_data jsonb)
returns void
language sql
set search_path to 'public'
as $$
  select public.create_chatbot(shop_data, page_data, null);
$$;

revoke all on function public.create_clerk(jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.create_clerk(jsonb, jsonb) to service_role;

-- 5. Backfill: every chatbot of an owner shares the owner's best plan -----
update public.shops s
set plan = 'pro', plan_status = 'active'
where s.owner_id is not null
  and s.plan is distinct from 'pro'
  and exists (
    select 1 from public.shops p
    where p.owner_id = s.owner_id
      and p.plan = 'pro'
      and p.plan_status = 'active'
  );

-- Seed this month's pool from existing per-chatbot counters.
insert into public.account_usage(owner_id, period, message_count)
select owner_id, message_period, sum(message_count)::integer
from public.shops
where owner_id is not null
group by owner_id, message_period
on conflict (owner_id, period) do nothing;

create index if not exists shops_owner_created_idx
  on public.shops (owner_id, created_at desc);
