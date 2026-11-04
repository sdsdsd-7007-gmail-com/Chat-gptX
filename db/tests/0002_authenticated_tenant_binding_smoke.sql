-- Runs after 0001_omega_core.sql + 0001 smoke test + 0002_authenticated_tenant_binding.sql.
-- SAFETY: run only on a fresh disposable PostgreSQL cluster, never a shared cluster.
-- This test creates, drops and recreates cluster-wide PostgreSQL roles (including
-- omega_login_a); a fresh database alone does not isolate cluster-wide roles.
-- All identities and data are synthetic. SET SESSION AUTHORIZATION simulates the
-- authenticated database login identity; SET ROLE models the shared application
-- privilege group while preserving session_user.

\set ON_ERROR_STOP on

DO $roles$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'omega_login_a') THEN
        EXECUTE 'CREATE ROLE omega_login_a LOGIN NOINHERIT';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'omega_login_b') THEN
        EXECUTE 'CREATE ROLE omega_login_b LOGIN NOINHERIT';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'omega_login_unmapped') THEN
        EXECUTE 'CREATE ROLE omega_login_unmapped LOGIN NOINHERIT';
    END IF;
END;
$roles$;

GRANT omega_app_ci TO omega_login_a, omega_login_b, omega_login_unmapped;
GRANT EXECUTE ON FUNCTION omega.current_tenant_id() TO omega_app_ci;

-- Provisioning is performed by the trusted database administrator / policy owner.
-- The application role has no privileges on this identity map.
INSERT INTO omega.tenant_database_role (database_role, database_role_oid, tenant_id)
SELECT 'omega_login_a', role_entry.oid, '11111111-1111-4111-8111-111111111111'::uuid
  FROM pg_catalog.pg_roles AS role_entry
 WHERE role_entry.rolname = 'omega_login_a'
UNION ALL
SELECT 'omega_login_b', role_entry.oid, '22222222-2222-4222-8222-222222222222'::uuid
  FROM pg_catalog.pg_roles AS role_entry
 WHERE role_entry.rolname = 'omega_login_b'
ON CONFLICT (database_role) DO UPDATE
SET database_role_oid = EXCLUDED.database_role_oid,
    tenant_id = EXCLUDED.tenant_id;

INSERT INTO omega.audit_event
    (tenant_id, actor_id, subject_id, event_type, correlation_id, payload_sha256)
VALUES
    ('11111111-1111-4111-8111-111111111111',
     'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
     '12121212-1212-4212-8212-121212121212',
     'CREATED',
     'abababab-abab-4bab-8bab-abababababab',
     repeat('c', 64));

-- Tenant A: a client can change app.tenant_id, but it cannot change session_user.
SET SESSION AUTHORIZATION omega_login_a;
SET ROLE omega_app_ci;
BEGIN;
SELECT set_config('app.tenant_id', '22222222-2222-4222-8222-222222222222', true);

DO $tenant_a$
DECLARE
    visible_rows integer;
    affected_rows integer;
    resolved_tenant uuid;
BEGIN
    resolved_tenant := omega.current_tenant_id();
    IF resolved_tenant IS DISTINCT FROM '11111111-1111-4111-8111-111111111111'::uuid THEN
        RAISE EXCEPTION 'Tenant A login resolved to unexpected tenant: %', resolved_tenant;
    END IF;

    SELECT count(*) INTO visible_rows FROM omega.managed_object;
    IF visible_rows <> 1 THEN
        RAISE EXCEPTION 'Tenant A should see exactly one managed object; saw %', visible_rows;
    END IF;

    SELECT count(*) INTO visible_rows
      FROM omega.managed_object
     WHERE tenant_id = '22222222-2222-4222-8222-222222222222';
    IF visible_rows <> 0 THEN
        RAISE EXCEPTION 'Tenant A can read Tenant B rows';
    END IF;

    UPDATE omega.managed_object
       SET object_name = 'Cross-tenant update must not apply'
     WHERE tenant_id = '22222222-2222-4222-8222-222222222222';
    GET DIAGNOSTICS affected_rows = ROW_COUNT;
    IF affected_rows <> 0 THEN
        RAISE EXCEPTION 'Tenant A updated Tenant B rows';
    END IF;

    DELETE FROM omega.managed_object
     WHERE tenant_id = '22222222-2222-4222-8222-222222222222';
    GET DIAGNOSTICS affected_rows = ROW_COUNT;
    IF affected_rows <> 0 THEN
        RAISE EXCEPTION 'Tenant A deleted Tenant B rows';
    END IF;

    BEGIN
        INSERT INTO omega.managed_object
            (tenant_id, object_code, object_type, object_name, owner_id)
        VALUES
            ('22222222-2222-4222-8222-222222222222',
             'CROSS_TENANT_INSERT_A', 'PROJECT', 'Must be rejected',
             'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
        RAISE EXCEPTION 'Tenant A inserted a Tenant B row';
    EXCEPTION
        WHEN insufficient_privilege THEN
            NULL;
    END;

    IF has_table_privilege(current_user, 'omega.tenant_database_role', 'SELECT') THEN
        RAISE EXCEPTION 'Runtime role can read the tenant identity map';
    END IF;
    IF has_table_privilege(current_user, 'omega.audit_event', 'UPDATE')
       OR has_table_privilege(current_user, 'omega.audit_event', 'DELETE')
       OR has_table_privilege(current_user, 'omega.audit_event', 'TRUNCATE') THEN
        RAISE EXCEPTION 'Runtime role has an audit mutation privilege';
    END IF;
    IF NOT has_table_privilege(current_user, 'omega.audit_event', 'INSERT') THEN
        RAISE EXCEPTION 'Runtime role should retain scoped audit INSERT access';
    END IF;

    BEGIN
        EXECUTE 'SET ROLE omega_policy_owner';
        RAISE EXCEPTION 'Runtime role unexpectedly assumed the policy-owner role';
    EXCEPTION
        WHEN insufficient_privilege THEN
            NULL;
    END;
END;
$tenant_a$;
COMMIT;
RESET ROLE;
RESET SESSION AUTHORIZATION;

-- Tenant B: same application group role, different authenticated database login.
SET SESSION AUTHORIZATION omega_login_b;
SET ROLE omega_app_ci;
BEGIN;
SELECT set_config('app.tenant_id', '11111111-1111-4111-8111-111111111111', true);

DO $tenant_b$
DECLARE
    visible_rows integer;
    resolved_tenant uuid;
BEGIN
    resolved_tenant := omega.current_tenant_id();
    IF resolved_tenant IS DISTINCT FROM '22222222-2222-4222-8222-222222222222'::uuid THEN
        RAISE EXCEPTION 'Tenant B login resolved to unexpected tenant: %', resolved_tenant;
    END IF;

    SELECT count(*) INTO visible_rows FROM omega.managed_object;
    IF visible_rows <> 1 THEN
        RAISE EXCEPTION 'Tenant B should see exactly one managed object; saw %', visible_rows;
    END IF;

    SELECT count(*) INTO visible_rows
      FROM omega.managed_object
     WHERE tenant_id = '11111111-1111-4111-8111-111111111111';
    IF visible_rows <> 0 THEN
        RAISE EXCEPTION 'Tenant B can read Tenant A rows';
    END IF;
END;
$tenant_b$;
COMMIT;
RESET ROLE;
RESET SESSION AUTHORIZATION;

-- An authenticated but unmapped login fails closed: no tenant, no rows, no writes.
SET SESSION AUTHORIZATION omega_login_unmapped;
SET ROLE omega_app_ci;
BEGIN;

DO $unmapped$
DECLARE
    visible_rows integer;
BEGIN
    IF omega.current_tenant_id() IS NOT NULL THEN
        RAISE EXCEPTION 'Unmapped login unexpectedly resolved to a tenant';
    END IF;

    SELECT count(*) INTO visible_rows FROM omega.managed_object;
    IF visible_rows <> 0 THEN
        RAISE EXCEPTION 'Unmapped login must see zero tenant rows; saw %', visible_rows;
    END IF;

    BEGIN
        INSERT INTO omega.managed_object
            (tenant_id, object_code, object_type, object_name, owner_id)
        VALUES
            ('11111111-1111-4111-8111-111111111111',
             'UNMAPPED_INSERT', 'PROJECT', 'Must be rejected',
             'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
        RAISE EXCEPTION 'Unmapped login unexpectedly inserted a tenant row';
    EXCEPTION
        WHEN insufficient_privilege THEN
            NULL;
    END;
END;
$unmapped$;
COMMIT;
RESET ROLE;
RESET SESSION AUTHORIZATION;

-- A dropped and recreated login with the same name must not inherit the old tenant.
DO $role_recreation$
DECLARE
    original_oid oid;
    replacement_oid oid;
BEGIN
    SELECT database_role_oid
      INTO STRICT original_oid
      FROM omega.tenant_database_role
     WHERE database_role = 'omega_login_a';

    EXECUTE 'DROP ROLE omega_login_a';
    EXECUTE 'CREATE ROLE omega_login_a LOGIN NOINHERIT';
    EXECUTE 'GRANT omega_app_ci TO omega_login_a';

    SELECT oid
      INTO STRICT replacement_oid
      FROM pg_catalog.pg_roles
     WHERE rolname = 'omega_login_a';

    IF replacement_oid = original_oid THEN
        RAISE EXCEPTION 'Recreated login unexpectedly reused the prior role OID';
    END IF;
END;
$role_recreation$;

SET SESSION AUTHORIZATION omega_login_a;
SET ROLE omega_app_ci;
BEGIN;
DO $recreated_login$
DECLARE
    visible_rows integer;
BEGIN
    IF omega.current_tenant_id() IS NOT NULL THEN
        RAISE EXCEPTION 'Recreated login inherited the prior tenant mapping';
    END IF;
    SELECT count(*) INTO visible_rows FROM omega.managed_object;
    IF visible_rows <> 0 THEN
        RAISE EXCEPTION 'Recreated login must see zero tenant rows; saw %', visible_rows;
    END IF;
END;
$recreated_login$;
COMMIT;
RESET ROLE;
RESET SESSION AUTHORIZATION;

-- The append-only audit triggers must block UPDATE, DELETE and TRUNCATE.
-- Run as the disposable CI database owner to prove the triggers are independent
-- of the runtime role's narrower table grants.
DO $audit_immutability$
DECLARE
    retained_rows integer;
    retained_type text;
BEGIN
    BEGIN
        UPDATE omega.audit_event
           SET event_type = 'TAMPERED'
         WHERE correlation_id = 'abababab-abab-4bab-8bab-abababababab';
        RAISE EXCEPTION 'Audit UPDATE unexpectedly succeeded';
    EXCEPTION
        WHEN SQLSTATE '55000' THEN
            NULL;
    END;

    BEGIN
        DELETE FROM omega.audit_event
         WHERE correlation_id = 'abababab-abab-4bab-8bab-abababababab';
        RAISE EXCEPTION 'Audit DELETE unexpectedly succeeded';
    EXCEPTION
        WHEN SQLSTATE '55000' THEN
            NULL;
    END;

    BEGIN
        EXECUTE 'TRUNCATE TABLE omega.audit_event';
        RAISE EXCEPTION 'Audit TRUNCATE unexpectedly succeeded';
    EXCEPTION
        WHEN SQLSTATE '55000' THEN
            NULL;
    END;

    SELECT count(*), max(event_type)
      INTO retained_rows, retained_type
      FROM omega.audit_event
     WHERE correlation_id = 'abababab-abab-4bab-8bab-abababababab';

    IF retained_rows <> 1 OR retained_type <> 'CREATED' THEN
        RAISE EXCEPTION 'Audit event was not retained unchanged';
    END IF;
END;
$audit_immutability$;


-- Verify that every tenant-scoped table is protected, not only the table
-- exercised above. Also reject extra permissive policies that could OR-widen
-- access around tenant_isolation.
DO $rls_catalog$
DECLARE
    expected_tables text[] := ARRAY[
        'principal', 'source_record', 'evidence_record', 'managed_object',
        'project', 'capability', 'capability_assessment', 'risk',
        'assumption', 'assumption_evidence', 'decision_record',
        'decision_option', 'decision_assessment', 'metric_definition',
        'metric_observation', 'enterprise_memory', 'entity_relationship',
        'audit_event'
    ];
    table_name text;
    target_oid oid;
    rls_enabled boolean;
    force_rls_enabled boolean;
    policy_count integer;
    policy_name text;
    policy_command "char";
    policy_using text;
    policy_check text;
BEGIN
    FOREACH table_name IN ARRAY expected_tables
    LOOP
        SELECT c.oid, c.relrowsecurity, c.relforcerowsecurity
          INTO STRICT target_oid, rls_enabled, force_rls_enabled
          FROM pg_catalog.pg_class AS c
          JOIN pg_catalog.pg_namespace AS n ON n.oid = c.relnamespace
         WHERE n.nspname = 'omega'
           AND c.relname = table_name
           AND c.relkind = 'r';

        IF NOT (rls_enabled AND force_rls_enabled) THEN
            RAISE EXCEPTION 'RLS and FORCE RLS must both be enabled on omega.%', table_name;
        END IF;

        SELECT count(*)
          INTO policy_count
          FROM pg_catalog.pg_policy AS p
         WHERE p.polrelid = target_oid;
        IF policy_count <> 1 THEN
            RAISE EXCEPTION 'omega.% must have exactly one RLS policy; found %',
                table_name, policy_count;
        END IF;

        SELECT p.polname, p.polcmd,
               pg_catalog.pg_get_expr(p.polqual, p.polrelid),
               pg_catalog.pg_get_expr(p.polwithcheck, p.polrelid)
          INTO policy_name, policy_command, policy_using, policy_check
          FROM pg_catalog.pg_policy AS p
         WHERE p.polrelid = target_oid;

        -- pg_get_expr may omit the omega schema qualifier when it is visible
        -- in search_path, and may wrap the complete expression in parentheses.
        -- Normalize only whitespace and redundant parentheses; retain operators,
        -- identifiers and function names so any widened policy still fails.
        IF policy_name <> 'tenant_isolation' OR policy_command <> '*'
           OR regexp_replace(coalesce(policy_using, ''), '[[:space:]()]', '', 'g')
                NOT IN ('tenant_id=omega.current_tenant_id', 'tenant_id=current_tenant_id')
           OR regexp_replace(coalesce(policy_check, ''), '[[:space:]()]', '', 'g')
                NOT IN ('tenant_id=omega.current_tenant_id', 'tenant_id=current_tenant_id') THEN
            RAISE EXCEPTION 'omega.% has an unexpected tenant RLS policy definition',
                table_name;
        END IF;
    END LOOP;
END;
$rls_catalog$;

SELECT 'omega authenticated tenant binding and audit immutability tests: PASS' AS result;
