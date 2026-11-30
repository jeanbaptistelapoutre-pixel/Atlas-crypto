-- Reconstruct and validate every ledger balance before saving an Atelier portfolio.
-- The helper lives outside the exposed public API schema and is callable only
-- from the SECURITY DEFINER save RPC owned by postgres.

create schema if not exists private authorization postgres;
revoke all on schema private from public, anon, authenticated;

create or replace function private.validate_portfolio_payload(p_payload jsonb)
returns boolean
language plpgsql
immutable
security invoker
set search_path = ''
as $function$
declare
  v_created_at_text text;
  v_created_at timestamptz;
  v_transaction_count integer;
  v_item record;
  v_tx jsonb;
  v_symbol text;
  v_side text;
  v_timestamp_text text;
  v_timestamp timestamptz;
  v_previous_timestamp timestamptz;
  v_quantity_text text;
  v_price_text text;
  v_gross_text text;
  v_fee_text text;
  v_net_text text;
  v_realized_text text;
  v_initial_capital numeric;
  v_cash numeric;
  v_total_fees numeric;
  v_realized numeric;
  v_portfolio_fee_bps numeric;
  v_tx_fee_bps numeric;
  v_quantity_units numeric;
  v_price_units numeric;
  v_gross numeric;
  v_fee numeric;
  v_net numeric;
  v_tx_realized numeric;
  v_expected_cash numeric;
  v_expected_fees numeric := 0;
  v_expected_realized numeric := 0;
  v_expected_assets jsonb := '{}'::jsonb;
  v_holding jsonb;
  v_holding_quantity numeric;
  v_holding_cost numeric;
  v_cost_allocated numeric;
  v_remaining_quantity numeric;
  v_remaining_cost numeric;
  v_asset record;
  v_expected_asset_count integer;
  v_actual_asset_count integer;
begin
  if p_payload is null
    or pg_catalog.jsonb_typeof(p_payload) is distinct from 'object'
    or pg_catalog.octet_length(p_payload::text) > 5242880 then
    return false;
  end if;

  if pg_catalog.jsonb_typeof(p_payload->'schemaVersion') is distinct from 'number'
    or (p_payload->>'schemaVersion')::numeric <> 1
    or pg_catalog.jsonb_typeof(p_payload->'transactions') is distinct from 'array'
    or pg_catalog.jsonb_array_length(p_payload->'transactions') > 10000
    or pg_catalog.jsonb_typeof(p_payload->'assets') is distinct from 'object' then
    return false;
  end if;

  v_created_at_text := p_payload->>'createdAt';
  if v_created_at_text is null
    or v_created_at_text !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}[.][0-9]{3}Z$' then
    return false;
  end if;
  v_created_at := v_created_at_text::timestamptz;
  if pg_catalog.to_char(v_created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') <> v_created_at_text then
    return false;
  end if;

  if pg_catalog.jsonb_typeof(p_payload->'cashMicro') is distinct from 'string'
    or (p_payload->>'cashMicro') !~ '^[0-9]+$'
    or pg_catalog.jsonb_typeof(p_payload->'initialCapitalMicro') is distinct from 'string'
    or (p_payload->>'initialCapitalMicro') !~ '^[0-9]+$'
    or pg_catalog.jsonb_typeof(p_payload->'realizedPnlMicro') is distinct from 'string'
    or (p_payload->>'realizedPnlMicro') !~ '^-?[0-9]+$'
    or pg_catalog.jsonb_typeof(p_payload->'totalFeesMicro') is distinct from 'string'
    or (p_payload->>'totalFeesMicro') !~ '^[0-9]+$'
    or pg_catalog.jsonb_typeof(p_payload->'feeBps') is distinct from 'number' then
    return false;
  end if;

  v_cash := (p_payload->>'cashMicro')::numeric;
  v_initial_capital := (p_payload->>'initialCapitalMicro')::numeric;
  v_realized := (p_payload->>'realizedPnlMicro')::numeric;
  v_total_fees := (p_payload->>'totalFeesMicro')::numeric;
  v_portfolio_fee_bps := (p_payload->>'feeBps')::numeric;

  if v_initial_capital < 100000000
    or v_initial_capital > 100000000000000
    or v_portfolio_fee_bps <> pg_catalog.trunc(v_portfolio_fee_bps)
    or v_portfolio_fee_bps < 0
    or v_portfolio_fee_bps > 200 then
    return false;
  end if;

  v_expected_cash := v_initial_capital;
  v_transaction_count := pg_catalog.jsonb_array_length(p_payload->'transactions');

  -- Every transaction must be an object with a unique, non-empty string ID.
  if exists (
    select 1
    from pg_catalog.jsonb_array_elements(p_payload->'transactions') as e(value)
    where pg_catalog.jsonb_typeof(e.value) is distinct from 'object'
      or pg_catalog.jsonb_typeof(e.value->'id') is distinct from 'string'
      or coalesce(pg_catalog.length(e.value->>'id'), 0) = 0
      or pg_catalog.length(e.value->>'id') > 128
  ) then
    return false;
  end if;

  if exists (
    select 1
    from pg_catalog.jsonb_array_elements(p_payload->'transactions') as e(value)
    group by e.value->>'id'
    having pg_catalog.count(*) > 1
  ) then
    return false;
  end if;

  -- Client storage is newest-first; reverse iteration must reconstruct a
  -- strictly chronological sequence.
  for v_item in
    select e.value
    from pg_catalog.jsonb_array_elements(p_payload->'transactions')
      with ordinality as e(value, ordinality)
    order by e.ordinality desc
  loop
    v_tx := v_item.value;

    if pg_catalog.jsonb_typeof(v_tx->'symbol') is distinct from 'string'
      or pg_catalog.jsonb_typeof(v_tx->'side') is distinct from 'string' then
      return false;
    end if;

    v_symbol := v_tx->>'symbol';
    v_side := v_tx->>'side';

    if v_symbol not in ('BTC', 'ETH', 'SOL', 'XRP', 'BNB', 'DOGE', 'ADA', 'LINK')
      or v_side not in ('buy', 'sell') then
      return false;
    end if;

    v_timestamp_text := v_tx->>'timestamp';
    if pg_catalog.jsonb_typeof(v_tx->'timestamp') is distinct from 'string'
      or v_timestamp_text !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}[.][0-9]{3}Z$' then
      return false;
    end if;
    v_timestamp := v_timestamp_text::timestamptz;
    if pg_catalog.to_char(v_timestamp at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') <> v_timestamp_text
      or v_timestamp < v_created_at
      or (v_previous_timestamp is not null and v_timestamp <= v_previous_timestamp) then
      return false;
    end if;
    v_previous_timestamp := v_timestamp;

    v_quantity_text := v_tx->>'quantity';
    v_price_text := v_tx->>'price';
    v_gross_text := v_tx->>'grossMicro';
    v_fee_text := v_tx->>'feeMicro';
    v_net_text := v_tx->>'netMicro';
    v_realized_text := v_tx->>'realizedPnlMicro';

    if pg_catalog.jsonb_typeof(v_tx->'quantity') is distinct from 'string'
      or v_quantity_text !~ '^[0-9]+([.][0-9]{1,8})?$'
      or pg_catalog.jsonb_typeof(v_tx->'price') is distinct from 'string'
      or v_price_text !~ '^[0-9]+([.][0-9]{1,8})?$'
      or pg_catalog.jsonb_typeof(v_tx->'grossMicro') is distinct from 'string'
      or v_gross_text !~ '^[0-9]+$'
      or pg_catalog.jsonb_typeof(v_tx->'feeMicro') is distinct from 'string'
      or v_fee_text !~ '^[0-9]+$'
      or pg_catalog.jsonb_typeof(v_tx->'netMicro') is distinct from 'string'
      or v_net_text !~ '^[0-9]+$'
      or pg_catalog.jsonb_typeof(v_tx->'realizedPnlMicro') is distinct from 'string'
      or v_realized_text !~ '^-?[0-9]+$' then
      return false;
    end if;

    if (v_tx ? 'source')
      and (pg_catalog.jsonb_typeof(v_tx->'source') is distinct from 'string'
        or pg_catalog.length(v_tx->>'source') > 100) then
      return false;
    end if;

    v_quantity_units := v_quantity_text::numeric * 100000000;
    v_price_units := v_price_text::numeric * 100000000;
    v_gross := v_gross_text::numeric;
    v_fee := v_fee_text::numeric;
    v_net := v_net_text::numeric;
    v_tx_realized := v_realized_text::numeric;

    if v_quantity_units <= 0
      or v_price_units <= 0
      or v_gross <= 0
      or v_gross <> pg_catalog.floor((v_quantity_units * v_price_units) / 10000000000)
      or v_fee > pg_catalog.floor((v_gross * 200 + 5000) / 10000) then
      return false;
    end if;

    if v_tx ? 'feeBps' then
      if pg_catalog.jsonb_typeof(v_tx->'feeBps') is distinct from 'number' then
        return false;
      end if;
      v_tx_fee_bps := (v_tx->>'feeBps')::numeric;
      if v_tx_fee_bps <> pg_catalog.trunc(v_tx_fee_bps)
        or v_tx_fee_bps < 0
        or v_tx_fee_bps > 200
        or v_fee <> pg_catalog.floor((v_gross * v_tx_fee_bps + 5000) / 10000) then
        return false;
      end if;
    end if;

    v_expected_fees := v_expected_fees + v_fee;
    v_holding := v_expected_assets->v_symbol;
    v_holding_quantity := coalesce((v_holding->>'quantityUnits')::numeric, 0);
    v_holding_cost := coalesce((v_holding->>'costBasisMicro')::numeric, 0);

    if v_side = 'buy' then
      if v_net <> v_gross + v_fee or v_expected_cash < v_net or v_tx_realized <> 0 then
        return false;
      end if;

      v_expected_cash := v_expected_cash - v_net;
      v_expected_assets := pg_catalog.jsonb_set(
        v_expected_assets,
        array[v_symbol],
        pg_catalog.jsonb_build_object(
          'quantityUnits', (v_holding_quantity + v_quantity_units)::text,
          'costBasisMicro', (v_holding_cost + v_gross + v_fee)::text
        ),
        true
      );
    else
      if v_net <> v_gross - v_fee
        or v_holding_quantity <= 0
        or v_quantity_units > v_holding_quantity then
        return false;
      end if;

      if v_quantity_units = v_holding_quantity then
        v_cost_allocated := v_holding_cost;
      else
        v_cost_allocated := pg_catalog.floor((v_holding_cost * v_quantity_units) / v_holding_quantity);
      end if;

      v_remaining_quantity := v_holding_quantity - v_quantity_units;
      v_remaining_cost := v_holding_cost - v_cost_allocated;
      if v_tx_realized <> v_net - v_cost_allocated then
        return false;
      end if;

      v_expected_cash := v_expected_cash + v_net;
      v_expected_realized := v_expected_realized + v_net - v_cost_allocated;

      if v_remaining_quantity = 0 then
        v_expected_assets := v_expected_assets - v_symbol;
      else
        v_expected_assets := pg_catalog.jsonb_set(
          v_expected_assets,
          array[v_symbol],
          pg_catalog.jsonb_build_object(
            'quantityUnits', v_remaining_quantity::text,
            'costBasisMicro', v_remaining_cost::text
          ),
          true
        );
      end if;
    end if;
  end loop;

  if v_expected_cash <> v_cash
    or v_expected_fees <> v_total_fees
    or v_expected_realized <> v_realized then
    return false;
  end if;

  select pg_catalog.count(*) into v_expected_asset_count
  from pg_catalog.jsonb_each(v_expected_assets);

  select pg_catalog.count(*) into v_actual_asset_count
  from pg_catalog.jsonb_each(p_payload->'assets');

  if v_expected_asset_count <> v_actual_asset_count then
    return false;
  end if;

  for v_asset in
    select e.key, e.value
    from pg_catalog.jsonb_each(p_payload->'assets') as e
  loop
    if pg_catalog.jsonb_typeof(v_asset.value) is distinct from 'object'
      or pg_catalog.jsonb_typeof(v_asset.value->'quantityUnits') is distinct from 'string'
      or (v_asset.value->>'quantityUnits') !~ '^[0-9]+$'
      or pg_catalog.jsonb_typeof(v_asset.value->'costBasisMicro') is distinct from 'string'
      or (v_asset.value->>'costBasisMicro') !~ '^[0-9]+$' then
      return false;
    end if;

    v_holding := v_expected_assets->v_asset.key;
    if v_holding is null
      or (v_asset.value->>'quantityUnits')::numeric <> (v_holding->>'quantityUnits')::numeric
      or (v_asset.value->>'costBasisMicro')::numeric <> (v_holding->>'costBasisMicro')::numeric then
      return false;
    end if;
  end loop;

  return true;
exception
  when others then
    -- Malformed numeric values, timestamps, or unexpected JSON structures
    -- must be rejected rather than escaping the validation boundary.
    return false;
end;
$function$;

revoke all on function private.validate_portfolio_payload(jsonb) from public, anon, authenticated;

create or replace function public.save_my_portfolio(
  p_payload jsonb,
  p_expected_version bigint,
  p_portfolio_key text default 'spot-main'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_version bigint;
  v_updated_at timestamptz;
begin
  if v_user_id is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  if p_expected_version is null or p_expected_version < 0 then
    raise exception 'invalid_expected_version' using errcode = '22023';
  end if;

  if p_portfolio_key is null or p_portfolio_key !~ '^[a-z0-9-]{1,64}$' then
    raise exception 'invalid_portfolio_key' using errcode = '22023';
  end if;

  if p_payload is null or not private.validate_portfolio_payload(p_payload) then
    raise exception 'invalid_portfolio_payload' using errcode = '22023';
  end if;

  if p_expected_version = 0 then
    insert into public.user_portfolios (user_id, portfolio_key, payload, version)
    values (v_user_id, p_portfolio_key, p_payload, 1)
    on conflict (user_id, portfolio_key) do nothing
    returning version, updated_at into v_version, v_updated_at;
  else
    update public.user_portfolios p
       set payload = p_payload,
           version = p.version + 1,
           updated_at = now()
     where p.user_id = v_user_id
       and p.portfolio_key = p_portfolio_key
       and p.version = p_expected_version
    returning p.version, p.updated_at into v_version, v_updated_at;
  end if;

  if v_version is null then
    raise exception 'portfolio_version_conflict' using errcode = '40001';
  end if;

  return jsonb_build_object('version', v_version, 'updated_at', v_updated_at);
end;
$function$;

revoke all on function public.save_my_portfolio(jsonb,bigint,text) from public, anon, authenticated;
grant execute on function public.save_my_portfolio(jsonb,bigint,text) to authenticated;
comment on function private.validate_portfolio_payload(jsonb) is
  'Internal validation for Atlas virtual Spot portfolios. Rebuilds the complete transaction ledger and rejects inconsistent balances before cloud persistence.';
