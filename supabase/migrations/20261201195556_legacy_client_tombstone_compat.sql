-- Preserve compatibility with pre-tombstone Atelier web clients.
-- Older clients ignore the "deleted" flag and require a valid portfolio payload.
-- The payload below is a synthetic, empty training portfolio: no deleted ledger,
-- holdings, transaction IDs, or user-entered values are retained.

-- Upgrade tombstones created by the previous migration to a sanitized,
-- schema-valid placeholder. Use the server deletion time as a canonical UTC ISO
-- timestamp so the legacy JavaScript validator can parse it without ambiguity.
update public.user_portfolios p
   set payload = pg_catalog.jsonb_build_object(
     'schemaVersion', 1,
     'createdAt', pg_catalog.to_char(
       p.updated_at at time zone 'UTC',
       'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'
     ),
     'initialCapitalMicro', '10000000000',
     'cashMicro', '10000000000',
     'realizedPnlMicro', '0',
     'totalFeesMicro', '0',
     'feeBps', 10,
     'assets', '{}'::jsonb,
     'transactions', '[]'::jsonb
   )
 where p.deleted_at is not null;

comment on column public.user_portfolios.deleted_at is
  'When set, the portfolio is deleted. A versioned tombstone remains; its payload is a sanitized empty placeholder for compatibility with older web clients.';

create or replace function public.get_my_portfolio(
  p_portfolio_key text default 'spot-main'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_result jsonb;
begin
  if v_user_id is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if p_portfolio_key is null or p_portfolio_key !~ '^[a-z0-9-]{1,64}$' then
    raise exception 'invalid_portfolio_key' using errcode = '22023';
  end if;

  select case when p.deleted_at is not null then
      pg_catalog.jsonb_build_object(
        'deleted', true, 'payload', p.payload,
        'version', p.version, 'updated_at', p.updated_at
      )
    else
      pg_catalog.jsonb_build_object(
        'payload', p.payload, 'version', p.version, 'updated_at', p.updated_at
      )
    end
    into v_result
    from public.user_portfolios p
   where p.user_id = v_user_id and p.portfolio_key = p_portfolio_key;
  return v_result;
end;
$function$;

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
  if v_user_id is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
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
    -- First-time save remains an insert. Older clients reset their in-memory
    -- version to zero after remove(), so permit that request to reactivate
    -- only a tombstone; an active row still produces a version conflict.
    insert into public.user_portfolios (user_id, portfolio_key, payload, version)
    values (v_user_id, p_portfolio_key, p_payload, 1)
    on conflict (user_id, portfolio_key) do nothing
    returning version, updated_at into v_version, v_updated_at;

    if v_version is null then
      update public.user_portfolios p
         set payload = p_payload,
             version = p.version + 1,
             updated_at = pg_catalog.now(),
             deleted_at = null
       where p.user_id = v_user_id
         and p.portfolio_key = p_portfolio_key
         and p.deleted_at is not null
      returning p.version, p.updated_at into v_version, v_updated_at;
    end if;
  else
    update public.user_portfolios p
       set payload = p_payload,
           version = p.version + 1,
           updated_at = pg_catalog.now(),
           deleted_at = null
     where p.user_id = v_user_id
       and p.portfolio_key = p_portfolio_key
       and p.version = p_expected_version
    returning p.version, p.updated_at into v_version, v_updated_at;
  end if;

  if v_version is null then
    raise exception 'portfolio_version_conflict' using errcode = '40001';
  end if;
  return pg_catalog.jsonb_build_object('version', v_version, 'updated_at', v_updated_at);
end;
$function$;

create or replace function public.delete_my_portfolio(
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
  v_deleted_at timestamptz;
  v_tombstone_payload jsonb;
begin
  if v_user_id is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if p_expected_version is null or p_expected_version < 0 then
    raise exception 'invalid_expected_version' using errcode = '22023';
  end if;
  if p_portfolio_key is null or p_portfolio_key !~ '^[a-z0-9-]{1,64}$' then
    raise exception 'invalid_portfolio_key' using errcode = '22023';
  end if;

  v_tombstone_payload := pg_catalog.jsonb_build_object(
    'schemaVersion', 1,
    'createdAt', pg_catalog.to_char(
      pg_catalog.clock_timestamp() at time zone 'UTC',
      'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'
    ),
    'initialCapitalMicro', '10000000000',
    'cashMicro', '10000000000',
    'realizedPnlMicro', '0',
    'totalFeesMicro', '0',
    'feeBps', 10,
    'assets', '{}'::jsonb,
    'transactions', '[]'::jsonb
  );

  if p_expected_version = 0 then
    -- Even an account with no cloud row needs a shared tombstone: another
    -- device may still hold an older local-only recovery copy.
    insert into public.user_portfolios (user_id, portfolio_key, payload, version, deleted_at)
    values (v_user_id, p_portfolio_key, v_tombstone_payload, 1, pg_catalog.now())
    on conflict (user_id, portfolio_key) do nothing
    returning version, updated_at into v_version, v_updated_at;

    if v_version is not null then
      return pg_catalog.jsonb_build_object(
        'deleted', true, 'payload', v_tombstone_payload,
        'version', v_version, 'updated_at', v_updated_at
      );
    end if;

    select p.version, p.deleted_at, p.updated_at
      into v_version, v_deleted_at, v_updated_at
      from public.user_portfolios p
     where p.user_id = v_user_id and p.portfolio_key = p_portfolio_key;

    if v_version is not null and v_deleted_at is not null then
      select p.payload into v_tombstone_payload
        from public.user_portfolios p
       where p.user_id = v_user_id and p.portfolio_key = p_portfolio_key;
      return pg_catalog.jsonb_build_object(
        'deleted', true, 'payload', v_tombstone_payload,
        'version', v_version, 'updated_at', v_updated_at
      );
    end if;

    raise exception 'portfolio_version_conflict' using errcode = '40001';
  end if;

  -- Active rows advance the optimistic version. Repeated deletion requests
  -- against an existing tombstone are idempotent and preserve its payload/time.
  update public.user_portfolios p
     set payload = case when p.deleted_at is null then v_tombstone_payload else p.payload end,
         deleted_at = coalesce(p.deleted_at, pg_catalog.now()),
         version = case when p.deleted_at is null then p.version + 1 else p.version end,
         updated_at = case when p.deleted_at is null then pg_catalog.now() else p.updated_at end
   where p.user_id = v_user_id
     and p.portfolio_key = p_portfolio_key
     and p.version = p_expected_version
  returning p.payload, p.version, p.updated_at
       into v_tombstone_payload, v_version, v_updated_at;

  if v_version is null then
    -- A previous request may have committed even if its HTTP response was
    -- lost. If the current row is already deleted, acknowledge that state;
    -- never acknowledge a stale request while an active row exists.
    select p.version, p.deleted_at, p.updated_at
      into v_version, v_deleted_at, v_updated_at
      from public.user_portfolios p
     where p.user_id = v_user_id and p.portfolio_key = p_portfolio_key;

    if v_version is not null and v_deleted_at is not null then
      select p.payload into v_tombstone_payload
        from public.user_portfolios p
       where p.user_id = v_user_id and p.portfolio_key = p_portfolio_key;
      return pg_catalog.jsonb_build_object(
        'deleted', true, 'payload', v_tombstone_payload,
        'version', v_version, 'updated_at', v_updated_at
      );
    end if;

    raise exception 'portfolio_version_conflict' using errcode = '40001';
  end if;

  return pg_catalog.jsonb_build_object(
    'deleted', true, 'payload', v_tombstone_payload,
    'version', v_version, 'updated_at', v_updated_at
  );
end;
$function$;

revoke all on function public.get_my_portfolio(text) from public, anon, authenticated;
revoke all on function public.save_my_portfolio(jsonb, bigint, text) from public, anon, authenticated;
revoke all on function public.delete_my_portfolio(bigint, text) from public, anon, authenticated;
grant execute on function public.get_my_portfolio(text) to authenticated;
grant execute on function public.save_my_portfolio(jsonb, bigint, text) to authenticated;
grant execute on function public.delete_my_portfolio(bigint, text) to authenticated;
