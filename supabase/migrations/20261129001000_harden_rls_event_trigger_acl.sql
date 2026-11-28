-- The DEV project has a database-level event trigger that automatically
-- enables RLS on newly created public tables. It is not an application RPC.
-- Keep the event-trigger attachment intact while removing browser-role access.
-- Production may not have this optional helper installed, so this is idempotent.

DO $$
BEGIN
  IF to_regprocedure('public.rls_auto_enable()') IS NOT NULL THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated';
  END IF;
END;
$$;
