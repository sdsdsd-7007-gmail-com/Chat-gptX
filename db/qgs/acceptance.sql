-- PostgreSQL integration acceptance tests for 001_qgs_core.sql.
-- Synthetic fixtures only. Run as database administrator in a disposable DB.
-- The transaction is rolled back; only the NOLOGIN test role and scoped grants persist.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'qgs_test_app') THEN
    CREATE ROLE qgs_test_app NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
  END IF;
END $$;
GRANT USAGE ON SCHEMA qgs TO qgs_test_app;
GRANT SELECT, INSERT ON qgs.engagement TO qgs_test_app;
GRANT SELECT ON qgs.audit_event TO qgs_test_app;
GRANT EXECUTE ON FUNCTION qgs.current_organization_id() TO qgs_test_app;
GRANT EXECUTE ON FUNCTION qgs.assert_approved_action(uuid,text,text) TO qgs_test_app;

BEGIN;
INSERT INTO qgs.organization (organization_id, legal_name) VALUES
 ('10000000-0000-4000-8000-000000000001','QGS Test Tenant A'),
 ('20000000-0000-4000-8000-000000000002','QGS Test Tenant B');
INSERT INTO qgs.principal (organization_id, principal_id, external_subject, display_name) VALUES
 ('10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000011','tenant-a-admin','Tenant A Admin'),
 ('10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000012','tenant-a-owner','Control / CAPA Owner'),
 ('10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000013','tenant-a-reviewer','Independent Reviewer'),
 ('10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000014','tenant-a-requester','Release Requester'),
 ('10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000015','tenant-a-approver-1','Release Approver 1'),
 ('10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000016','tenant-a-approver-2','Release Approver 2'),
 ('20000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000011','tenant-b-admin','Tenant B Admin');

SELECT set_config('qgs.organization_id','10000000-0000-4000-8000-000000000001',true);
SELECT set_config('qgs.actor_id','10000000-0000-4000-8000-000000000011',true);

INSERT INTO qgs.role_assignment (organization_id, principal_id, role_code, scope_type, assigned_by, assignment_evidence_ref) VALUES
 ('10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000011','GOVERNING_AUTHORITY','ORGANIZATION','10000000-0000-4000-8000-000000000011','TEST:AUTHORITY'),
 ('10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000013','INDEPENDENT_REVIEWER','ORGANIZATION','10000000-0000-4000-8000-000000000011','TEST:REVIEWER'),
 ('10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000015','RELEASE_AUTHORITY','ORGANIZATION','10000000-0000-4000-8000-000000000011','TEST:APPROVER-1'),
 ('10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000016','RELEASE_AUTHORITY','ORGANIZATION','10000000-0000-4000-8000-000000000011','TEST:APPROVER-2');

INSERT INTO qgs.engagement (organization_id, engagement_id, engagement_code, title, owner_principal_id) VALUES
 ('10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000021','QGS-T-A-001','Synthetic tenant A audit','10000000-0000-4000-8000-000000000011');
INSERT INTO qgs.control (organization_id, control_id, control_code, family, title, requirement_text, source_status, source_reference, version, owner_principal_id) VALUES
 ('10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000031','GOV-003','Governance','Segregation of duties','Incompatible duties are segregated.','SOURCE_DEFINED','QGS-3000 Audit Manual','1.2','10000000-0000-4000-8000-000000000012');
INSERT INTO qgs.finding (organization_id, finding_id, engagement_id, control_id, finding_code, finding_type, severity, criteria, condition_text, cause_text, consequence_text, owner_principal_id) VALUES
 ('10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000041','10000000-0000-4000-8000-000000000021','10000000-0000-4000-8000-000000000031','QGS-T-F-001','MAJOR','HIGH','GOV-003','Synthetic finding','Synthetic cause','Synthetic consequence','10000000-0000-4000-8000-000000000012');
INSERT INTO qgs.capa (organization_id, capa_id, finding_id, owner_principal_id, action_plan) VALUES
 ('10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000051','10000000-0000-4000-8000-000000000041','10000000-0000-4000-8000-000000000012','Synthetic corrective action');

-- Two distinct, authorized approvals must bind the exact request, digest and scope.
SELECT set_config('qgs.actor_id','10000000-0000-4000-8000-000000000014',true);
INSERT INTO qgs.approval_request (organization_id, request_id, object_type, object_id, action_digest, action_scope, requested_by, required_role, required_approval_count, expires_at)
VALUES ('10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000061','ENGAGEMENT','10000000-0000-4000-8000-000000000021',repeat('a',64),'engagement:QGS-T-A-001','10000000-0000-4000-8000-000000000014','RELEASE_AUTHORITY',2,clock_timestamp()+interval '1 hour');
SELECT set_config('qgs.actor_id','10000000-0000-4000-8000-000000000015',true);
INSERT INTO qgs.approval_record (organization_id, request_id, approver_id, role_code, decision, action_digest, action_scope, evidence_reference)
VALUES ('10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000061','10000000-0000-4000-8000-000000000015','RELEASE_AUTHORITY','APPROVE',repeat('a',64),'engagement:QGS-T-A-001','TEST:APPROVAL-1');
DO $$ BEGIN
 IF (SELECT status FROM qgs.approval_request WHERE request_id='10000000-0000-4000-8000-000000000061') <> 'PENDING' THEN RAISE EXCEPTION 'Expected two-person approval to remain pending after first approval'; END IF;
END $$;
SELECT set_config('qgs.actor_id','10000000-0000-4000-8000-000000000016',true);
INSERT INTO qgs.approval_record (organization_id, request_id, approver_id, role_code, decision, action_digest, action_scope, evidence_reference)
VALUES ('10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000061','10000000-0000-4000-8000-000000000016','RELEASE_AUTHORITY','APPROVE',repeat('a',64),'engagement:QGS-T-A-001','TEST:APPROVAL-2');
DO $$ BEGIN
 IF (SELECT status FROM qgs.approval_request WHERE request_id='10000000-0000-4000-8000-000000000061') <> 'APPROVED' THEN RAISE EXCEPTION 'Expected two distinct approvals to approve request'; END IF;
 PERFORM qgs.assert_approved_action('10000000-0000-4000-8000-000000000061',repeat('a',64),'engagement:QGS-T-A-001');
 BEGIN
   PERFORM qgs.assert_approved_action('10000000-0000-4000-8000-000000000061',repeat('f',64),'engagement:QGS-T-A-001');
   RAISE EXCEPTION 'Expected mismatched digest to be denied';
 EXCEPTION WHEN insufficient_privilege THEN NULL;
 END;
 BEGIN
  UPDATE qgs.approval_request SET action_digest=repeat('f',64)
   WHERE request_id='10000000-0000-4000-8000-000000000061';
  RAISE EXCEPTION 'Expected approved request digest/scope immutability';
 EXCEPTION WHEN insufficient_privilege THEN NULL;
 END;
 PERFORM qgs.assert_approved_action('10000000-0000-4000-8000-000000000061',repeat('a',64),'engagement:QGS-T-A-001');
END $$;

-- Requester self-approval is denied.
SELECT set_config('qgs.actor_id','10000000-0000-4000-8000-000000000014',true);
INSERT INTO qgs.approval_request (organization_id, request_id, object_type, object_id, action_digest, action_scope, requested_by, required_role, required_approval_count, expires_at)
VALUES ('10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000062','ENGAGEMENT','10000000-0000-4000-8000-000000000021',repeat('b',64),'engagement:QGS-T-A-001','10000000-0000-4000-8000-000000000014','RELEASE_AUTHORITY',1,clock_timestamp()+interval '1 hour');
DO $$ BEGIN
 BEGIN
  INSERT INTO qgs.approval_record (organization_id, request_id, approver_id, role_code, decision, action_digest, action_scope, evidence_reference)
  VALUES ('10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000062','10000000-0000-4000-8000-000000000014','RELEASE_AUTHORITY','APPROVE',repeat('b',64),'engagement:QGS-T-A-001','TEST:SELF-APPROVAL');
  RAISE EXCEPTION 'Expected self-approval to be denied';
 EXCEPTION WHEN insufficient_privilege THEN NULL;
 END;
END $$;

-- Early closure is denied; conflicts block independent verification; only a
-- separate governing authority may clear a conflict; four PASS checks permit close.
SELECT set_config('qgs.actor_id','10000000-0000-4000-8000-000000000011',true);
DO $$ BEGIN
 BEGIN
  UPDATE qgs.capa SET status='CLOSED' WHERE capa_id='10000000-0000-4000-8000-000000000051';
  RAISE EXCEPTION 'Expected premature CAPA closure to fail';
 EXCEPTION WHEN check_violation THEN NULL;
 END;
END $$;
INSERT INTO qgs.conflict_declaration (organization_id, conflict_id, principal_id, engagement_id, conflict_type, description)
VALUES ('10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000071','10000000-0000-4000-8000-000000000013','10000000-0000-4000-8000-000000000021','PERCEIVED','Synthetic reviewer conflict test');
SELECT set_config('qgs.actor_id','10000000-0000-4000-8000-000000000013',true);
DO $$ BEGIN
 BEGIN
  INSERT INTO qgs.capa_verification (organization_id, capa_id, verification_kind, sequence_no, result, verified_by, evidence_reference)
  VALUES ('10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000051','ROOT_CAUSE_VERIFIED',1,'PASS','10000000-0000-4000-8000-000000000013','TEST:CONFLICT-BLOCK');
  RAISE EXCEPTION 'Expected conflict to block verification';
 EXCEPTION WHEN insufficient_privilege THEN NULL;
 END;
END $$;
SELECT set_config('qgs.actor_id','10000000-0000-4000-8000-000000000011',true);
UPDATE qgs.conflict_declaration SET status='CLEARED', resolution_reference='TEST:CONFLICT-CLEARED',
 resolved_by='10000000-0000-4000-8000-000000000011', resolved_at=clock_timestamp()
 WHERE conflict_id='10000000-0000-4000-8000-000000000071';
DO $$ BEGIN
 BEGIN
  UPDATE qgs.conflict_declaration SET description='tampered after resolution'
   WHERE conflict_id='10000000-0000-4000-8000-000000000071';
  RAISE EXCEPTION 'Expected resolved conflict to be immutable';
 EXCEPTION WHEN check_violation THEN NULL;
 END;
END $$;
SELECT set_config('qgs.actor_id','10000000-0000-4000-8000-000000000013',true);
INSERT INTO qgs.capa_verification (organization_id, capa_id, verification_kind, sequence_no, result, verified_by, evidence_reference) VALUES
 ('10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000051','ROOT_CAUSE_VERIFIED',1,'PASS','10000000-0000-4000-8000-000000000013','TEST:ROOT'),
 ('10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000051','ACTION_IMPLEMENTED',1,'PASS','10000000-0000-4000-8000-000000000013','TEST:ACTION'),
 ('10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000051','EVIDENCE_VERIFIED',1,'PASS','10000000-0000-4000-8000-000000000013','TEST:EVIDENCE'),
 ('10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000051','EFFECTIVENESS_CONFIRMED',1,'PASS','10000000-0000-4000-8000-000000000013','TEST:EFFECTIVENESS');
SELECT set_config('qgs.actor_id','10000000-0000-4000-8000-000000000012',true);
DO $$ BEGIN
 BEGIN
  UPDATE qgs.capa SET status='CLOSED' WHERE capa_id='10000000-0000-4000-8000-000000000051';
  RAISE EXCEPTION 'Expected CAPA owner to be denied closure authority';
 EXCEPTION WHEN insufficient_privilege THEN NULL;
 END;
END $$;
SELECT set_config('qgs.actor_id','10000000-0000-4000-8000-000000000011',true);
UPDATE qgs.capa SET status='CLOSED' WHERE capa_id='10000000-0000-4000-8000-000000000051';
DO $$ BEGIN
 IF (SELECT status FROM qgs.capa WHERE capa_id='10000000-0000-4000-8000-000000000051') <> 'CLOSED' THEN RAISE EXCEPTION 'Expected fully verified CAPA to close'; END IF;
END $$;

-- Closed CAPA records and verification evidence are immutable after acceptance.
DO $$
BEGIN
  BEGIN
    UPDATE qgs.capa_verification SET result='FAIL'
     WHERE capa_id='10000000-0000-4000-8000-000000000051'
       AND verification_kind='EFFECTIVENESS_CONFIRMED';
    RAISE EXCEPTION 'Expected CAPA verification update to be denied';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    UPDATE qgs.capa SET action_plan='tampered after closure'
     WHERE capa_id='10000000-0000-4000-8000-000000000051';
    RAISE EXCEPTION 'Expected closed CAPA update to be denied';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;

-- A second tenant is invisible and cannot be written by tenant A.
SELECT set_config('qgs.organization_id','20000000-0000-4000-8000-000000000002',true);
SELECT set_config('qgs.actor_id','20000000-0000-4000-8000-000000000011',true);
INSERT INTO qgs.engagement (organization_id, engagement_id, engagement_code, title, owner_principal_id)
VALUES ('20000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000021','QGS-T-B-001','Synthetic tenant B audit','20000000-0000-4000-8000-000000000011');
SET LOCAL ROLE qgs_test_app;
SELECT set_config('qgs.organization_id','10000000-0000-4000-8000-000000000001',true);
SELECT set_config('qgs.actor_id','10000000-0000-4000-8000-000000000011',true);
DO $$ BEGIN
 IF (SELECT count(*) FROM qgs.engagement) <> 1 THEN RAISE EXCEPTION 'Tenant A must see exactly one engagement'; END IF;
 BEGIN
  INSERT INTO qgs.engagement (organization_id, engagement_id, engagement_code, title, owner_principal_id)
  VALUES ('20000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000022','QGS-T-B-ATTACK','Cross-tenant insert','20000000-0000-4000-8000-000000000011');
  RAISE EXCEPTION 'Expected cross-tenant insert denial';
 EXCEPTION WHEN insufficient_privilege THEN NULL;
 END;
END $$;
SELECT set_config('qgs.organization_id','20000000-0000-4000-8000-000000000002',true);
DO $$ BEGIN
 IF (SELECT count(*) FROM qgs.engagement) <> 1 THEN RAISE EXCEPTION 'Tenant B must see exactly one engagement'; END IF;
END $$;
SELECT set_config('qgs.organization_id','',true);
DO $$ BEGIN
 IF (SELECT count(*) FROM qgs.engagement) <> 0 THEN RAISE EXCEPTION 'Missing tenant context must fail closed'; END IF;
END $$;
RESET ROLE;

-- Audit event mutation is blocked. All synthetic rows are rolled back.
DO $$
DECLARE v_event uuid;
BEGIN
 SELECT event_id INTO v_event FROM qgs.audit_event WHERE organization_id='10000000-0000-4000-8000-000000000001' LIMIT 1;
 IF v_event IS NULL THEN RAISE EXCEPTION 'Expected audit events from material writes'; END IF;
 BEGIN
  UPDATE qgs.audit_event SET occurred_at=clock_timestamp()
   WHERE organization_id='10000000-0000-4000-8000-000000000001' AND event_id=v_event;
  RAISE EXCEPTION 'Expected append-only audit event update denial';
 EXCEPTION WHEN insufficient_privilege THEN NULL;
 END;
END $$;
ROLLBACK;
DO $$ BEGIN RAISE NOTICE 'QGS PostgreSQL integration acceptance passed'; END $$;
