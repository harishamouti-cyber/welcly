-- Full-site crawl progress + RAG chunks (pgvector).
create extension if not exists vector;

alter table public.shops
  add column if not exists crawl_status text not null default 'ready'
    check (crawl_status in ('pending','running','ready','failed')),
  add column if not exists crawl_pages_done integer not null default 0,
  add column if not exists crawl_pages_total integer not null default 0,
  add column if not exists crawl_error text,
  add column if not exists crawl_token text,
  add column if not exists crawl_queue jsonb not null default '[]'::jsonb;

create table if not exists public.page_chunks (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  page_id uuid not null references public.pages(id) on delete cascade,
  url text not null,
  title text not null,
  content text not null,
  token_estimate integer not null default 0,
  embedding vector(1536),
  created_at timestamptz not null default now()
);

create index if not exists page_chunks_shop_idx on public.page_chunks(shop_id);
create index if not exists page_chunks_page_idx on public.page_chunks(page_id);
create index if not exists page_chunks_embedding_idx
  on public.page_chunks
  using hnsw (embedding vector_cosine_ops);

alter table public.page_chunks enable row level security;
create policy "Own page chunks" on public.page_chunks
  for select to authenticated
  using (
    exists (
      select 1 from public.shops
      where shops.id = page_chunks.shop_id and shops.owner_id = auth.uid()
    )
  );

create or replace function public.match_page_chunks(
  target_shop uuid,
  query_embedding vector(1536),
  match_count integer default 8
)
returns table (
  id uuid,
  page_id uuid,
  url text,
  title text,
  content text,
  similarity float
)
language sql
stable
set search_path = public
as $$
  select
    c.id,
    c.page_id,
    c.url,
    c.title,
    c.content,
    (1 - (c.embedding <=> query_embedding))::float as similarity
  from public.page_chunks c
  where c.shop_id = target_shop
    and c.embedding is not null
  order by c.embedding <=> query_embedding
  limit greatest(1, least(match_count, 20));
$$;

revoke all on function public.match_page_chunks(uuid, vector, integer) from public, anon, authenticated;
grant execute on function public.match_page_chunks(uuid, vector, integer) to service_role;
