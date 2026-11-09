-- Safe to run after 001_welcly.sql, including a database created from the earlier 001.
-- Fresh installs that already include these columns skip both statements.
alter table public.shops add column if not exists visits_enabled boolean not null default false;
alter table public.leads add column if not exists kind text not null default 'email' check (kind in ('email', 'visit'));
