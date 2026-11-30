-- Read-only security regression checks for Atelier cloud portfolios.
-- Run on atelier-atlas-dev. No rows or permissions are modified.
begin;

do $tests$
declare
  v_table_oid oid;
  v_function record;
  v_definition text;
  v_checked integer := 0;
begin
  select c.oid into v_table_oid
  from pg_catalog.pg_class c
  join pg_catalog.pg_namespace n on n.oid=c.relnamespace
  where n.nspname='public' and c.relname='user_portfolios' and c.relkind='r';

  if v_table_oid is null then
    raise exception 'portfolio security test failed: user_portfolios table is missing';
  end if;

  if not (select c.relrowsecurity from pg_catalog.pg_class c where c.oid=v_table_oid) then
    raise exception 'portfolio security test failed: RLS is not enabled';
  end if;

  if has_table_privilege('anon',v_table_oid,'SELECT')
    or has_table_privilege('anon',v_table_oid,'INSERT')
    or has_table_privilege('anon',v_table_oid,'UPDATE')
    or has_table_privilege('anon',v_table_oid,'DELETE')
    or has_table_privilege('authenticated',v_table_oid,'SELECT')
    or has_table_privilege('authenticated',v_table_oid,'INSERT')
    or has_table_privilege('authenticated',v_table_oid,'UPDATE')
    or has_table_privilege('authenticated',v_table_oid,'DELETE')
    or has_table_privilege('service_role',v_table_oid,'SELECT')
    or has_table_privilege('service_role',v_table_oid,'INSERT')
    or has_table_privilege('service_role',v_table_oid,'UPDATE')
    or has_table_privilege('service_role',v_table_oid,'DELETE') then
    raise exception 'portfolio security test failed: direct table privileges are unexpectedly granted';
  end if;

  if has_schema_privilege('anon','private','USAGE')
    or has_schema_privilege('authenticated','private','USAGE')
    or has_function_privilege('anon','private.validate_portfolio_payload(jsonb)','EXECUTE')
    or has_function_privilege('authenticated','private.validate_portfolio_payload(jsonb)','EXECUTE') then
    raise exception 'portfolio security test failed: browser roles can access the private validator';
  end if;

  for v_function in
    select p.oid,p.proname
    from pg_catalog.pg_proc p
    join pg_catalog.pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public'
      and p.proname in ('get_my_portfolio','save_my_portfolio','delete_my_portfolio')
  loop
    v_definition := pg_catalog.pg_get_functiondef(v_function.oid);

    if (select not p.prosecdef from pg_catalog.pg_proc p where p.oid=v_function.oid) then
      raise exception 'portfolio security test failed: % is not SECURITY DEFINER',v_function.proname;
    end if;

    if not exists (
      select 1 from pg_catalog.pg_proc p
      where p.oid=v_function.oid
        and coalesce(p.proconfig,'{}'::text[]) @> array['search_path=""']
    ) then
      raise exception 'portfolio security test failed: % does not pin an empty search_path',v_function.proname;
    end if;

    if pg_catalog.position('auth.uid()' in v_definition)=0
      or pg_catalog.position('v_user_id' in v_definition)=0
      or pg_catalog.position('user_id' in v_definition)=0 then
      raise exception 'portfolio security test failed: % is missing explicit caller identity scoping',v_function.proname;
    end if;

    if has_function_privilege('anon',v_function.oid,'EXECUTE')
      or not has_function_privilege('authenticated',v_function.oid,'EXECUTE') then
      raise exception 'portfolio security test failed: % has unexpected execute grants',v_function.proname;
    end if;

    v_checked := v_checked + 1;
  end loop;

  if v_checked <> 3 then
    raise exception 'portfolio security test failed: expected 3 account-scoped RPCs, checked %',v_checked;
  end if;

  raise notice 'Portfolio security checks passed: RLS, no direct table grants, private validator isolation, pinned search_path and three caller-scoped RPCs.';
end;
$tests$;

rollback;
