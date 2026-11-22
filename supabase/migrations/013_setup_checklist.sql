-- Setup checklist: when the owner first customised the chatbot and when the widget was first seen live.
alter table public.shops
  add column if not exists setup jsonb not null default '{}'::jsonb;

-- Owner pause switch: the chatbot takes an email instead of answering.
alter table public.shops
  add column if not exists paused boolean not null default false;
