-- Fix: creating a chatbot failed with "null value ... violates not-null constraint".
-- The old function inserted a full row from jsonb_populate_record(null::shops, …), so every column
-- the app did not send became NULL instead of its default. Columns added later with NOT NULL
-- defaults (setup, paused, order_lookup_enabled) therefore broke every new chatbot.
-- Now only the columns present in the data are inserted; every other column takes its own
-- default, so a future column can never break creation again. Same signature and permissions.
create or replace function public.create_chatbot(shop_data jsonb, page_data jsonb, max_chatbots integer default null)
returns void
language plpgsql
set search_path to 'public'
as $$
declare
  owner uuid := nullif(shop_data->>'owner_id', '')::uuid;
  existing integer;
  data jsonb := coalesce(shop_data, '{}'::jsonb);
  shop_cols text;
  page_cols text;
begin
  if owner is not null and max_chatbots is not null then
    perform pg_advisory_xact_lock(hashtext('welcly-chatbots:' || owner::text));
    select count(*) into existing from public.shops where owner_id = owner;
    if existing >= max_chatbots then
      raise exception 'chatbot_limit_reached' using errcode = 'P0001';
    end if;
  end if;

  -- Only real columns that the data actually contains (JSON null counts as given).
  select string_agg(quote_ident(c.column_name), ', ' order by c.ordinal_position)
    into shop_cols
    from information_schema.columns c
   where c.table_schema = 'public' and c.table_name = 'shops' and data ? c.column_name;
  if shop_cols is null then
    raise exception 'create_chatbot: no shop data';
  end if;
  execute format(
    'insert into public.shops (%1$s) select %1$s from jsonb_populate_record(null::public.shops, $1)',
    shop_cols
  ) using data;

  if jsonb_typeof(page_data) = 'array' and jsonb_array_length(page_data) > 0 then
    -- Columns present in the pages sent (all pages share one shape).
    select string_agg(quote_ident(c.column_name), ', ' order by c.ordinal_position)
      into page_cols
      from information_schema.columns c
     where c.table_schema = 'public' and c.table_name = 'pages' and (page_data->0) ? c.column_name;
    execute format(
      'insert into public.pages (%1$s) select %1$s from jsonb_populate_recordset(null::public.pages, $1)',
      page_cols
    ) using page_data;
  end if;
end;
$$;
