-- Track which questions the clerk could not answer, for the dashboard inbox.
alter table public.messages
  add column if not exists unknown boolean not null default false;

-- Fast lookup of a shop's unanswered questions, newest first.
create index if not exists messages_unanswered_idx
  on public.messages(shop_id, created_at desc)
  where unknown and role = 'user';
