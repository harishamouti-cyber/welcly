-- Hot filters: missed questions and weekly lead counts.

create index if not exists messages_unknown_idx
  on public.messages (shop_id, created_at desc)
  where unknown = true and role = 'user';
