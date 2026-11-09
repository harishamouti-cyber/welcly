-- Apply once in the Supabase SQL editor. All service-role calls stay on the server.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  created_at timestamptz not null default now()
);
create table if not exists public.shops (
  id uuid primary key default gen_random_uuid(), slug text not null unique,
  name text not null, site_url text not null, greeting text not null,
  unknown_reply text not null, brand_color text not null default '#3C5946',
  visits_enabled boolean not null default false,
  notify_email text, owner_id uuid references auth.users(id) on delete cascade,
  claim_hash text, created_at timestamptz not null default now(),
  message_count integer not null default 0,
  message_period text not null default to_char(now() at time zone 'UTC','YYYY-MM')
);
create table if not exists public.pages (
  id uuid primary key default gen_random_uuid(), shop_id uuid not null references public.shops(id) on delete cascade,
  url text not null, title text not null, text text not null, fetched_at timestamptz not null default now(),
  unique(shop_id,url)
);
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(), shop_id uuid not null references public.shops(id) on delete cascade,
  role text not null check(role in ('user','assistant')), content text not null,
  created_at timestamptz not null default now()
);
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(), shop_id uuid not null references public.shops(id) on delete cascade,
  email text not null, note text not null default '',
  kind text not null default 'email' check(kind in ('email','visit')),
  created_at timestamptz not null default now(),
  notification_status text not null default 'pending' check(notification_status in ('pending','sent','failed','unconfigured'))
);
create table if not exists public.rate_limits (
  key text primary key, hits integer not null, expires_at timestamptz not null
);
create index if not exists pages_shop_idx on public.pages(shop_id);
create index if not exists messages_shop_idx on public.messages(shop_id,created_at);
create index if not exists leads_shop_idx on public.leads(shop_id,created_at desc);
create index if not exists rate_expiry_idx on public.rate_limits(expires_at);

alter table public.profiles enable row level security;
alter table public.shops enable row level security;
alter table public.pages enable row level security;
alter table public.messages enable row level security;
alter table public.leads enable row level security;
alter table public.rate_limits enable row level security;
create policy "Own profile" on public.profiles for select to authenticated using(id=auth.uid());
create policy "Own shops" on public.shops for select to authenticated using(owner_id=auth.uid());
create policy "Own pages" on public.pages for select to authenticated using(exists(select 1 from public.shops where shops.id=pages.shop_id and shops.owner_id=auth.uid()));
create policy "Own messages" on public.messages for select to authenticated using(exists(select 1 from public.shops where shops.id=messages.shop_id and shops.owner_id=auth.uid()));
create policy "Own leads" on public.leads for select to authenticated using(exists(select 1 from public.shops where shops.id=leads.shop_id and shops.owner_id=auth.uid()));
-- No anonymous policies and no client write policies. Public chat uses validated API routes.

create or replace function public.create_clerk(shop_data jsonb,page_data jsonb)
returns void language plpgsql set search_path=public as $$
begin
  insert into public.shops select * from jsonb_populate_record(null::public.shops,shop_data);
  insert into public.pages select * from jsonb_populate_recordset(null::public.pages,page_data);
end; $$;
create or replace function public.consume_rate_limit(bucket_key text,max_hits integer,window_seconds integer)
returns boolean language plpgsql set search_path=public as $$
declare result integer;
begin
  delete from public.rate_limits where expires_at<now();
  insert into public.rate_limits(key,hits,expires_at) values(bucket_key,1,now()+make_interval(secs=>window_seconds))
  on conflict(key) do update set hits=public.rate_limits.hits+1 returning hits into result;
  return result<=max_hits;
end; $$;
create or replace function public.consume_shop_message(target_shop uuid,max_messages integer)
returns boolean language plpgsql set search_path=public as $$
declare changed integer; period text:=to_char(now() at time zone 'UTC','YYYY-MM');
begin
  update public.shops set message_count=case when message_period=period then message_count+1 else 1 end,message_period=period
  where id=target_shop and (message_period<>period or message_count<max_messages);
  get diagnostics changed=row_count;
  return changed=1;
end; $$;
revoke all on function public.create_clerk(jsonb,jsonb) from public,anon,authenticated;
revoke all on function public.consume_rate_limit(text,integer,integer) from public,anon,authenticated;
revoke all on function public.consume_shop_message(uuid,integer) from public,anon,authenticated;
grant execute on function public.create_clerk(jsonb,jsonb) to service_role;
grant execute on function public.consume_rate_limit(text,integer,integer) to service_role;
grant execute on function public.consume_shop_message(uuid,integer) to service_role;

insert into public.shops(id,slug,name,site_url,greeting,unknown_reply)
values('00000000-0000-4000-8000-000000000001','the-stillroom','The Stillroom','https://stillroom.example','Hello, welcome to The Stillroom. What can I help you find?','I don’t know from our website. Leave your email and the shop can follow up.')
on conflict(id) do nothing;
