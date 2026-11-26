-- Welcly feature gap: conversations, knowledge, team, widget/billing.
-- Note: public.conversations already exists for another product; use shop_conversations.
create table if not exists public.shop_conversations (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  started_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  visitor_lang text,
  needs_reply boolean not null default false,
  handoff_email text,
  handoff_note text,
  preview text not null default ''
);
create index if not exists shop_conversations_shop_idx on public.shop_conversations(shop_id, last_at desc);

alter table public.messages
  add column if not exists conversation_id uuid references public.shop_conversations(id) on delete set null,
  add column if not exists unknown boolean not null default false;
create index if not exists messages_conversation_idx on public.messages(conversation_id, created_at);

create table if not exists public.knowledge_docs (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  kind text not null check (kind in ('text','pdf','qa')),
  title text not null,
  content text not null,
  page_id uuid references public.pages(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists knowledge_shop_idx on public.knowledge_docs(shop_id, created_at desc);

create table if not exists public.shop_members (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  email text not null,
  user_id uuid references auth.users(id) on delete set null,
  role text not null default 'member' check (role in ('owner','member')),
  invited_at timestamptz not null default now(),
  accepted_at timestamptz,
  unique(shop_id, email)
);
create index if not exists shop_members_email_idx on public.shop_members(email);

alter table public.shops
  add column if not exists resync_interval text not null default 'off',
  add column if not exists starter_questions jsonb not null default '[]'::jsonb,
  add column if not exists launcher_position text not null default 'right',
  add column if not exists show_powered_by boolean not null default true,
  add column if not exists auto_language boolean not null default true,
  add column if not exists plan text not null default 'draft',
  add column if not exists plan_status text not null default 'inactive',
  add column if not exists billing_customer_id text,
  add column if not exists billing_subscription_id text;

alter table public.shop_conversations enable row level security;
alter table public.knowledge_docs enable row level security;
alter table public.shop_members enable row level security;
