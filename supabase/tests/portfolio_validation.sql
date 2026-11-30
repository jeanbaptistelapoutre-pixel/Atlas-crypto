-- Read-only SQL tests for private.validate_portfolio_payload(jsonb).
-- Run only against atelier-atlas-dev after applying the migration.
-- This script creates no rows and changes no schema or user data.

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
begin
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

  raise notice 'Portfolio accounting validation tests passed; all existing DEV portfolios are valid.';
end;
$tests$;
