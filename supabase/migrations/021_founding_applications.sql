-- Founding shops: applications from the pricing page. Only the service role reads or writes
-- (RLS on, no policies); the founder reads them in the Supabase table editor.
create table if not exists public.founding_applications (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  site_url text not null check (char_length(site_url) <= 500),
  email text not null check (char_length(email) <= 254),
  note text check (char_length(note) <= 1000)
);
alter table public.founding_applications enable row level security;
create index if not exists founding_applications_created_idx
  on public.founding_applications (created_at desc);
