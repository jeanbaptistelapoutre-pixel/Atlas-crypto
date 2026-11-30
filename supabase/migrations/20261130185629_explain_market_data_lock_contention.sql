-- Return a structured reason when the single shared Binance request slot is unavailable.
-- Edge callers can wait briefly for normal lease/spacing contention, but must not
-- wait through an actual 418/429 cooldown.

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
  v_reason text;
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
      'retryAfterMs', 0,
      'reason', 'acquired'
    );
  end if;

  select
    case
      when s.blocked_until > v_now then 'cooldown'
      when s.lease_until > v_now then 'lease_busy'
      when s.next_allowed_at > v_now then 'spacing'
      else 'unavailable'
    end,
    case
      when s.blocked_until > v_now then s.blocked_until
      when s.lease_until > v_now then s.lease_until
      else s.next_allowed_at
    end
    into v_reason, v_retry_at
    from private.market_data_request_state s
   where s.id = 1;

  v_wait_ms := greatest(
    100::bigint,
    ceil(pg_catalog.date_part('epoch', v_retry_at - v_now) * 1000)::bigint
  );

  return pg_catalog.jsonb_build_object(
    'acquired', false,
    'retryAfterMs', least(v_wait_ms, 1800000::bigint),
    'reason', coalesce(v_reason, 'unavailable')
  );
end;
$function$;

revoke all on function public.market_data_acquire_upstream_slot(integer) from public, anon, authenticated;
grant execute on function public.market_data_acquire_upstream_slot(integer) to service_role;
comment on function public.market_data_acquire_upstream_slot(integer) is
  'Acquires the shared Binance upstream lease and reports whether contention is caused by an active lease, normal request spacing, or a 418/429 cooldown.';
