-- Self-test for chatbot creation, used by /api/health and the hourly monitor. It saves a test
-- chatbot with create_chatbot() and always undoes it (an exception rolls the block back), then
-- reports 'ok' or the database error. So a broken create_chatbot is caught within the hour,
-- instead of silently blocking every new chatbot (as happened from 10 November 2026).
create or replace function public.create_chatbot_selftest()
returns text
language plpgsql
set search_path to 'public'
as $$
declare
  test_id uuid := gen_random_uuid();
begin
  begin
    perform public.create_chatbot(
      jsonb_build_object(
        'id', test_id,
        'slug', 'welcly-selftest-' || left(test_id::text, 8),
        'name', 'Self-test',
        'site_url', 'https://selftest.invalid',
        'greeting', 'Hello',
        'unknown_reply', 'I do not know',
        'brand_color', '#2D5BFF',
        'visits_enabled', false,
        'claim_hash', 'selftest',
        'crawl_status', 'running',
        'crawl_queue', '[]'::jsonb,
        'catalog', '[]'::jsonb,
        'starter_questions', '[]'::jsonb,
        'languages', '[]'::jsonb
      ),
      jsonb_build_array(jsonb_build_object(
        'id', gen_random_uuid(), 'shop_id', test_id, 'url', 'https://selftest.invalid/',
        'title', 'Self-test', 'text', 'Self-test page.'
      )),
      null
    );
    raise exception 'welcly_selftest_ok';
  exception when others then
    if sqlerrm = 'welcly_selftest_ok' then
      return 'ok';
    end if;
    return sqlerrm;
  end;
end;
$$;
revoke all on function public.create_chatbot_selftest() from public, anon, authenticated;
grant execute on function public.create_chatbot_selftest() to service_role;
