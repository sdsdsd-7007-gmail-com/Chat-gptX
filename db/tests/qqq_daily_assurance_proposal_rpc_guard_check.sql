-- Read-only contract test for the scheduled QQQ daily assurance function.
-- Run after 0003_qqq_daily_assurance_proposal_rpc_guard_check.sql.

DO $test$
DECLARE
  v_definition text;
  v_guarded_rpcs integer;
BEGIN
  SELECT pg_get_functiondef(
    'omega.record_qqq_autopilot_health_check()'::regprocedure
  ) INTO v_definition;

  IF strpos(lower(v_definition), 'proposal_rpc_null_role_guard') = 0 THEN
    RAISE EXCEPTION 'Daily assurance does not report the proposal RPC guard';
  END IF;

  IF strpos(lower(v_definition), 'and v_proposal_rpc_guard_ok') = 0 THEN
    RAISE EXCEPTION 'Daily assurance does not fail HOLD when the proposal RPC guard is missing';
  END IF;

  SELECT count(*) INTO v_guarded_rpcs
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname IN ('qqq_list_action_proposals','qqq_submit_action_proposal')
    AND p.prosecdef
    AND p.proconfig @> ARRAY['search_path=pg_catalog, omega']::text[]
    AND has_function_privilege('service_role', p.oid, 'EXECUTE')
    AND NOT has_function_privilege('anon', p.oid, 'EXECUTE')
    AND NOT has_function_privilege('authenticated', p.oid, 'EXECUTE')
    AND strpos(
      lower(pg_get_functiondef(p.oid)),
      'if v_access_role is null or v_access_role not in'
    ) > 0;

  IF v_guarded_rpcs <> 2 THEN
    RAISE EXCEPTION 'Expected two hardened proposal RPCs; found %', v_guarded_rpcs;
  END IF;
END;
$test$;
