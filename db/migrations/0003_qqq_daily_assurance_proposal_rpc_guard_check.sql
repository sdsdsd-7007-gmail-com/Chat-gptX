-- Extend the scheduled QQQ assurance routine to detect loss of the proposal RPC NULL-role guards.
-- This is fail-closed: abort if the deployed health-check function differs from the reviewed baseline.

DO $migration$
DECLARE
  v_definition text;
  v_item record;
  v_position integer;
BEGIN
  SELECT pg_get_functiondef(
    'omega.record_qqq_autopilot_health_check()'::regprocedure
  ) INTO v_definition;

  IF v_definition IS NULL THEN
    RAISE EXCEPTION 'QQQ daily assurance function is missing';
  END IF;

  FOR v_item IN
    SELECT *
    FROM (VALUES
      (
        $old1$  v_policy_ok boolean := false;$old1$::text,
        $new1$  v_policy_ok boolean := false;
  v_proposal_rpc_guard_ok boolean := false;$new1$::text
      ),
      (
        $old2$  v_checks := jsonb_build_object($old2$::text,
        $new2$  SELECT
    count(*) = 2
    AND coalesce(
      bool_and(
        p.prosecdef
        AND p.proconfig @> ARRAY['search_path=pg_catalog, omega']::text[]
        AND has_function_privilege('service_role', p.oid, 'EXECUTE')
        AND NOT has_function_privilege('anon', p.oid, 'EXECUTE')
        AND NOT has_function_privilege('authenticated', p.oid, 'EXECUTE')
        AND position(
          'if v_access_role is null or v_access_role not in'
          IN lower(pg_get_functiondef(p.oid))
        ) > 0
      ),
      false
    )
  INTO v_proposal_rpc_guard_ok
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname IN ('qqq_list_action_proposals','qqq_submit_action_proposal');

  v_checks := jsonb_build_object($new2$::text
      ),
      (
        $old3$    'service_role_only_policy', v_backend_policy,$old3$::text,
        $new3$    'service_role_only_policy', v_backend_policy,
    'proposal_rpc_null_role_guard', v_proposal_rpc_guard_ok,$new3$::text
      ),
      (
        $old4$  elsif not (coalesce(v_table_rls,false) and v_backend_policy and v_agent_ok and v_policy_ok)
        or v_grant_count>0 or v_run_count>0 then$old4$::text,
        $new4$  elsif not (coalesce(v_table_rls,false) and v_backend_policy and v_agent_ok and v_policy_ok and v_proposal_rpc_guard_ok)
        or v_grant_count>0 or v_run_count>0 then$new4$::text
      )
    ) AS patches(old_text, new_text)
  LOOP
    v_position := strpos(v_definition, v_item.old_text);
    IF v_position = 0 THEN
      RAISE EXCEPTION 'Expected source segment not found in QQQ daily assurance function';
    END IF;
    IF strpos(substr(v_definition, v_position + length(v_item.old_text)), v_item.old_text) > 0 THEN
      RAISE EXCEPTION 'Expected source segment is ambiguous in QQQ daily assurance function';
    END IF;
    v_definition := overlay(
      v_definition
      placing v_item.new_text
      from v_position
      for length(v_item.old_text)
    );
  END LOOP;

  EXECUTE v_definition;

  SELECT pg_get_functiondef(
    'omega.record_qqq_autopilot_health_check()'::regprocedure
  ) INTO v_definition;

  IF strpos(lower(v_definition), 'proposal_rpc_null_role_guard') = 0
     OR strpos(lower(v_definition), 'v_proposal_rpc_guard_ok') = 0
     OR strpos(lower(v_definition), 'and v_proposal_rpc_guard_ok') = 0 THEN
    RAISE EXCEPTION 'Post-update verification failed for QQQ daily assurance function';
  END IF;
END;
$migration$;
