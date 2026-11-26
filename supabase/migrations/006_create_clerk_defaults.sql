-- jsonb_populate_record inserts NULL for missing NOT NULL columns and skips defaults.
-- Merge feature-gap defaults before populate so create always succeeds.
create or replace function public.create_clerk(shop_data jsonb, page_data jsonb)
returns void
language plpgsql
set search_path to 'public'
as $function$
begin
  insert into public.shops
  select * from jsonb_populate_record(
    null::public.shops,
    jsonb_build_object(
      'resync_interval', 'off',
      'starter_questions', '[]'::jsonb,
      'launcher_position', 'right',
      'show_powered_by', true,
      'auto_language', true,
      'plan', 'draft',
      'plan_status', 'inactive'
    ) || coalesce(shop_data, '{}'::jsonb)
  );
  insert into public.pages
  select * from jsonb_populate_recordset(
    null::public.pages,
    coalesce(page_data, '[]'::jsonb)
  );
end;
$function$;
