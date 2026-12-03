-- Shared answer memory: a model reply for an exact prompt (same question, same page passages,
-- same settings), shared by every server instance so a question asked twice costs one model call
-- and comes back in milliseconds. The key covers the whole prompt, so a changed page or setting is
-- a new key and never a stale answer. Server-only: RLS on, no policies.
create table if not exists public.answer_cache (
  key text primary key,
  shop_id text not null,
  question text,
  value text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists answer_cache_shop_idx on public.answer_cache (shop_id);
create index if not exists answer_cache_expires_idx on public.answer_cache (expires_at);
alter table public.answer_cache enable row level security;
