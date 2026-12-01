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
  v_lease_until timestamptz;
  v_contended jsonb;
begin
  if has_function_privilege('anon','public.market_data_cache_read(text)','EXECUTE')
    or has_function_privilege('authenticated','public.market_data_cache_read(text)','EXECUTE')
    or has_function_privilege('anon','public.market_data_cache_write(text,jsonb,integer,integer)','EXECUTE')
    or has_function_privilege('authenticated','public.market_data_cache_write(text,jsonb,integer,integer)','EXECUTE')
    or not has_function_privilege('service_role','public.market_data_cache_read(text)','EXECUTE')
    or not has_function_privilege('service_role','public.market_data_cache_write(text,jsonb,integer,integer)','EXECUTE')
    or has_function_privilege('anon','public.market_data_acquire_upstream_slot(integer)','EXECUTE')
    or has_function_privilege('authenticated','public.market_data_acquire_upstream_slot(integer)','EXECUTE')
    or not has_function_privilege('service_role','public.market_data_acquire_upstream_slot(integer)','EXECUTE')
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

  v_lock := public.market_data_acquire_upstream_slot(45000);
  if coalesce((v_lock->>'acquired')::boolean, false) is not true then
    raise exception 'market cache test failed: shared upstream lock was unavailable during isolated DEV test';
  end if;
  v_token := (v_lock->>'token')::uuid;

  select s.lease_until into v_lease_until
    from private.market_data_request_state s
   where s.id = 1;
  if v_lease_until is null
    or v_lease_until < pg_catalog.clock_timestamp() + interval '40 seconds' then
    raise exception 'market cache test failed: 45-second shared lease was not stored';
  end if;

  begin
    perform public.market_data_acquire_upstream_slot(45001);
    raise exception 'market cache test failed: lease above the 45-second maximum was accepted';
  exception
    when sqlstate '22023' then
      null;
  end;

  v_contended := public.market_data_acquire_upstream_slot(45000);
  if coalesce((v_contended->>'acquired')::boolean, true)
    or v_contended->>'reason' is distinct from 'lease_busy'
    or coalesce((v_contended->>'retryAfterMs')::bigint, 0) <= 0 then
    raise exception 'market cache test failed: active lease contention reason was not reported';
  end if;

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

  v_contended := public.market_data_acquire_upstream_slot(45000);
  if coalesce((v_contended->>'acquired')::boolean, true)
    or v_contended->>'reason' is distinct from 'spacing'
    or coalesce((v_contended->>'retryAfterMs')::bigint, 0) <= 0 then
    raise exception 'market cache test failed: normal request spacing reason was not reported';
  end if;

  perform pg_catalog.pg_sleep(0.3);
  v_lock := public.market_data_acquire_upstream_slot(45000);
  if coalesce((v_lock->>'acquired')::boolean, false) is not true then
    raise exception 'market cache test failed: upstream slot was not available after the spacing interval';
  end if;
  v_token := (v_lock->>'token')::uuid;

  v_released := public.market_data_release_upstream_slot(v_token, 429, 60000, 250);
  if v_released is not true then
    raise exception 'market cache test failed: rate-limit lease could not be released';
  end if;

  v_contended := public.market_data_acquire_upstream_slot(45000);
  if coalesce((v_contended->>'acquired')::boolean, true)
    or v_contended->>'reason' is distinct from 'cooldown'
    or coalesce((v_contended->>'retryAfterMs')::bigint, 0) <= 0 then
    raise exception 'market cache test failed: 429 cooldown reason was not reported';
  end if;

  raise notice 'Market-data cache read/write, RPC ACL, lease busy/spacing reasons and 429 cooldown tests passed.';
end;
$tests$;

rollback;
