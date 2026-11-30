-- Shared, server-side cache and one global upstream request gate for public Binance Spot data.
-- All cache state is private to the database. Browsers can only call the authenticated
-- Edge Function; its service-role client invokes the four restricted RPC helpers below.

create schema if not exists private authorization postgres;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.market_data_cache (
  cache_key text primary key,
  payload jsonb not null,
  fetched_at timestamptz not null,
  expires_at timestamptz not null,
  stale_until timestamptz not null,
  updated_at timestamptz not null default pg_catalog.clock_timestamp(),
  constraint market_data_cache_key_valid
    check (cache_key ~ '^(ticker:all|history:[A-Z0-9]{2,15}:1d)$'),
  constraint market_data_cache_expiry_valid
    check (expires_at <= stale_until)
);

alter table private.market_data_cache enable row level security;
revoke all on table private.market_data_cache from public, anon, authenticated, service_role;

create table if not exists private.market_data_request_state (
  id smallint primary key default 1 check (id = 1),
  lease_token uuid,
  lease_until timestamptz,
  next_allowed_at timestamptz not null default '-infinity'::timestamptz,
  blocked_until timestamptz,
  consecutive_rate_limits integer not null default 0
    check (consecutive_rate_limits between 0 and 32),
  last_http_status integer,
  updated_at timestamptz not null default pg_catalog.clock_timestamp()
);

alter table private.market_data_request_state enable row level security;
revoke all on table private.market_data_request_state from public, anon, authenticated, service_role;

insert into private.market_data_request_state (id)
values (1)
on conflict (id) do nothing;

create or replace function public.market_data_cache_read(p_cache_key text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_row record;
begin
  if p_cache_key is null
    or p_cache_key !~ '^(ticker:all|history:[A-Z0-9]{2,15}:1d)$' then
    raise exception 'invalid_market_cache_key' using errcode = '22023';
  end if;

  select c.payload, c.fetched_at, c.expires_at, c.stale_until
    into v_row
    from private.market_data_cache c
   where c.cache_key = p_cache_key;

  if not found then
    return null;
  end if;

  return pg_catalog.jsonb_build_object(
    'payload', v_row.payload,
    'fetchedAt', v_row.fetched_at,
    'expiresAt', v_row.expires_at,
    'staleUntil', v_row.stale_until
  );
end;
$function$;

create or replace function public.market_data_cache_write(
  p_cache_key text,
  p_payload jsonb,
  p_ttl_seconds integer,
  p_stale_seconds integer
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_now timestamptz := pg_catalog.clock_timestamp();
begin
  if p_cache_key is null
    or p_cache_key !~ '^(ticker:all|history:[A-Z0-9]{2,15}:1d)$'
    or p_payload is null
    or pg_catalog.octet_length(p_payload::text) > 2000000
    or p_ttl_seconds is null
    or p_ttl_seconds < 5
    or p_ttl_seconds > 86400
    or p_stale_seconds is null
    or p_stale_seconds < p_ttl_seconds
    or p_stale_seconds > 2592000 then
    raise exception 'invalid_market_cache_write' using errcode = '22023';
  end if;

  insert into private.market_data_cache (
    cache_key, payload, fetched_at, expires_at, stale_until, updated_at
  )
  values (
    p_cache_key,
    p_payload,
    v_now,
    v_now + pg_catalog.make_interval(secs => p_ttl_seconds),
    v_now + pg_catalog.make_interval(secs => p_stale_seconds),
    v_now
  )
  on conflict (cache_key) do update
    set payload = excluded.payload,
        fetched_at = excluded.fetched_at,
        expires_at = excluded.expires_at,
        stale_until = excluded.stale_until,
        updated_at = excluded.updated_at;

  return pg_catalog.jsonb_build_object('fetchedAt', v_now);
end;
$function$;

create or replace function public.market_data_acquire_upstream_slot(p_lease_ms integer default 20000)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_lease_token uuid;
  v_retry_at timestamptz;
  v_wait_ms bigint;
begin
  if p_lease_ms is null or p_lease_ms < 1000 or p_lease_ms > 30000 then
    raise exception 'invalid_market_data_lease' using errcode = '22023';
  end if;

  update private.market_data_request_state s
     set lease_token = pg_catalog.gen_random_uuid(),
         lease_until = v_now + (p_lease_ms * interval '1 millisecond'),
         updated_at = v_now
   where s.id = 1
     and (s.lease_until is null or s.lease_until <= v_now)
     and (s.blocked_until is null or s.blocked_until <= v_now)
     and s.next_allowed_at <= v_now
  returning s.lease_token into v_lease_token;

  if found then
    return pg_catalog.jsonb_build_object(
      'acquired', true,
      'token', v_lease_token,
      'retryAfterMs', 0
    );
  end if;

  select
    greatest(
      coalesce(s.lease_until, v_now),
      coalesce(s.blocked_until, v_now),
      s.next_allowed_at
    )
    into v_retry_at
    from private.market_data_request_state s
   where s.id = 1;

  v_wait_ms := greatest(
    250::bigint,
    ceil(pg_catalog.date_part('epoch', v_retry_at - v_now) * 1000)::bigint
  );

  return pg_catalog.jsonb_build_object(
    'acquired', false,
    'retryAfterMs', least(v_wait_ms, 1800000::bigint)
  );
end;
$function$;

create or replace function public.market_data_release_upstream_slot(
  p_lease_token uuid,
  p_http_status integer,
  p_retry_after_ms integer default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_count integer;
  v_base_ms bigint;
  v_backoff_ms bigint;
  v_retry_ms bigint;
begin
  if p_lease_token is null
    or (p_http_status is not null and (p_http_status < 100 or p_http_status > 599))
    or (p_retry_after_ms is not null and p_retry_after_ms < 0) then
    raise exception 'invalid_market_data_release' using errcode = '22023';
  end if;

  select s.consecutive_rate_limits
    into v_count
    from private.market_data_request_state s
   where s.id = 1
     and s.lease_token = p_lease_token
   for update;

  if not found then
    return false;
  end if;

  if p_http_status in (418, 429) then
    v_count := least(v_count + 1, 32);
    v_base_ms := case when p_http_status = 418 then 120000 else 60000 end;
    v_backoff_ms := least(
      v_base_ms * pg_catalog.power(2::numeric, least(v_count - 1, 5))::bigint,
      1800000::bigint
    );
    v_retry_ms := greatest(v_backoff_ms, least(coalesce(p_retry_after_ms, 0), 1800000));
  elsif p_http_status between 200 and 299 then
    v_count := 0;
    v_retry_ms := 0;
  else
    v_retry_ms := null;
  end if;

  update private.market_data_request_state s
     set lease_token = null,
         lease_until = null,
         next_allowed_at = v_now + interval '500 milliseconds',
         blocked_until = case
           when p_http_status in (418, 429)
             then greatest(coalesce(s.blocked_until, v_now), v_now + (v_retry_ms * interval '1 millisecond'))
           when p_http_status between 200 and 299
             then null
           else s.blocked_until
         end,
         consecutive_rate_limits = v_count,
         last_http_status = p_http_status,
         updated_at = v_now
   where s.id = 1
     and s.lease_token = p_lease_token;

  return found;
end;
$function$;

revoke all on function public.market_data_cache_read(text) from public, anon, authenticated;
revoke all on function public.market_data_cache_write(text,jsonb,integer,integer) from public, anon, authenticated;
revoke all on function public.market_data_acquire_upstream_slot(integer) from public, anon, authenticated;
revoke all on function public.market_data_release_upstream_slot(uuid,integer,integer) from public, anon, authenticated;

grant execute on function public.market_data_cache_read(text) to service_role;
grant execute on function public.market_data_cache_write(text,jsonb,integer,integer) to service_role;
grant execute on function public.market_data_acquire_upstream_slot(integer) to service_role;
grant execute on function public.market_data_release_upstream_slot(uuid,integer,integer) to service_role;

comment on table private.market_data_cache is
  'Shared server-side cache for Atlas public Binance Spot tickers and daily candles. Never exposed to browser roles.';
comment on table private.market_data_request_state is
  'Single shared upstream request lease and 418/429 cooldown for Atlas market-data Edge Function.';
