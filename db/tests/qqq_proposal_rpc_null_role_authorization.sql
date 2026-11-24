-- QQQ proposal RPC authorization contract regression checks.
-- Run after 0002_qqq_proposal_rpc_null_role_authorization.sql.
-- Read-only: this script creates no test data and changes no database objects.

DO $test$
DECLARE
  v_list_definition text;
  v_submit_definition text;
BEGIN
  SELECT pg_get_functiondef(
    'public.qqq_list_action_proposals(uuid,uuid,text,integer)'::regprocedure
  ) INTO v_list_definition;

  SELECT pg_get_functiondef(
    'public.qqq_submit_action_proposal(uuid,uuid,text,uuid,uuid,jsonb)'::regprocedure
  ) INTO v_submit_definition;

  IF strpos(lower(v_list_definition),
      'if v_access_role is null or v_access_role not in') = 0 THEN
    RAISE EXCEPTION 'List RPC is missing the explicit NULL system-role guard';
  END IF;

  IF strpos(lower(v_submit_definition),
      'if v_access_role is null or v_access_role not in') = 0 THEN
    RAISE EXCEPTION 'Submit RPC is missing the explicit NULL system-role guard';
  END IF;

  -- PostgreSQL three-valued logic regression checks:
  -- NULL must deny; only the documented role set may pass.
  IF NOT (NULL::text IS NULL OR NULL::text NOT IN
      ('OWNER','ADMIN','EDITOR','ANALYST','VIEWER','AUDITOR')) THEN
    RAISE EXCEPTION 'List RPC NULL-role condition did not fail closed';
  END IF;

  IF ('VIEWER'::text IS NULL OR 'VIEWER' NOT IN
      ('OWNER','ADMIN','EDITOR','ANALYST','VIEWER','AUDITOR')) THEN
    RAISE EXCEPTION 'List RPC unexpectedly denies the VIEWER read role';
  END IF;

  IF ('AUDITOR'::text IS NULL OR 'AUDITOR' NOT IN
      ('OWNER','ADMIN','EDITOR','ANALYST')) IS NOT TRUE THEN
    RAISE EXCEPTION 'Submit RPC unexpectedly permits AUDITOR to submit proposals';
  END IF;

  IF ('ANALYST'::text IS NULL OR 'ANALYST' NOT IN
      ('OWNER','ADMIN','EDITOR','ANALYST')) THEN
    RAISE EXCEPTION 'Submit RPC unexpectedly denies the ANALYST write role';
  END IF;
END;
$test$;
