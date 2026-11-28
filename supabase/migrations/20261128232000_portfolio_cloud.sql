-- Atelier Atlas: account-owned cloud portfolios with optimistic concurrency.
-- Run after 20261128230000_profiles.sql in atelier-atlas-dev.

create table if not exists public.user_portfolios (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  portfolio_key text not null default 'spot-main',
  payload jsonb not null,
  version bigint not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint user_portfolios_user_key_unique unique (user_id, portfolio_key),
  constraint user_portfolios_key_format check (portfolio_key ~ '^[a-z0-9-]{1,64}$'),
  constraint user_portfolios_version_positive check (version > 0),
  constraint user_portfolios_payload_object check (jsonb_typeof(payload) = 'object'),
  constraint user_portfolios_schema_version check (payload->>'schemaVersion' = '1'),
  constraint user_portfolios_transactions_array check (coalesce(jsonb_typeof(payload->'transactions') = 'array', false)),
  constraint user_portfolios_transactions_limit check (
    case when jsonb_typeof(payload->'transactions') = 'array'
      then jsonb_array_length(payload->'transactions') <= 10000 else false end
  ),
  constraint user_portfolios_payload_size check (octet_length(payload::text) <= 5242880)
);

create index if not exists user_portfolios_user_updated_idx
  on public.user_portfolios (user_id, updated_at desc);
alter table public.user_portfolios enable row level security;
revoke all on table public.user_portfolios from public, anon, authenticated;

create or replace function public.get_my_portfolio(p_portfolio_key text default 'spot-main')
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_result jsonb;
begin
  if v_user_id is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if p_portfolio_key is null or p_portfolio_key !~ '^[a-z0-9-]{1,64}$' then
    raise exception 'invalid_portfolio_key' using errcode = '22023';
  end if;
  select jsonb_build_object('payload',p.payload,'version',p.version,'updated_at',p.updated_at)
    into v_result from public.user_portfolios p
   where p.user_id=v_user_id and p.portfolio_key=p_portfolio_key;
  return v_result;
end;
$$;

create or replace function public.save_my_portfolio(p_payload jsonb,p_expected_version bigint,p_portfolio_key text default 'spot-main')
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_version bigint;
  v_updated_at timestamptz;
begin
  if v_user_id is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if p_expected_version is null or p_expected_version<0 then
    raise exception 'invalid_expected_version' using errcode = '22023';
  end if;
  if p_portfolio_key is null or p_portfolio_key !~ '^[a-z0-9-]{1,64}$' then
    raise exception 'invalid_portfolio_key' using errcode = '22023';
  end if;
  if p_payload is null
    or jsonb_typeof(p_payload) is distinct from 'object'
    or p_payload->>'schemaVersion' is distinct from '1'
    or jsonb_typeof(p_payload->'transactions') is distinct from 'array'
    or octet_length(p_payload::text)>5242880 then
    raise exception 'invalid_portfolio_payload' using errcode = '22023';
  end if;
  if jsonb_array_length(p_payload->'transactions')>10000 then
    raise exception 'invalid_portfolio_payload' using errcode = '22023';
  end if;
  if p_expected_version=0 then
    insert into public.user_portfolios(user_id,portfolio_key,payload,version)
    values(v_user_id,p_portfolio_key,p_payload,1)
    on conflict(user_id,portfolio_key) do nothing
    returning version,updated_at into v_version,v_updated_at;
  else
    update public.user_portfolios p set payload=p_payload,version=p.version+1,updated_at=now()
     where p.user_id=v_user_id and p.portfolio_key=p_portfolio_key and p.version=p_expected_version
    returning p.version,p.updated_at into v_version,v_updated_at;
  end if;
  if v_version is null then raise exception 'portfolio_version_conflict' using errcode = '40001'; end if;
  return jsonb_build_object('version',v_version,'updated_at',v_updated_at);
end;
$$;

create or replace function public.delete_my_portfolio(p_expected_version bigint,p_portfolio_key text default 'spot-main')
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_deleted integer;
  v_exists boolean;
begin
  if v_user_id is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if p_expected_version is null or p_expected_version<0 then
    raise exception 'invalid_expected_version' using errcode = '22023';
  end if;
  if p_portfolio_key is null or p_portfolio_key !~ '^[a-z0-9-]{1,64}$' then
    raise exception 'invalid_portfolio_key' using errcode = '22023';
  end if;
  if p_expected_version=0 then
    select exists(select 1 from public.user_portfolios p where p.user_id=v_user_id and p.portfolio_key=p_portfolio_key)
      into v_exists;
    if v_exists then raise exception 'portfolio_version_conflict' using errcode = '40001'; end if;
    return jsonb_build_object('deleted',false);
  end if;
  delete from public.user_portfolios p
   where p.user_id=v_user_id and p.portfolio_key=p_portfolio_key and p.version=p_expected_version;
  get diagnostics v_deleted=row_count;
  if v_deleted=0 then raise exception 'portfolio_version_conflict' using errcode = '40001'; end if;
  return jsonb_build_object('deleted',true);
end;
$$;

revoke all on function public.get_my_portfolio(text) from public,anon,authenticated;
revoke all on function public.save_my_portfolio(jsonb,bigint,text) from public,anon,authenticated;
revoke all on function public.delete_my_portfolio(bigint,text) from public,anon,authenticated;
grant execute on function public.get_my_portfolio(text) to authenticated;
grant execute on function public.save_my_portfolio(jsonb,bigint,text) to authenticated;
grant execute on function public.delete_my_portfolio(bigint,text) to authenticated;
