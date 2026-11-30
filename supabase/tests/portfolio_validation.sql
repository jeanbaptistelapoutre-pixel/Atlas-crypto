-- SQL tests for private.validate_portfolio_payload(jsonb) and the save RPC.
-- Run only against atelier-atlas-dev after applying the migration.
-- A dedicated temporary portfolio is created through the RPC and deleted in the same DO transaction.
-- Existing spot-main portfolios and schema objects are not modified.

do $tests$
declare
  v_empty jsonb;
  v_buy jsonb;
  v_sell jsonb;
  v_bought jsonb;
  v_partial jsonb;
  v_bad jsonb;
  v_legacy_buy jsonb;
  v_legacy_bought jsonb;
  v_invalid_existing integer;
  v_user_id uuid;
  v_rpc_result jsonb;
  v_test_portfolio_key text := 'validation-rpc-test-20261130';
  v_error_message text;
begin
  if not exists (
    select 1
    from pg_catalog.pg_proc p
    where p.oid='private.validate_portfolio_payload(jsonb)'::regprocedure
      and p.provolatile='s'
  ) then
    raise exception 'portfolio validation test failed: validator volatility must be STABLE';
  end if;

  if has_schema_privilege('anon','private','USAGE')
    or has_schema_privilege('authenticated','private','USAGE')
    or has_function_privilege('anon','private.validate_portfolio_payload(jsonb)','EXECUTE')
    or has_function_privilege('authenticated','private.validate_portfolio_payload(jsonb)','EXECUTE') then
    raise exception 'portfolio validation test failed: private validator is exposed to browser roles';
  end if;

  v_empty := pg_catalog.jsonb_build_object(
    'schemaVersion', 1,
    'createdAt', '2026-11-30T10:00:00.000Z',
    'initialCapitalMicro', '1000000000',
    'cashMicro', '1000000000',
    'realizedPnlMicro', '0',
    'totalFeesMicro', '0',
    'feeBps', 10,
    'assets', '{}'::jsonb,
    'transactions', '[]'::jsonb
  );

  if not private.validate_portfolio_payload(v_empty) then
    raise exception 'portfolio validation test failed: valid empty portfolio was rejected';
  end if;

  v_buy := pg_catalog.jsonb_build_object(
    'id', 'test-buy-001',
    'timestamp', '2026-11-30T12:00:00.000Z',
    'symbol', 'BTC',
    'side', 'buy',
    'price', '50000',
    'quantity', '0.01',
    'grossMicro', '500000000',
    'feeMicro', '500000',
    'netMicro', '500500000',
    'realizedPnlMicro', '0',
    'feeBps', 10,
    'source', 'Atlas SQL test'
  );

  v_bought := pg_catalog.jsonb_build_object(
    'schemaVersion', 1,
    'createdAt', '2026-11-30T11:00:00.000Z',
    'initialCapitalMicro', '1000000000',
    'cashMicro', '499500000',
    'realizedPnlMicro', '0',
    'totalFeesMicro', '500000',
    'feeBps', 10,
    'assets', pg_catalog.jsonb_build_object(
      'BTC', pg_catalog.jsonb_build_object(
        'quantityUnits', '1000000',
        'costBasisMicro', '500500000'
      )
    ),
    'transactions', pg_catalog.jsonb_build_array(v_buy)
  );

  if not private.validate_portfolio_payload(v_bought) then
    raise exception 'portfolio validation test failed: valid buy was rejected';
  end if;

  -- feeBps is optional on individual legacy transactions in the client validator.
  v_legacy_buy := v_buy - 'feeBps';
  v_legacy_bought := pg_catalog.jsonb_set(
    v_bought,
    '{transactions}',
    pg_catalog.jsonb_build_array(v_legacy_buy),
    false
  );
  if not private.validate_portfolio_payload(v_legacy_bought) then
    raise exception 'portfolio validation test failed: valid legacy transaction without feeBps was rejected';
  end if;

  v_sell := pg_catalog.jsonb_build_object(
    'id', 'test-sell-002',
    'timestamp', '2026-11-30T13:00:00.000Z',
    'symbol', 'BTC',
    'side', 'sell',
    'price', '60000',
    'quantity', '0.005',
    'grossMicro', '300000000',
    'feeMicro', '300000',
    'netMicro', '299700000',
    'realizedPnlMicro', '49450000',
    'feeBps', 10,
    'source', 'Atlas SQL test'
  );

  v_partial := pg_catalog.jsonb_build_object(
    'schemaVersion', 1,
    'createdAt', '2026-11-30T11:00:00.000Z',
    'initialCapitalMicro', '1000000000',
    'cashMicro', '799200000',
    'realizedPnlMicro', '49450000',
    'totalFeesMicro', '800000',
    'feeBps', 10,
    'assets', pg_catalog.jsonb_build_object(
      'BTC', pg_catalog.jsonb_build_object(
        'quantityUnits', '500000',
        'costBasisMicro', '250250000'
      )
    ),
    'transactions', pg_catalog.jsonb_build_array(v_sell, v_buy)
  );

  if not private.validate_portfolio_payload(v_partial) then
    raise exception 'portfolio validation test failed: valid partial sale was rejected';
  end if;

  v_bad := pg_catalog.jsonb_set(v_partial, '{cashMicro}', pg_catalog.to_jsonb('799200001'::text), false);
  if private.validate_portfolio_payload(v_bad) then
    raise exception 'portfolio validation test failed: inconsistent cash balance was accepted';
  end if;

  v_bad := pg_catalog.jsonb_set(v_partial, '{transactions,1,grossMicro}', pg_catalog.to_jsonb('500000001'::text), false);
  if private.validate_portfolio_payload(v_bad) then
    raise exception 'portfolio validation test failed: inconsistent transaction notional was accepted';
  end if;

  v_bad := pg_catalog.jsonb_set(v_partial, '{transactions,1,feeMicro}', pg_catalog.to_jsonb('500001'::text), false);
  if private.validate_portfolio_payload(v_bad) then
    raise exception 'portfolio validation test failed: inconsistent fee was accepted';
  end if;

  v_bad := pg_catalog.jsonb_set(v_partial, '{transactions,1,feeBps}', pg_catalog.to_jsonb(201), false);
  if private.validate_portfolio_payload(v_bad) then
    raise exception 'portfolio validation test failed: fee rate above 200 bps was accepted';
  end if;

  v_bad := pg_catalog.jsonb_set(v_partial, '{transactions,0,id}', pg_catalog.to_jsonb('test-buy-001'::text), false);
  if private.validate_portfolio_payload(v_bad) then
    raise exception 'portfolio validation test failed: duplicate transaction ID was accepted';
  end if;

  v_bad := pg_catalog.jsonb_set(
    v_partial,
    '{transactions}',
    pg_catalog.jsonb_build_array(v_buy, v_sell),
    false
  );
  if private.validate_portfolio_payload(v_bad) then
    raise exception 'portfolio validation test failed: reversed transaction chronology was accepted';
  end if;

  v_bad := pg_catalog.jsonb_set(v_partial, '{transactions,0,symbol}', pg_catalog.to_jsonb('FAKE'::text), false);
  if private.validate_portfolio_payload(v_bad) then
    raise exception 'portfolio validation test failed: unsupported asset symbol was accepted';
  end if;

  v_bad := pg_catalog.jsonb_set(v_partial, '{transactions,0,timestamp}', pg_catalog.to_jsonb('2026-11-30T13:00:00Z'::text), false);
  if private.validate_portfolio_payload(v_bad) then
    raise exception 'portfolio validation test failed: non-canonical timestamp was accepted';
  end if;

  v_bad := pg_catalog.jsonb_set(v_partial, '{transactions,0,timestamp}', pg_catalog.to_jsonb('2026-11-30T12:00:00.000Z'::text), false);
  if private.validate_portfolio_payload(v_bad) then
    raise exception 'portfolio validation test failed: duplicate transaction timestamps were accepted';
  end if;

  v_bad := pg_catalog.jsonb_set(v_partial, '{transactions,0,quantity}', pg_catalog.to_jsonb('0.02'::text), false);
  v_bad := pg_catalog.jsonb_set(v_bad, '{transactions,0,grossMicro}', pg_catalog.to_jsonb('1200000000'::text), false);
  v_bad := pg_catalog.jsonb_set(v_bad, '{transactions,0,feeMicro}', pg_catalog.to_jsonb('1200000'::text), false);
  v_bad := pg_catalog.jsonb_set(v_bad, '{transactions,0,netMicro}', pg_catalog.to_jsonb('1198800000'::text), false);
  if private.validate_portfolio_payload(v_bad) then
    raise exception 'portfolio validation test failed: sale above the held quantity was accepted';
  end if;

  v_bad := pg_catalog.jsonb_set(v_partial, '{assets,BTC,quantityUnits}', pg_catalog.to_jsonb('500001'::text), false);
  if private.validate_portfolio_payload(v_bad) then
    raise exception 'portfolio validation test failed: inconsistent position quantity was accepted';
  end if;

  v_bad := pg_catalog.jsonb_set(v_partial, '{assets,BTC,costBasisMicro}', pg_catalog.to_jsonb('250249999'::text), false);
  if private.validate_portfolio_payload(v_bad) then
    raise exception 'portfolio validation test failed: inconsistent remaining cost basis was accepted';
  end if;

  v_bad := pg_catalog.jsonb_set(
    v_partial,
    '{assets,LINK}',
    pg_catalog.jsonb_build_object('quantityUnits', '1', 'costBasisMicro', '1'),
    true
  );
  if private.validate_portfolio_payload(v_bad) then
    raise exception 'portfolio validation test failed: unledgered extra asset was accepted';
  end if;

  v_bad := pg_catalog.jsonb_set(v_partial, '{realizedPnlMicro}', pg_catalog.to_jsonb('49450001'::text), false);
  if private.validate_portfolio_payload(v_bad) then
    raise exception 'portfolio validation test failed: inconsistent realized P&L was accepted';
  end if;

  v_bad := pg_catalog.jsonb_set(v_partial, '{totalFeesMicro}', pg_catalog.to_jsonb('800001'::text), false);
  if private.validate_portfolio_payload(v_bad) then
    raise exception 'portfolio validation test failed: inconsistent cumulative fees were accepted';
  end if;

  v_bad := pg_catalog.jsonb_set(v_partial, '{schemaVersion}', pg_catalog.to_jsonb(2), false);
  if private.validate_portfolio_payload(v_bad) then
    raise exception 'portfolio validation test failed: unknown schema version was accepted';
  end if;

  select pg_catalog.count(*) into v_invalid_existing
  from public.user_portfolios p
  where not private.validate_portfolio_payload(p.payload);

  if v_invalid_existing > 0 then
    raise exception 'portfolio validation test failed: % existing DEV portfolio(s) do not pass validation', v_invalid_existing;
  end if;

  -- Exercise the real SECURITY DEFINER save/delete RPC with a temporary key.
  -- Supabase auth.uid() reads the transaction-local JWT subject claim.
  select u.id into v_user_id
  from auth.users u
  order by u.created_at, u.id
  limit 1;

  if v_user_id is null then
    raise exception 'portfolio validation test failed: no DEV Auth user is available for the RPC test';
  end if;

  if exists (
    select 1
    from public.user_portfolios p
    where p.user_id = v_user_id
      and p.portfolio_key = v_test_portfolio_key
  ) then
    raise exception 'portfolio validation test failed: temporary RPC test key is already in use';
  end if;

  perform pg_catalog.set_config('request.jwt.claim.sub', v_user_id::text, true);
  perform pg_catalog.set_config('request.jwt.claim.role', 'authenticated', true);

  -- A structurally valid but financially inconsistent payload must be rejected
  -- by the public save RPC before any row is inserted.
  v_bad := pg_catalog.jsonb_set(v_empty, '{cashMicro}', pg_catalog.to_jsonb('999999999'::text), false);
  begin
    perform public.save_my_portfolio(v_bad, 0, v_test_portfolio_key);
    raise exception 'portfolio validation test failed: save RPC accepted an inconsistent payload';
  exception
    when others then
      get stacked diagnostics v_error_message = message_text;
      if v_error_message <> 'invalid_portfolio_payload' then
        raise;
      end if;
  end;

  if exists (
    select 1
    from public.user_portfolios p
    where p.user_id = v_user_id
      and p.portfolio_key = v_test_portfolio_key
  ) then
    raise exception 'portfolio validation test failed: rejected payload created a row';
  end if;

  -- A valid initial save succeeds at version 1.
  v_rpc_result := public.save_my_portfolio(v_empty, 0, v_test_portfolio_key);
  if v_rpc_result->>'version' is distinct from '1' then
    raise exception 'portfolio validation test failed: initial RPC save did not return version 1';
  end if;

  -- Reusing version 0 must still fail with the existing optimistic-lock conflict.
  begin
    perform public.save_my_portfolio(v_empty, 0, v_test_portfolio_key);
    raise exception 'portfolio validation test failed: stale RPC version was accepted';
  exception
    when sqlstate '40001' then
      null;
  end;

  -- An update with the current version succeeds and increments it to 2.
  v_rpc_result := public.save_my_portfolio(v_empty, 1, v_test_portfolio_key);
  if v_rpc_result->>'version' is distinct from '2' then
    raise exception 'portfolio validation test failed: RPC update did not increment version to 2';
  end if;

  -- Delete only the temporary key; do not touch any user's spot-main portfolio.
  v_rpc_result := public.delete_my_portfolio(2, v_test_portfolio_key);
  if v_rpc_result->>'deleted' is distinct from 'true' then
    raise exception 'portfolio validation test failed: temporary RPC portfolio was not deleted';
  end if;

  if exists (
    select 1
    from public.user_portfolios p
    where p.user_id = v_user_id
      and p.portfolio_key = v_test_portfolio_key
  ) then
    raise exception 'portfolio validation test failed: temporary RPC portfolio remained after cleanup';
  end if;

  raise notice 'Portfolio accounting validation tests passed; existing DEV portfolios are valid and save RPC create/update/conflict/delete checks passed.';
end;
$tests$;
