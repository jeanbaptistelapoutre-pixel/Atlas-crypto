-- Read-only-in-effect tests for the server-only shared market-data cache RPCs.
-- Run on atelier-atlas-dev only. All cache and lease changes are rolled back.
begin;

do $tests$
declare
  v_payload jsonb := '{"items":[{"symbol":"BTCUSDC","lastPrice":"60000"}]}'::jsonb;
  v_read jsonb;
  v_lock jsonb;
  v_released boolean;
  v_token uuid;
begin
  if has_function_privilege('anon','public.market_data_cache_read(text)','EXECUTE')
    or has_function_privilege('authenticated','public.market_data_cache_read(text)','EXECUTE')
    or has_function_privilege('anon','public.market_data_cache_write(text,jsonb,integer,integer)','EXECUTE')
    or has_function_privilege('authenticated','public.market_data_cache_write(text,jsonb,integer,integer)','EXECUTE')
    or not has_function_privilege('service_role','public.market_data_cache_read(text)','EXECUTE')
    or not has_function_privilege('service_role','public.market_data_cache_write(text,jsonb,integer,integer)','EXECUTE')
    or has_function_privilege('anon','public.market_data_release_upstream_slot(uuid,integer,integer,integer)','EXECUTE')
    or has_function_privilege('authenticated','public.market_data_release_upstream_slot(uuid,integer,integer,integer)','EXECUTE')
    or not has_function_privilege('service_role','public.market_data_release_upstream_slot(uuid,integer,integer,integer)','EXECUTE') then
    raise exception 'market cache test failed: RPC permissions are incorrect';
  end if;

  perform public.market_data_cache_write('ticker:all', v_payload, 60, 600);
  v_read := public.market_data_cache_read('ticker:all');

  if v_read->'payload' is distinct from v_payload
    or (v_read->>'fetchedAt') is null
    or (v_read->>'expiresAt') is null
    or (v_read->>'staleUntil') is null then
    raise exception 'market cache test failed: cache write/read round trip failed';
  end if;

  v_lock := public.market_data_acquire_upstream_slot(20000);
  if coalesce((v_lock->>'acquired')::boolean, false) is not true then
    raise exception 'market cache test failed: shared upstream lock was unavailable during isolated DEV test';
  end if;
  v_token := (v_lock->>'token')::uuid;

  v_released := public.market_data_release_upstream_slot(v_token, 200, null, 250);
  if v_released is not true then
    raise exception 'market cache test failed: shared upstream lock could not be released';
  end if;

  if not exists (
    select 1 from private.market_data_request_state s
    where s.id = 1 and s.next_allowed_at > pg_catalog.clock_timestamp()
  ) then
    raise exception 'market cache test failed: minimum upstream spacing was not stored';
  end if;

  raise notice 'Market-data cache read/write, service-role ACL and upstream lease lifecycle tests passed.';
end;
$tests$;

rollback;
