-- Questions shoppers asked about a product, with the chatbot's answer. Shown on the product page
-- only after the owner approves them. Server-only: RLS on, no policies.
create table if not exists public.product_qa (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  product_path text not null,
  product_title text not null,
  question text not null,
  question_key text not null,
  answer text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'hidden')),
  asked integer not null default 1,
  created_at timestamptz not null default now(),
  unique (shop_id, product_path, question_key)
);
create index if not exists product_qa_page_idx on public.product_qa (shop_id, product_path, status);
alter table public.product_qa enable row level security;
