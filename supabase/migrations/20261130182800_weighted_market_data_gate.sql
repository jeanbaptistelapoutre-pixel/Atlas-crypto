-- Differentiate the global upstream minimum interval by endpoint weight.
-- Ticker batches are heavier than one daily-candle request; both still share one lease.

drop function public.market_data_release_upstream_slot(uuid,integer,integer);

create function public.market_data_release_upstream_slot(
  p_lease_token uuid,
  p_http_status integer,
  p_retry_after_ms integer default null,
  p_min_interval_ms integer default 1000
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
    or (p_retry_after_ms is not null and p_retry_after_ms < 0)
    or p_min_interval_ms is null
    or p_min_interval_ms < 250
    or p_min_interval_ms > 5000 then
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
         next_allowed_at = v_now + (p_min_interval_ms * interval '1 millisecond'),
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

revoke all on function public.market_data_release_upstream_slot(uuid,integer,integer,integer) from public, anon, authenticated;
grant execute on function public.market_data_release_upstream_slot(uuid,integer,integer,integer) to service_role;
comment on function public.market_data_release_upstream_slot(uuid,integer,integer,integer) is
  'Releases the shared upstream lease, records 418/429 backoff, and applies endpoint-specific minimum request spacing.';
