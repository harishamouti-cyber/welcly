-- Live handoff, owner phone notifications, WhatsApp and Instagram, and other store connections.
-- Additive only: new nullable columns and one new table, so older code keeps working.

-- Other owner connections (WooCommerce keys, WhatsApp and Instagram tokens), one encrypted JSON.
alter table public.shop_secrets add column if not exists extra_enc text;

-- A reply written by the shop owner in Studio (shown to the visitor as the shop team).
alter table public.messages add column if not exists from_owner boolean not null default false;

-- Live handoff: when the owner last replied, so the chatbot steps aside while they are chatting.
alter table public.shop_conversations add column if not exists owner_active_at timestamptz;
-- Where the conversation happens: the website widget, WhatsApp or Instagram, and who on that channel.
alter table public.shop_conversations add column if not exists channel text not null default 'web';
alter table public.shop_conversations add column if not exists channel_user text;
create index if not exists shop_conversations_channel_idx
  on public.shop_conversations (shop_id, channel, channel_user);

-- Owner devices that asked for phone notifications (Web Push). Server-only: RLS on, no policies.
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create index if not exists push_subscriptions_shop_idx on public.push_subscriptions (shop_id);
alter table public.push_subscriptions enable row level security;
