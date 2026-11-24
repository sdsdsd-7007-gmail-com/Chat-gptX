-- QQQ proposal RPC authorization hardening.
-- Preserve each deployed function definition and change only its missing-role guard.
-- Fail closed if the deployed source differs from the expected reviewed baseline.

DO $migration$
DECLARE
  v_item record;
  v_definition text;
  v_old_clause text;
  v_new_clause text;
  v_position integer;
BEGIN
  FOR v_item IN
    SELECT *
    FROM (VALUES
      (
        'public.qqq_list_action_proposals(uuid,uuid,text,integer)'::text,
        $old_list$  if v_access_role not in ('OWNER','ADMIN','EDITOR','ANALYST','VIEWER','AUDITOR') then$old_list$::text,
        $new_list$  if v_access_role is null or v_access_role not in ('OWNER','ADMIN','EDITOR','ANALYST','VIEWER','AUDITOR') then$new_list$::text
      ),
      (
        'public.qqq_submit_action_proposal(uuid,uuid,text,uuid,uuid,jsonb)'::text,
        $old_submit$  if v_access_role not in ('OWNER','ADMIN','EDITOR','ANALYST') then$old_submit$::text,
        $new_submit$  if v_access_role is null or v_access_role not in ('OWNER','ADMIN','EDITOR','ANALYST') then$new_submit$::text
      )
    ) AS expected(signature, old_clause, new_clause)
  LOOP
    EXECUTE 'SELECT pg_get_functiondef($1::regprocedure)'
      INTO v_definition
      USING v_item.signature;

    IF v_definition IS NULL THEN
      RAISE EXCEPTION 'Required QQQ RPC does not exist: %', v_item.signature;
    END IF;

    v_old_clause := v_item.old_clause;
    v_new_clause := v_item.new_clause;
    v_position := strpos(v_definition, v_old_clause);

    IF v_position = 0 THEN
      RAISE EXCEPTION
        'Expected authorization clause not found in %. No change applied to this function.',
        v_item.signature;
    END IF;

    IF strpos(substr(v_definition, v_position + length(v_old_clause)), v_old_clause) > 0 THEN
      RAISE EXCEPTION
        'Authorization clause is ambiguous in %. No change applied to this function.',
        v_item.signature;
    END IF;

    v_definition := overlay(
      v_definition
      placing v_new_clause
      from v_position
      for length(v_old_clause)
    );

    EXECUTE v_definition;

    EXECUTE 'SELECT pg_get_functiondef($1::regprocedure)'
      INTO v_definition
      USING v_item.signature;

    IF strpos(lower(v_definition), lower(v_new_clause)) = 0 THEN
      RAISE EXCEPTION 'Post-update verification failed for %', v_item.signature;
    END IF;
  END LOOP;
END;
$migration$;
