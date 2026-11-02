-- Runs against a fresh PostgreSQL 18.6 test database after 0001_omega_core.sql.
\set ON_ERROR_STOP on

INSERT INTO omega.tenant (tenant_id, tenant_code, display_name) VALUES
('11111111-1111-4111-8111-111111111111', 'TENANT_A', 'Tenant A'),
('22222222-2222-4222-8222-222222222222', 'TENANT_B', 'Tenant B');

INSERT INTO omega.principal (tenant_id, principal_id, principal_code, display_name, principal_type) VALUES
('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'OWNER_A', 'Owner A', 'HUMAN'),
('22222222-2222-4222-8222-222222222222', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'OWNER_B', 'Owner B', 'HUMAN');

INSERT INTO omega.source_record
    (tenant_id, source_id, source_code, source_class, source_uri, retrieved_at, rights_status, content_sha256)
VALUES
('11111111-1111-4111-8111-111111111111', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
 'SRC_A', 'MARKET_AND_OPERATIONAL', 'https://example.invalid/source-a',
 transaction_timestamp(), 'ALLOWED', repeat('a', 64)),
('22222222-2222-4222-8222-222222222222', 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
 'SRC_B', 'MARKET_AND_OPERATIONAL', 'https://example.invalid/source-b',
 transaction_timestamp(), 'ALLOWED', repeat('b', 64));

INSERT INTO omega.evidence_record
    (tenant_id, evidence_id, source_id, evidence_code, evidence_class, claim_summary, reference_locator, captured_at, confidence)
VALUES
('11111111-1111-4111-8111-111111111111', 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'EVID_A', 'VERIFIED',
 'Synthetic test evidence for tenant A', 'fixture://A/1', transaction_timestamp(), 0.95),
('22222222-2222-4222-8222-222222222222', 'ffffffff-ffff-4fff-8fff-ffffffffffff',
 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'EVID_B', 'VERIFIED',
 'Synthetic test evidence for tenant B', 'fixture://B/1', transaction_timestamp(), 0.95);

INSERT INTO omega.managed_object
    (tenant_id, object_id, object_code, object_type, object_name, owner_id)
VALUES
('11111111-1111-4111-8111-111111111111', '12121212-1212-4212-8212-121212121212',
 'PROJECT_A', 'PROJECT', 'Project A', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
('22222222-2222-4222-8222-222222222222', '23232323-2323-4232-8232-232323232323',
 'PROJECT_B', 'PROJECT', 'Project B', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');

INSERT INTO omega.project (tenant_id, object_id, project_domain)
VALUES
('11111111-1111-4111-8111-111111111111', '12121212-1212-4212-8212-121212121212', 'SYNTHETIC_TEST'),
('22222222-2222-4222-8222-222222222222', '23232323-2323-4232-8232-232323232323', 'SYNTHETIC_TEST');

INSERT INTO omega.metric_definition
    (tenant_id, metric_id, metric_code, metric_name, definition_text, formula_text, unit, grain_definition, owner_id)
VALUES
('11111111-1111-4111-8111-111111111111', '34343434-3434-4434-8434-343434343434',
 'TEST_PROGRESS', 'Synthetic progress', 'Test actual against target', 'actual / target', 'unit', 'project per test period',
 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');

INSERT INTO omega.metric_observation
    (tenant_id, metric_id, object_id, period_start, period_end, observed_value, target_value, evidence_id, confidence, quality_state)
VALUES
('11111111-1111-4111-8111-111111111111', '34343434-3434-4434-8434-343434343434',
 '12121212-1212-4212-8212-121212121212',
 '2026-11-01 00:00:00+00', '2026-11-02 00:00:00+00', 120, 100,
 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', 0.99, 'VALID');

DO $smoke$
DECLARE
    pct numeric;
BEGIN
    SELECT progress_pct INTO pct
      FROM omega.navigation_metric
     WHERE tenant_id = '11111111-1111-4111-8111-111111111111'
       AND metric_code = 'TEST_PROGRESS';
    IF pct IS NULL OR pct <> 120 THEN
        RAISE EXCEPTION 'Expected derived progress_pct=120, got %', pct;
    END IF;
END;
$smoke$;

DO $role$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'omega_app_ci') THEN
        EXECUTE 'CREATE ROLE omega_app_ci NOLOGIN';
    END IF;
END;
$role$;

GRANT USAGE ON SCHEMA omega TO omega_app_ci;
GRANT SELECT, INSERT, UPDATE, DELETE ON
    omega.principal, omega.source_record, omega.evidence_record, omega.managed_object,
    omega.project, omega.capability, omega.capability_assessment, omega.risk,
    omega.assumption, omega.assumption_evidence, omega.decision_record,
    omega.decision_option, omega.decision_assessment, omega.metric_definition,
    omega.metric_observation, omega.enterprise_memory, omega.entity_relationship
TO omega_app_ci;
GRANT SELECT ON omega.navigation_metric, omega.metric_velocity TO omega_app_ci;
GRANT SELECT, INSERT ON omega.audit_event TO omega_app_ci;

SET ROLE omega_app_ci;
BEGIN;
SELECT set_config('app.tenant_id', '11111111-1111-4111-8111-111111111111', true);

DO $tenant_test$
DECLARE
    visible_rows integer;
BEGIN
    SELECT count(*) INTO visible_rows FROM omega.managed_object;
    IF visible_rows <> 1 THEN
        RAISE EXCEPTION 'Tenant A should see exactly one managed object; saw %', visible_rows;
    END IF;

    IF has_table_privilege(current_user, 'omega.audit_event', 'UPDATE')
       OR has_table_privilege(current_user, 'omega.audit_event', 'DELETE') THEN
        RAISE EXCEPTION 'Runtime role must not update or delete audit events';
    END IF;

    BEGIN
        INSERT INTO omega.managed_object
            (tenant_id, object_code, object_type, object_name, owner_id)
        VALUES
            ('22222222-2222-4222-8222-222222222222', 'CROSS_TENANT_WRITE',
             'PROJECT', 'Must be rejected', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
        RAISE EXCEPTION 'Cross-tenant insert unexpectedly succeeded';
    EXCEPTION
        WHEN insufficient_privilege THEN
            NULL;
    END;
END;
$tenant_test$;
COMMIT;

BEGIN;
DO $missing_context$
DECLARE
    visible_rows integer;
BEGIN
    SELECT count(*) INTO visible_rows FROM omega.managed_object;
    IF visible_rows <> 0 THEN
        RAISE EXCEPTION 'Missing tenant context must fail closed; saw % rows', visible_rows;
    END IF;
END;
$missing_context$;
ROLLBACK;
RESET ROLE;

SELECT 'omega core smoke tests: PASS' AS result;
