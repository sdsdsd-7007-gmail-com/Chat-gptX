-- QQQ OMEGA X — authenticated database-session tenant binding.
-- Migration: 0002_authenticated_tenant_binding.sql
-- Apply after 0001_omega_core.sql and before any application role receives access.
-- The caller-writable app.tenant_id GUC is deliberately removed from tenant RLS policies.
-- This migration is a non-production design candidate until independently reviewed.

BEGIN;

DO $policy_owner_role$
BEGIN
    IF NOT coalesce(
        (SELECT role_entry.rolsuper
           FROM pg_catalog.pg_roles AS role_entry
          WHERE role_entry.rolname = current_user),
        false
    ) THEN
        RAISE EXCEPTION '0002_authenticated_tenant_binding.sql must be run by a PostgreSQL superuser';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'omega_policy_owner'
    ) THEN
        EXECUTE 'CREATE ROLE omega_policy_owner NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS';
    ELSIF EXISTS (
        SELECT 1
          FROM pg_catalog.pg_roles
         WHERE rolname = 'omega_policy_owner'
           AND (rolcanlogin OR rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls)
    ) THEN
        RAISE EXCEPTION 'omega_policy_owner exists with unsafe role attributes';
    END IF;

    -- No login/group role may inherit or SET ROLE to the policy owner.
    IF EXISTS (
        SELECT 1
          FROM pg_catalog.pg_auth_members AS membership
          JOIN pg_catalog.pg_roles AS granted_role
            ON granted_role.oid = membership.roleid
         WHERE granted_role.rolname = 'omega_policy_owner'
    ) THEN
        RAISE EXCEPTION 'omega_policy_owner must not be granted to any other role';
    END IF;
END;
$policy_owner_role$;

GRANT USAGE, CREATE ON SCHEMA omega TO omega_policy_owner;

-- One authenticated PostgreSQL login identity maps to exactly one tenant.
-- Runtime group roles may be reached with SET ROLE; RLS binds to session_user,
-- which remains the actual login identity across SET ROLE.
CREATE TABLE omega.tenant_database_role (
    database_role name PRIMARY KEY,
    database_role_oid oid NOT NULL,
    tenant_id     uuid NOT NULL REFERENCES omega.tenant (tenant_id) ON DELETE RESTRICT,
    created_at    timestamptz NOT NULL DEFAULT transaction_timestamp()
);

ALTER TABLE omega.tenant_database_role OWNER TO omega_policy_owner;
REVOKE ALL PRIVILEGES ON TABLE omega.tenant_database_role FROM PUBLIC;

-- SECURITY DEFINER is narrowly scoped to the non-login policy owner.
-- search_path is fixed and pg_temp is last; the table is schema-qualified.
-- An unregistered login returns NULL, causing every tenant policy to fail closed.
CREATE OR REPLACE FUNCTION omega.current_tenant_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, omega, pg_temp
AS $function$
    SELECT binding.tenant_id
      FROM omega.tenant_database_role AS binding
     WHERE binding.database_role = session_user
       AND binding.database_role_oid = (
           SELECT role_entry.oid
             FROM pg_catalog.pg_roles AS role_entry
            WHERE role_entry.rolname = session_user
       )
$function$;

ALTER FUNCTION omega.current_tenant_id() OWNER TO omega_policy_owner;
REVOKE ALL PRIVILEGES ON FUNCTION omega.current_tenant_id() FROM PUBLIC;

-- Replace the legacy client-writable GUC policy on every tenant-scoped table.
-- The function reads session_user, not current_user, current_setting or model input.
DO $rls$
DECLARE
    table_name text;
BEGIN
    FOREACH table_name IN ARRAY ARRAY[
        'principal', 'source_record', 'evidence_record', 'managed_object',
        'project', 'capability', 'capability_assessment', 'risk',
        'assumption', 'assumption_evidence', 'decision_record',
        'decision_option', 'decision_assessment', 'metric_definition',
        'metric_observation', 'enterprise_memory', 'entity_relationship',
        'audit_event'
    ]
    LOOP
        EXECUTE format(
            'DROP POLICY IF EXISTS tenant_isolation ON omega.%I',
            table_name
        );
        EXECUTE format(
            'CREATE POLICY tenant_isolation ON omega.%I USING (tenant_id = omega.current_tenant_id()) WITH CHECK (tenant_id = omega.current_tenant_id())',
            table_name
        );
    END LOOP;
END;
$rls$;

-- A protected append-only audit table: runtime grants remain SELECT/INSERT only,
-- and the database also rejects mutation even if a future grant is accidentally added.
CREATE OR REPLACE FUNCTION omega.reject_audit_event_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
    RAISE EXCEPTION 'omega.audit_event is append-only'
        USING ERRCODE = '55000';
END;
$function$;

-- Keep this trigger function owned by the migration/schema owner so that the
-- migration executor can create the triggers; PUBLIC execution is still revoked.
REVOKE ALL PRIVILEGES ON FUNCTION omega.reject_audit_event_mutation() FROM PUBLIC;

CREATE TRIGGER audit_event_no_update_delete
    BEFORE UPDATE OR DELETE ON omega.audit_event
    FOR EACH ROW
    EXECUTE FUNCTION omega.reject_audit_event_mutation();

CREATE TRIGGER audit_event_no_truncate
    BEFORE TRUNCATE ON omega.audit_event
    FOR EACH STATEMENT
    EXECUTE FUNCTION omega.reject_audit_event_mutation();

REVOKE CREATE ON SCHEMA omega FROM omega_policy_owner;

COMMENT ON TABLE omega.tenant_database_role IS
    'Restricted identity map from authenticated PostgreSQL login role (session_user) to one tenant; never grant runtime access.';
COMMENT ON FUNCTION omega.current_tenant_id() IS
    'Returns the tenant bound to the authenticated database login session_user; NULL for an unmapped login.';
COMMENT ON FUNCTION omega.reject_audit_event_mutation() IS
    'Blocks UPDATE, DELETE and TRUNCATE against the append-only audit_event table.';

COMMIT;
