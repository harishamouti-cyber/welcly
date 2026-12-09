-- Supabase security advisor (function_search_path_mutable): pin each function's search_path so
-- a role's own search_path can't change which objects they resolve. Behaviour is unchanged.
alter function public.set_updated_at() set search_path = '';
-- The vector extension (and its <=> operator) lives in public, so match_chunks keeps public.
alter function public.match_chunks(vector, uuid, integer) set search_path = public;
