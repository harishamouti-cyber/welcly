-- Allowlist, cron idempotency, owner-read policies, hot-query indexes.

alter table public.shops
  add column if not exists allowed_domains text[] not null default '{}';

create table if not exists public.cron_runs (
  job text not null,
  bucket text not null,
  ran_at timestamptz not null default now(),
  primary key (job, bucket)
);
alter table public.cron_runs enable row level security;

-- Owner (and accepted members) can read their own rows. Writes stay on the service role.
drop policy if exists "Own conversations" on public.shop_conversations;
create policy "Own conversations" on public.shop_conversations
  for select to authenticated
  using (
    exists (
      select 1 from public.shops
      where shops.id = shop_conversations.shop_id
        and (
          shops.owner_id = auth.uid()
          or exists (
            select 1 from public.shop_members
            where shop_members.shop_id = shops.id
              and shop_members.user_id = auth.uid()
          )
        )
    )
  );

drop policy if exists "Own knowledge" on public.knowledge_docs;
create policy "Own knowledge" on public.knowledge_docs
  for select to authenticated
  using (
    exists (
      select 1 from public.shops
      where shops.id = knowledge_docs.shop_id
        and shops.owner_id = auth.uid()
    )
  );

drop policy if exists "Own members" on public.shop_members;
create policy "Own members" on public.shop_members
  for select to authenticated
  using (
    exists (
      select 1 from public.shops
      where shops.id = shop_members.shop_id
        and shops.owner_id = auth.uid()
    )
    or user_id = auth.uid()
  );

create index if not exists messages_shop_created_idx
  on public.messages (shop_id, created_at desc);
create index if not exists leads_shop_created_idx
  on public.leads (shop_id, created_at desc);
create index if not exists shops_owner_idx
  on public.shops (owner_id);
create index if not exists shops_message_period_idx
  on public.shops (message_period);
