-- Owner API keys, outbound webhooks, crawl excludes, voice, and answer ratings.

alter table public.shops
  add column if not exists instructions text not null default '',
  add column if not exists excluded_paths text[] not null default '{}',
  add column if not exists webhook_url text,
  add column if not exists webhook_secret text,
  add column if not exists api_key_hash text,
  add column if not exists api_key_prefix text;

create unique index if not exists shops_api_key_hash_idx
  on public.shops (api_key_hash)
  where api_key_hash is not null;

create table if not exists public.message_feedback (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  message_id uuid,
  conversation_id uuid,
  helpful boolean not null,
  created_at timestamptz not null default now()
);
create index if not exists message_feedback_shop_idx
  on public.message_feedback (shop_id, created_at desc);
alter table public.message_feedback enable row level security;

drop policy if exists "Own feedback" on public.message_feedback;
create policy "Own feedback" on public.message_feedback
  for select to authenticated
  using (
    exists (
      select 1 from public.shops
      where shops.id = message_feedback.shop_id
        and shops.owner_id = auth.uid()
    )
  );

-- populate_record does not apply column defaults, so new NOT NULL columns
-- must be present in the merged shop json.
create or replace function public.create_clerk(shop_data jsonb, page_data jsonb)
returns void
language plpgsql
set search_path to 'public'
as $function$
begin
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
      'instructions', ''
    ) || coalesce(shop_data, '{}'::jsonb)
  );
  insert into public.pages
  select * from jsonb_populate_recordset(
    null::public.pages,
    coalesce(page_data, '[]'::jsonb)
  );
end;
$function$;
