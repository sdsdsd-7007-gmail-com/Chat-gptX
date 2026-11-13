-- QGS v1.2 reference database hardening baseline.
-- PostgreSQL 17+. Design/migration candidate only: do NOT apply to production
-- without environment-specific review, identity gateway integration, and a
-- controlled migration plan. No application grants are made by this file.

BEGIN;

CREATE SCHEMA IF NOT EXISTS qgs;
REVOKE ALL ON SCHEMA qgs FROM PUBLIC;

CREATE TABLE IF NOT EXISTS qgs.organization (
  organization_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  legal_name text NOT NULL CHECK (length(trim(legal_name)) > 0),
  status text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','SUSPENDED','CLOSED')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS qgs.principal (
  organization_id uuid NOT NULL REFERENCES qgs.organization(organization_id),
  principal_id uuid NOT NULL DEFAULT gen_random_uuid(),
  external_subject text NOT NULL CHECK (length(trim(external_subject)) > 0),
  display_name text NOT NULL CHECK (length(trim(display_name)) > 0),
  status text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','SUSPENDED','REVOKED')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (organization_id, principal_id),
  UNIQUE (organization_id, external_subject)
);

CREATE TABLE IF NOT EXISTS qgs.engagement (
  organization_id uuid NOT NULL REFERENCES qgs.organization(organization_id),
  engagement_id uuid NOT NULL DEFAULT gen_random_uuid(),
  engagement_code text NOT NULL CHECK (length(trim(engagement_code)) > 0),
  title text NOT NULL CHECK (length(trim(title)) > 0),
  status text NOT NULL DEFAULT 'PLANNED' CHECK (status IN ('PLANNED','ACTIVE','SUSPENDED','COMPLETED','CANCELLED')),
  owner_principal_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (organization_id, engagement_id),
  UNIQUE (organization_id, engagement_code),
  FOREIGN KEY (organization_id, owner_principal_id) REFERENCES qgs.principal(organization_id, principal_id)
);

CREATE TABLE IF NOT EXISTS qgs.role_assignment (
  organization_id uuid NOT NULL REFERENCES qgs.organization(organization_id),
  assignment_id uuid NOT NULL DEFAULT gen_random_uuid(),
  principal_id uuid NOT NULL,
  role_code text NOT NULL CHECK (role_code IN (
    'FRAMEWORK_OWNER','CONTROL_OWNER','AUDITOR','INDEPENDENT_REVIEWER',
    'GOVERNING_AUTHORITY','SECURITY_APPROVER','RELEASE_AUTHORITY',
    'EVIDENCE_CUSTODIAN','CAPA_OWNER','PRIVACY_OFFICER','PLATFORM_ADMIN'
  )),
  scope_type text NOT NULL CHECK (scope_type IN ('ORGANIZATION','ENGAGEMENT','CONTROL','FINDING','CAPA')),
  scope_id uuid,
  status text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','SUSPENDED','REVOKED')),
  valid_from timestamptz NOT NULL DEFAULT clock_timestamp(),
  valid_until timestamptz,
  assigned_by uuid NOT NULL,
  assignment_evidence_ref text NOT NULL CHECK (length(trim(assignment_evidence_ref)) > 0),
  PRIMARY KEY (organization_id, assignment_id),
  FOREIGN KEY (organization_id, principal_id) REFERENCES qgs.principal(organization_id, principal_id),
  FOREIGN KEY (organization_id, assigned_by) REFERENCES qgs.principal(organization_id, principal_id),
  CHECK ((scope_type = 'ORGANIZATION' AND scope_id IS NULL) OR (scope_type <> 'ORGANIZATION' AND scope_id IS NOT NULL)),
  CHECK (valid_until IS NULL OR valid_until > valid_from)
);
CREATE INDEX IF NOT EXISTS role_assignment_lookup_idx
  ON qgs.role_assignment (organization_id, principal_id, role_code, status, valid_from, valid_until);

CREATE TABLE IF NOT EXISTS qgs.conflict_declaration (
  organization_id uuid NOT NULL REFERENCES qgs.organization(organization_id),
  conflict_id uuid NOT NULL DEFAULT gen_random_uuid(),
  principal_id uuid NOT NULL,
  engagement_id uuid,
  conflict_type text NOT NULL CHECK (conflict_type IN ('ACTUAL','POTENTIAL','PERCEIVED')),
  description text NOT NULL CHECK (length(trim(description)) > 0),
  status text NOT NULL DEFAULT 'DECLARED' CHECK (status IN ('DECLARED','UNDER_REVIEW','CLEARED','MITIGATED','RECUSED')),
  resolution_reference text,
  resolved_by uuid,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (organization_id, conflict_id),
  FOREIGN KEY (organization_id, principal_id) REFERENCES qgs.principal(organization_id, principal_id),
  FOREIGN KEY (organization_id, engagement_id) REFERENCES qgs.engagement(organization_id, engagement_id),
  FOREIGN KEY (organization_id, resolved_by) REFERENCES qgs.principal(organization_id, principal_id),
  CHECK ((status IN ('CLEARED','MITIGATED') AND length(trim(coalesce(resolution_reference,''))) > 0 AND resolved_by IS NOT NULL AND resolved_at IS NOT NULL)
      OR (status NOT IN ('CLEARED','MITIGATED') AND resolved_by IS NULL AND resolved_at IS NULL))
);
CREATE INDEX IF NOT EXISTS conflict_active_lookup_idx
  ON qgs.conflict_declaration (organization_id, principal_id, engagement_id, status);

CREATE TABLE IF NOT EXISTS qgs.control (
  organization_id uuid NOT NULL REFERENCES qgs.organization(organization_id),
  control_id uuid NOT NULL DEFAULT gen_random_uuid(),
  control_code text NOT NULL CHECK (length(trim(control_code)) > 0),
  family text NOT NULL CHECK (length(trim(family)) > 0),
  title text NOT NULL CHECK (length(trim(title)) > 0),
  requirement_text text NOT NULL CHECK (length(trim(requirement_text)) > 0),
  source_status text NOT NULL CHECK (source_status IN ('SOURCE_DEFINED','PROPOSED_EXTENSION','ORGANIZATION_DEFINED')),
  source_reference text NOT NULL CHECK (length(trim(source_reference)) > 0),
  version text NOT NULL CHECK (length(trim(version)) > 0),
  status text NOT NULL DEFAULT 'PROPOSED' CHECK (status IN ('PROPOSED','APPROVED','ACTIVE','SUSPENDED','RETIRED')),
  owner_principal_id uuid NOT NULL,
  effective_from timestamptz NOT NULL DEFAULT clock_timestamp(),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (organization_id, control_id),
  UNIQUE (organization_id, control_code, version),
  FOREIGN KEY (organization_id, owner_principal_id) REFERENCES qgs.principal(organization_id, principal_id)
);

CREATE TABLE IF NOT EXISTS qgs.evidence_object (
  organization_id uuid NOT NULL REFERENCES qgs.organization(organization_id),
  evidence_id uuid NOT NULL DEFAULT gen_random_uuid(),
  engagement_id uuid NOT NULL,
  source_id text NOT NULL CHECK (length(trim(source_id)) > 0),
  source_locator text NOT NULL CHECK (length(trim(source_locator)) > 0),
  title text NOT NULL CHECK (length(trim(title)) > 0),
  collected_by uuid NOT NULL,
  collected_at timestamptz NOT NULL,
  object_version text NOT NULL CHECK (length(trim(object_version)) > 0),
  sha256 char(64) NOT NULL CHECK (sha256 ~ '^[0-9A-Fa-f]{64}$'),
  classification text NOT NULL CHECK (classification IN ('PUBLIC','INTERNAL','CONFIDENTIAL','RESTRICTED')),
  personal_data boolean NOT NULL DEFAULT false,
  lawful_basis text,
  retention_rule_id text NOT NULL CHECK (length(trim(retention_rule_id)) > 0),
  reviewed_by uuid,
  reviewed_at timestamptz,
  storage_reference text,
  status text NOT NULL DEFAULT 'RECEIVED' CHECK (status IN ('RECEIVED','QUARANTINED','UNDER_REVIEW','VERIFIED','REJECTED','DISPOSED')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (organization_id, evidence_id),
  FOREIGN KEY (organization_id, engagement_id) REFERENCES qgs.engagement(organization_id, engagement_id),
  FOREIGN KEY (organization_id, collected_by) REFERENCES qgs.principal(organization_id, principal_id),
  FOREIGN KEY (organization_id, reviewed_by) REFERENCES qgs.principal(organization_id, principal_id),
  CHECK (NOT personal_data OR length(trim(coalesce(lawful_basis,''))) > 0),
  CHECK (reviewed_by IS NULL OR reviewed_by <> collected_by),
  CHECK ((reviewed_by IS NULL AND reviewed_at IS NULL) OR (reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS evidence_engagement_idx ON qgs.evidence_object (organization_id, engagement_id, collected_at DESC);
CREATE INDEX IF NOT EXISTS evidence_hash_idx ON qgs.evidence_object (organization_id, sha256);

CREATE TABLE IF NOT EXISTS qgs.finding (
  organization_id uuid NOT NULL REFERENCES qgs.organization(organization_id),
  finding_id uuid NOT NULL DEFAULT gen_random_uuid(),
  engagement_id uuid NOT NULL,
  control_id uuid NOT NULL,
  finding_code text NOT NULL CHECK (length(trim(finding_code)) > 0),
  finding_type text NOT NULL CHECK (finding_type IN ('OBSERVATION','MINOR','MAJOR','CRITICAL')),
  severity text NOT NULL CHECK (severity IN ('LOW','MEDIUM','HIGH','CRITICAL')),
  criteria text NOT NULL CHECK (length(trim(criteria)) > 0),
  condition_text text NOT NULL CHECK (length(trim(condition_text)) > 0),
  cause_text text NOT NULL CHECK (length(trim(cause_text)) > 0),
  consequence_text text NOT NULL CHECK (length(trim(consequence_text)) > 0),
  owner_principal_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','IN_REMEDIATION','READY_FOR_RETEST','CLOSED')),
  raised_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (organization_id, finding_id),
  UNIQUE (organization_id, finding_code),
  FOREIGN KEY (organization_id, engagement_id) REFERENCES qgs.engagement(organization_id, engagement_id),
  FOREIGN KEY (organization_id, control_id) REFERENCES qgs.control(organization_id, control_id),
  FOREIGN KEY (organization_id, owner_principal_id) REFERENCES qgs.principal(organization_id, principal_id)
);
CREATE INDEX IF NOT EXISTS finding_open_severity_idx
  ON qgs.finding (organization_id, severity, status, raised_at)
  WHERE status <> 'CLOSED';

CREATE TABLE IF NOT EXISTS qgs.finding_evidence (
  organization_id uuid NOT NULL REFERENCES qgs.organization(organization_id),
  link_id uuid NOT NULL DEFAULT gen_random_uuid(),
  finding_id uuid NOT NULL,
  evidence_id uuid NOT NULL,
  relationship text NOT NULL CHECK (relationship IN ('SUPPORTS','CONTRADICTS','CONTEXT')),
  linked_by uuid NOT NULL,
  linked_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (organization_id, link_id),
  UNIQUE (organization_id, finding_id, evidence_id, relationship),
  FOREIGN KEY (organization_id, finding_id) REFERENCES qgs.finding(organization_id, finding_id),
  FOREIGN KEY (organization_id, evidence_id) REFERENCES qgs.evidence_object(organization_id, evidence_id),
  FOREIGN KEY (organization_id, linked_by) REFERENCES qgs.principal(organization_id, principal_id)
);

CREATE TABLE IF NOT EXISTS qgs.capa (
  organization_id uuid NOT NULL REFERENCES qgs.organization(organization_id),
  capa_id uuid NOT NULL DEFAULT gen_random_uuid(),
  finding_id uuid NOT NULL,
  owner_principal_id uuid NOT NULL,
  action_plan text NOT NULL CHECK (length(trim(action_plan)) > 0),
  status text NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','IN_PROGRESS','READY_FOR_VERIFICATION','CLOSED')),
  due_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  closed_at timestamptz,
  PRIMARY KEY (organization_id, capa_id),
  UNIQUE (organization_id, finding_id),
  FOREIGN KEY (organization_id, finding_id) REFERENCES qgs.finding(organization_id, finding_id),
  FOREIGN KEY (organization_id, owner_principal_id) REFERENCES qgs.principal(organization_id, principal_id),
  CHECK ((status = 'CLOSED' AND closed_at IS NOT NULL) OR (status <> 'CLOSED' AND closed_at IS NULL))
);

CREATE TABLE IF NOT EXISTS qgs.capa_verification (
  organization_id uuid NOT NULL REFERENCES qgs.organization(organization_id),
  verification_id uuid NOT NULL DEFAULT gen_random_uuid(),
  capa_id uuid NOT NULL,
  verification_kind text NOT NULL CHECK (verification_kind IN ('ROOT_CAUSE_VERIFIED','ACTION_IMPLEMENTED','EVIDENCE_VERIFIED','EFFECTIVENESS_CONFIRMED')),
  sequence_no integer NOT NULL CHECK (sequence_no > 0),
  result text NOT NULL CHECK (result IN ('PASS','FAIL')),
  verified_by uuid NOT NULL,
  evidence_reference text NOT NULL CHECK (length(trim(evidence_reference)) > 0),
  verified_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (organization_id, verification_id),
  UNIQUE (organization_id, capa_id, verification_kind, sequence_no),
  FOREIGN KEY (organization_id, capa_id) REFERENCES qgs.capa(organization_id, capa_id),
  FOREIGN KEY (organization_id, verified_by) REFERENCES qgs.principal(organization_id, principal_id)
);
CREATE INDEX IF NOT EXISTS capa_verification_latest_idx
  ON qgs.capa_verification (organization_id, capa_id, verification_kind, sequence_no DESC);

CREATE TABLE IF NOT EXISTS qgs.approval_request (
  organization_id uuid NOT NULL REFERENCES qgs.organization(organization_id),
  request_id uuid NOT NULL DEFAULT gen_random_uuid(),
  object_type text NOT NULL CHECK (length(trim(object_type)) > 0),
  object_id uuid NOT NULL,
  action_digest char(64) NOT NULL CHECK (action_digest ~ '^[0-9A-Fa-f]{64}$'),
  action_scope text NOT NULL CHECK (length(trim(action_scope)) > 0),
  requested_by uuid NOT NULL,
  required_role text NOT NULL CHECK (required_role IN ('GOVERNING_AUTHORITY','SECURITY_APPROVER','RELEASE_AUTHORITY')),
  required_approval_count smallint NOT NULL DEFAULT 1 CHECK (required_approval_count IN (1,2)),
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','APPROVED','REJECTED','EXPIRED')),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (organization_id, request_id),
  FOREIGN KEY (organization_id, requested_by) REFERENCES qgs.principal(organization_id, principal_id),
  CHECK (expires_at > created_at)
);

CREATE TABLE IF NOT EXISTS qgs.approval_record (
  organization_id uuid NOT NULL REFERENCES qgs.organization(organization_id),
  approval_id uuid NOT NULL DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL,
  approver_id uuid NOT NULL,
  role_code text NOT NULL CHECK (role_code IN ('GOVERNING_AUTHORITY','SECURITY_APPROVER','RELEASE_AUTHORITY')),
  decision text NOT NULL CHECK (decision IN ('APPROVE','REJECT')),
  action_digest char(64) NOT NULL CHECK (action_digest ~ '^[0-9A-Fa-f]{64}$'),
  action_scope text NOT NULL CHECK (length(trim(action_scope)) > 0),
  evidence_reference text NOT NULL CHECK (length(trim(evidence_reference)) > 0),
  approved_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (organization_id, approval_id),
  UNIQUE (organization_id, request_id, approver_id),
  FOREIGN KEY (organization_id, request_id) REFERENCES qgs.approval_request(organization_id, request_id),
  FOREIGN KEY (organization_id, approver_id) REFERENCES qgs.principal(organization_id, principal_id)
);

CREATE TABLE IF NOT EXISTS qgs.audit_event (
  organization_id uuid NOT NULL REFERENCES qgs.organization(organization_id),
  event_id uuid NOT NULL DEFAULT gen_random_uuid(),
  actor_id uuid NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid NOT NULL,
  operation text NOT NULL CHECK (operation IN ('INSERT','UPDATE','DELETE')),
  before_state jsonb,
  after_state jsonb,
  transaction_id bigint NOT NULL DEFAULT txid_current(),
  occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (organization_id, event_id),
  FOREIGN KEY (organization_id, actor_id) REFERENCES qgs.principal(organization_id, principal_id)
);
CREATE INDEX IF NOT EXISTS audit_entity_timeline_idx
  ON qgs.audit_event (organization_id, entity_type, entity_id, occurred_at DESC);

-- Tenant context is supplied by a trusted server-side identity gateway via
-- transaction-scoped SET LOCAL, after JWT/session validation and membership lookup.
-- A caller-controlled custom GUC is NOT an identity proof. Do not expose direct SQL
-- connections or grant untrusted clients the ability to set this context.
CREATE OR REPLACE FUNCTION qgs.current_organization_id()
RETURNS uuid
LANGUAGE sql STABLE PARALLEL SAFE
SET search_path = pg_catalog, qgs
AS $$ SELECT NULLIF(current_setting('qgs.organization_id', true), '')::uuid $$;

CREATE OR REPLACE FUNCTION qgs.current_actor_id()
RETURNS uuid
LANGUAGE sql STABLE PARALLEL SAFE
SET search_path = pg_catalog, qgs
AS $$ SELECT NULLIF(current_setting('qgs.actor_id', true), '')::uuid $$;


CREATE OR REPLACE FUNCTION qgs.guard_declared_actor()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, qgs
AS $$
BEGIN
  IF (to_jsonb(NEW) ->> TG_ARGV[0])::uuid IS DISTINCT FROM qgs.current_actor_id() THEN
    RAISE EXCEPTION 'Declared actor must match the authenticated transaction actor' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION qgs.block_immutable_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, qgs
AS $$
BEGIN
  RAISE EXCEPTION 'QGS record is append-only: % on % is prohibited', TG_OP, TG_TABLE_NAME
    USING ERRCODE = '42501';
END;
$$;

CREATE OR REPLACE FUNCTION qgs.append_audit_event()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, qgs
AS $$
DECLARE
  v_row jsonb;
  v_actor uuid;
  v_entity_id uuid;
  v_org uuid;
  v_before jsonb;
  v_after jsonb;
BEGIN
  v_actor := qgs.current_actor_id();
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'qgs.actor_id transaction context is required for audited writes' USING ERRCODE = '42501';
  END IF;
  IF TG_OP = 'DELETE' THEN
    v_row := to_jsonb(OLD);
    v_before := v_row;
  ELSIF TG_OP = 'UPDATE' THEN
    v_row := to_jsonb(NEW);
    v_before := to_jsonb(OLD);
    v_after := v_row;
  ELSE
    v_row := to_jsonb(NEW);
    v_after := v_row;
  END IF;
  v_org := (v_row ->> 'organization_id')::uuid;
  v_entity_id := (v_row ->> TG_ARGV[0])::uuid;
  INSERT INTO qgs.audit_event (organization_id, actor_id, entity_type, entity_id, operation, before_state, after_state)
  VALUES (v_org, v_actor, TG_TABLE_NAME, v_entity_id, TG_OP, v_before, v_after);
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION qgs.guard_conflict_resolution()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, qgs
AS $$
BEGIN
  IF OLD.status IN ('CLEARED','MITIGATED') AND (NEW.status <> OLD.status
     OR NEW.resolved_by IS DISTINCT FROM OLD.resolved_by
     OR NEW.resolved_at IS DISTINCT FROM OLD.resolved_at
     OR NEW.resolution_reference IS DISTINCT FROM OLD.resolution_reference) THEN
    RAISE EXCEPTION 'Resolved conflict records are immutable; create a new declaration for new information' USING ERRCODE = '23514';
  END IF;
  IF NEW.status IN ('CLEARED','MITIGATED') AND OLD.status NOT IN ('CLEARED','MITIGATED') THEN
    IF NEW.resolved_by IS DISTINCT FROM qgs.current_actor_id() THEN
      RAISE EXCEPTION 'Conflict resolver must match the authenticated transaction actor' USING ERRCODE = '42501';
    END IF;
    IF NEW.resolved_by = NEW.principal_id THEN
      RAISE EXCEPTION 'A person cannot clear or mitigate their own conflict' USING ERRCODE = '42501';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM qgs.role_assignment ra
       WHERE ra.organization_id = NEW.organization_id
         AND ra.principal_id = NEW.resolved_by
         AND ra.role_code IN ('GOVERNING_AUTHORITY','INDEPENDENT_REVIEWER')
         AND ra.status = 'ACTIVE'
         AND ra.valid_from <= NEW.resolved_at
         AND (ra.valid_until IS NULL OR ra.valid_until > NEW.resolved_at)
         AND ((ra.scope_type = 'ORGANIZATION' AND ra.scope_id IS NULL)
           OR (ra.scope_type = 'ENGAGEMENT' AND ra.scope_id = NEW.engagement_id))
    ) THEN
      RAISE EXCEPTION 'Conflict resolver lacks an active independent governance role' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION qgs.guard_capa_verification()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, qgs
AS $$
DECLARE
  v_capa qgs.capa%ROWTYPE;
  v_finding qgs.finding%ROWTYPE;
  v_control_owner uuid;
BEGIN
  IF NEW.verified_by IS DISTINCT FROM qgs.current_actor_id() THEN
    RAISE EXCEPTION 'CAPA verifier must match the authenticated transaction actor' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_capa FROM qgs.capa
   WHERE organization_id = NEW.organization_id AND capa_id = NEW.capa_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'CAPA not found' USING ERRCODE = '23503'; END IF;
  SELECT * INTO v_finding FROM qgs.finding
   WHERE organization_id = NEW.organization_id AND finding_id = v_capa.finding_id;
  SELECT owner_principal_id INTO v_control_owner FROM qgs.control
   WHERE organization_id = NEW.organization_id AND control_id = v_finding.control_id;
  IF NEW.verified_by IN (v_capa.owner_principal_id, v_finding.owner_principal_id, v_control_owner) THEN
    RAISE EXCEPTION 'CAPA verifier must be independent of CAPA, finding, and control ownership' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM qgs.role_assignment ra
     WHERE ra.organization_id = NEW.organization_id
       AND ra.principal_id = NEW.verified_by
       AND ra.role_code = 'INDEPENDENT_REVIEWER'
       AND ra.status = 'ACTIVE'
       AND ra.valid_from <= NEW.verified_at
       AND (ra.valid_until IS NULL OR ra.valid_until > NEW.verified_at)
       AND ((ra.scope_type = 'ORGANIZATION' AND ra.scope_id IS NULL)
         OR (ra.scope_type = 'ENGAGEMENT' AND ra.scope_id = v_finding.engagement_id))
  ) THEN
    RAISE EXCEPTION 'CAPA verifier lacks an active independent reviewer assignment for this scope' USING ERRCODE = '42501';
  END IF;
  IF EXISTS (
    SELECT 1 FROM qgs.conflict_declaration cd
     WHERE cd.organization_id = NEW.organization_id
       AND cd.principal_id = NEW.verified_by
       AND cd.status NOT IN ('CLEARED','MITIGATED')
       AND (cd.engagement_id IS NULL OR cd.engagement_id = v_finding.engagement_id)
  ) THEN
    RAISE EXCEPTION 'CAPA verifier has an unresolved conflict of interest' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION qgs.guard_capa_close()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, qgs
AS $$
DECLARE
  v_pass_count integer;
BEGIN
  IF OLD.status = 'CLOSED' AND NEW.status <> 'CLOSED' THEN
    RAISE EXCEPTION 'Closed CAPA records cannot be reopened; create a linked follow-up CAPA' USING ERRCODE = '23514';
  END IF;
  IF NEW.status = 'CLOSED' AND OLD.status <> 'CLOSED' THEN
    WITH latest AS (
      SELECT DISTINCT ON (verification_kind) verification_kind, result, evidence_reference
        FROM qgs.capa_verification
       WHERE organization_id = NEW.organization_id AND capa_id = NEW.capa_id
       ORDER BY verification_kind, sequence_no DESC, verified_at DESC
    )
    SELECT count(*) INTO v_pass_count
      FROM latest
     WHERE verification_kind IN ('ROOT_CAUSE_VERIFIED','ACTION_IMPLEMENTED','EVIDENCE_VERIFIED','EFFECTIVENESS_CONFIRMED')
       AND result = 'PASS' AND length(trim(evidence_reference)) > 0;
    IF v_pass_count <> 4 THEN
      RAISE EXCEPTION 'CAPA closure blocked: all four evidence-backed verification conditions must pass' USING ERRCODE = '23514';
    END IF;
    NEW.closed_at := clock_timestamp();
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION qgs.guard_approval_record()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, qgs
AS $$
DECLARE
  v_request qgs.approval_request%ROWTYPE;
BEGIN
  SELECT * INTO v_request FROM qgs.approval_request
   WHERE organization_id = NEW.organization_id AND request_id = NEW.request_id
   FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Approval request not found' USING ERRCODE = '23503'; END IF;
  IF v_request.status <> 'PENDING' OR v_request.expires_at <= NEW.approved_at THEN
    RAISE EXCEPTION 'Approval request is not pending and valid at approval time' USING ERRCODE = '23514';
  END IF;
  IF NEW.approver_id IS DISTINCT FROM qgs.current_actor_id() THEN
    RAISE EXCEPTION 'Approver must match the authenticated transaction actor' USING ERRCODE = '42501';
  END IF;
  IF NEW.approver_id = v_request.requested_by THEN
    RAISE EXCEPTION 'Requester cannot approve their own action' USING ERRCODE = '42501';
  END IF;
  IF NEW.role_code <> v_request.required_role OR NEW.action_digest <> v_request.action_digest OR NEW.action_scope <> v_request.action_scope THEN
    RAISE EXCEPTION 'Approval does not match required role, exact action digest, and scope' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM qgs.role_assignment ra
     WHERE ra.organization_id = NEW.organization_id
       AND ra.principal_id = NEW.approver_id
       AND ra.role_code = NEW.role_code
       AND ra.status = 'ACTIVE'
       AND ra.valid_from <= NEW.approved_at
       AND (ra.valid_until IS NULL OR ra.valid_until > NEW.approved_at)
       AND ((ra.scope_type = 'ORGANIZATION' AND ra.scope_id IS NULL)
         OR (ra.scope_type = 'ENGAGEMENT' AND ra.scope_id = v_request.object_id))
  ) THEN
    RAISE EXCEPTION 'Approver lacks an active role assignment for this scope' USING ERRCODE = '42501';
  END IF;
  IF EXISTS (
    SELECT 1 FROM qgs.conflict_declaration cd
     WHERE cd.organization_id = NEW.organization_id
       AND cd.principal_id = NEW.approver_id
       AND cd.status NOT IN ('CLEARED','MITIGATED')
  ) THEN
    RAISE EXCEPTION 'Approver has an unresolved conflict of interest' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION qgs.assert_approved_action(
  p_request_id uuid, p_action_digest text, p_action_scope text
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, qgs
AS $$
DECLARE v_request qgs.approval_request%ROWTYPE;
BEGIN
  IF qgs.current_organization_id() IS NULL OR qgs.current_actor_id() IS NULL THEN
    RAISE EXCEPTION 'Trusted organization and actor context is required' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_request FROM qgs.approval_request
   WHERE organization_id = qgs.current_organization_id() AND request_id = p_request_id;
  IF NOT FOUND OR v_request.status <> 'APPROVED' OR v_request.expires_at <= clock_timestamp()
     OR v_request.action_digest <> p_action_digest OR v_request.action_scope <> p_action_scope THEN
    RAISE EXCEPTION 'No current approval matches the exact action digest and scope' USING ERRCODE = '42501';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION qgs.update_approval_request_status()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, qgs
AS $$
DECLARE
  v_required smallint;
  v_approvals integer;
BEGIN
  IF NEW.decision = 'REJECT' THEN
    UPDATE qgs.approval_request SET status = 'REJECTED'
     WHERE organization_id = NEW.organization_id AND request_id = NEW.request_id AND status = 'PENDING';
    RETURN NEW;
  END IF;
  SELECT required_approval_count INTO v_required FROM qgs.approval_request
   WHERE organization_id = NEW.organization_id AND request_id = NEW.request_id;
  SELECT count(DISTINCT approver_id) INTO v_approvals FROM qgs.approval_record
   WHERE organization_id = NEW.organization_id AND request_id = NEW.request_id AND decision = 'APPROVE';
  IF v_approvals >= v_required THEN
    UPDATE qgs.approval_request SET status = 'APPROVED'
     WHERE organization_id = NEW.organization_id AND request_id = NEW.request_id AND status = 'PENDING';
  END IF;
  RETURN NEW;
END;
$$;

-- The declarative actor fields must agree with the authenticated transaction actor.
DROP TRIGGER IF EXISTS role_assignment_actor_guard ON qgs.role_assignment;
CREATE TRIGGER role_assignment_actor_guard BEFORE INSERT ON qgs.role_assignment
  FOR EACH ROW EXECUTE FUNCTION qgs.guard_declared_actor('assigned_by');
DROP TRIGGER IF EXISTS approval_request_actor_guard ON qgs.approval_request;
CREATE TRIGGER approval_request_actor_guard BEFORE INSERT ON qgs.approval_request
  FOR EACH ROW EXECUTE FUNCTION qgs.guard_declared_actor('requested_by');

-- Audit-event and approval records are append-only at the database layer.
DROP TRIGGER IF EXISTS audit_event_no_update_delete ON qgs.audit_event;
CREATE TRIGGER audit_event_no_update_delete BEFORE UPDATE OR DELETE ON qgs.audit_event
  FOR EACH ROW EXECUTE FUNCTION qgs.block_immutable_mutation();
DROP TRIGGER IF EXISTS approval_record_no_update_delete ON qgs.approval_record;
CREATE TRIGGER approval_record_no_update_delete BEFORE UPDATE OR DELETE ON qgs.approval_record
  FOR EACH ROW EXECUTE FUNCTION qgs.block_immutable_mutation();

DROP TRIGGER IF EXISTS conflict_resolution_guard ON qgs.conflict_declaration;
CREATE TRIGGER conflict_resolution_guard BEFORE UPDATE OF status ON qgs.conflict_declaration
  FOR EACH ROW EXECUTE FUNCTION qgs.guard_conflict_resolution();
DROP TRIGGER IF EXISTS capa_verification_guard ON qgs.capa_verification;
CREATE TRIGGER capa_verification_guard BEFORE INSERT ON qgs.capa_verification
  FOR EACH ROW EXECUTE FUNCTION qgs.guard_capa_verification();
DROP TRIGGER IF EXISTS capa_verification_no_update_delete ON qgs.capa_verification;
CREATE TRIGGER capa_verification_no_update_delete BEFORE UPDATE OR DELETE ON qgs.capa_verification
  FOR EACH ROW EXECUTE FUNCTION qgs.block_immutable_mutation();
DROP TRIGGER IF EXISTS capa_close_guard ON qgs.capa;
CREATE TRIGGER capa_close_guard BEFORE UPDATE OF status ON qgs.capa
  FOR EACH ROW EXECUTE FUNCTION qgs.guard_capa_close();
DROP TRIGGER IF EXISTS capa_closed_no_update_delete ON qgs.capa;
CREATE TRIGGER capa_closed_no_update_delete BEFORE UPDATE OR DELETE ON qgs.capa
  FOR EACH ROW WHEN (OLD.status = 'CLOSED')
  EXECUTE FUNCTION qgs.block_immutable_mutation();
DROP TRIGGER IF EXISTS approval_record_guard ON qgs.approval_record;
CREATE TRIGGER approval_record_guard BEFORE INSERT ON qgs.approval_record
  FOR EACH ROW EXECUTE FUNCTION qgs.guard_approval_record();
DROP TRIGGER IF EXISTS approval_record_status_update ON qgs.approval_record;
CREATE TRIGGER approval_record_status_update AFTER INSERT ON qgs.approval_record
  FOR EACH ROW EXECUTE FUNCTION qgs.update_approval_request_status();

-- Audit material state changes. Principal bootstrap is intentionally excluded;
-- role assignment and all subsequent governance-sensitive changes are audited.
DROP TRIGGER IF EXISTS qgs_audit_role_assignment ON qgs.role_assignment;
CREATE TRIGGER qgs_audit_role_assignment AFTER INSERT OR UPDATE OR DELETE ON qgs.role_assignment
  FOR EACH ROW EXECUTE FUNCTION qgs.append_audit_event('assignment_id');
DROP TRIGGER IF EXISTS qgs_audit_conflict_declaration ON qgs.conflict_declaration;
CREATE TRIGGER qgs_audit_conflict_declaration AFTER INSERT OR UPDATE OR DELETE ON qgs.conflict_declaration
  FOR EACH ROW EXECUTE FUNCTION qgs.append_audit_event('conflict_id');
DROP TRIGGER IF EXISTS qgs_audit_engagement ON qgs.engagement;
CREATE TRIGGER qgs_audit_engagement AFTER INSERT OR UPDATE OR DELETE ON qgs.engagement
  FOR EACH ROW EXECUTE FUNCTION qgs.append_audit_event('engagement_id');
DROP TRIGGER IF EXISTS qgs_audit_control ON qgs.control;
CREATE TRIGGER qgs_audit_control AFTER INSERT OR UPDATE OR DELETE ON qgs.control
  FOR EACH ROW EXECUTE FUNCTION qgs.append_audit_event('control_id');
DROP TRIGGER IF EXISTS qgs_audit_evidence ON qgs.evidence_object;
CREATE TRIGGER qgs_audit_evidence AFTER INSERT OR UPDATE OR DELETE ON qgs.evidence_object
  FOR EACH ROW EXECUTE FUNCTION qgs.append_audit_event('evidence_id');
DROP TRIGGER IF EXISTS qgs_audit_finding ON qgs.finding;
CREATE TRIGGER qgs_audit_finding AFTER INSERT OR UPDATE OR DELETE ON qgs.finding
  FOR EACH ROW EXECUTE FUNCTION qgs.append_audit_event('finding_id');
DROP TRIGGER IF EXISTS qgs_audit_finding_evidence ON qgs.finding_evidence;
CREATE TRIGGER qgs_audit_finding_evidence AFTER INSERT OR UPDATE OR DELETE ON qgs.finding_evidence
  FOR EACH ROW EXECUTE FUNCTION qgs.append_audit_event('link_id');
DROP TRIGGER IF EXISTS qgs_audit_capa ON qgs.capa;
CREATE TRIGGER qgs_audit_capa AFTER INSERT OR UPDATE OR DELETE ON qgs.capa
  FOR EACH ROW EXECUTE FUNCTION qgs.append_audit_event('capa_id');
DROP TRIGGER IF EXISTS qgs_audit_capa_verification ON qgs.capa_verification;
CREATE TRIGGER qgs_audit_capa_verification AFTER INSERT OR UPDATE OR DELETE ON qgs.capa_verification
  FOR EACH ROW EXECUTE FUNCTION qgs.append_audit_event('verification_id');
DROP TRIGGER IF EXISTS qgs_audit_approval_request ON qgs.approval_request;
CREATE TRIGGER qgs_audit_approval_request AFTER INSERT OR UPDATE OR DELETE ON qgs.approval_request
  FOR EACH ROW EXECUTE FUNCTION qgs.append_audit_event('request_id');
DROP TRIGGER IF EXISTS qgs_audit_approval_record ON qgs.approval_record;
CREATE TRIGGER qgs_audit_approval_record AFTER INSERT OR UPDATE OR DELETE ON qgs.approval_record
  FOR EACH ROW EXECUTE FUNCTION qgs.append_audit_event('approval_id');

-- Force tenant filtering for every tenant-scoped relation. A privileged database
-- owner/superuser can still bypass these controls; keep platform administrators
-- segregated and protect audit exports in external immutable storage.
DO $$
DECLARE
  t text;
  tables text[] := ARRAY[
    'organization','principal','engagement','role_assignment','conflict_declaration',
    'control','evidence_object','finding','finding_evidence','capa','capa_verification',
    'approval_request','approval_record','audit_event'
  ];
BEGIN
  FOREACH t IN ARRAY tables LOOP
    EXECUTE format('ALTER TABLE qgs.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE qgs.%I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS qgs_tenant_isolation ON qgs.%I', t);
    EXECUTE format(
      'CREATE POLICY qgs_tenant_isolation ON qgs.%I USING (organization_id = qgs.current_organization_id()) WITH CHECK (organization_id = qgs.current_organization_id())',
      t
    );
  END LOOP;
END;
$$;

REVOKE ALL ON ALL TABLES IN SCHEMA qgs FROM PUBLIC;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA qgs FROM PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA qgs FROM PUBLIC;


-- Strengthen finalization: the person closing a CAPA must be a separate,
-- actively authorized governance/review principal, not a CAPA/finding/control owner.
CREATE OR REPLACE FUNCTION qgs.guard_capa_close()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, qgs
AS $qgs$
DECLARE
  v_pass_count integer;
  v_capa qgs.capa%ROWTYPE;
  v_finding qgs.finding%ROWTYPE;
  v_control_owner uuid;
  v_actor uuid;
BEGIN
  IF OLD.status = 'CLOSED' AND NEW.status <> 'CLOSED' THEN
    RAISE EXCEPTION 'Closed CAPA records cannot be reopened; create a linked follow-up CAPA' USING ERRCODE = '23514';
  END IF;
  IF NEW.status = 'CLOSED' AND OLD.status <> 'CLOSED' THEN
    v_actor := qgs.current_actor_id();
    IF v_actor IS NULL THEN RAISE EXCEPTION 'Authenticated actor is required to close CAPA' USING ERRCODE = '42501'; END IF;
    SELECT * INTO v_capa FROM qgs.capa
     WHERE organization_id = NEW.organization_id AND capa_id = NEW.capa_id;
    SELECT * INTO v_finding FROM qgs.finding
     WHERE organization_id = NEW.organization_id AND finding_id = v_capa.finding_id;
    SELECT owner_principal_id INTO v_control_owner FROM qgs.control
     WHERE organization_id = NEW.organization_id AND control_id = v_finding.control_id;
    IF v_actor IN (v_capa.owner_principal_id, v_finding.owner_principal_id, v_control_owner) THEN
      RAISE EXCEPTION 'CAPA closure authority must be separate from CAPA, finding, and control ownership' USING ERRCODE = '42501';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM qgs.role_assignment ra
       WHERE ra.organization_id = NEW.organization_id
         AND ra.principal_id = v_actor
         AND ra.role_code IN ('GOVERNING_AUTHORITY','INDEPENDENT_REVIEWER')
         AND ra.status = 'ACTIVE'
         AND ra.valid_from <= clock_timestamp()
         AND (ra.valid_until IS NULL OR ra.valid_until > clock_timestamp())
         AND ((ra.scope_type = 'ORGANIZATION' AND ra.scope_id IS NULL)
           OR (ra.scope_type = 'ENGAGEMENT' AND ra.scope_id = v_finding.engagement_id))
    ) THEN
      RAISE EXCEPTION 'CAPA closure actor lacks an active governance or independent-review role' USING ERRCODE = '42501';
    END IF;
    IF EXISTS (
      SELECT 1 FROM qgs.conflict_declaration cd
       WHERE cd.organization_id = NEW.organization_id
         AND cd.principal_id = v_actor
         AND cd.status NOT IN ('CLEARED','MITIGATED')
         AND (cd.engagement_id IS NULL OR cd.engagement_id = v_finding.engagement_id)
    ) THEN
      RAISE EXCEPTION 'CAPA closure actor has an unresolved conflict' USING ERRCODE = '42501';
    END IF;
    WITH latest AS (
      SELECT DISTINCT ON (verification_kind) verification_kind, result, evidence_reference
        FROM qgs.capa_verification
       WHERE organization_id = NEW.organization_id AND capa_id = NEW.capa_id
       ORDER BY verification_kind, sequence_no DESC, verified_at DESC
    )
    SELECT count(*) INTO v_pass_count FROM latest
     WHERE verification_kind IN ('ROOT_CAUSE_VERIFIED','ACTION_IMPLEMENTED','EVIDENCE_VERIFIED','EFFECTIVENESS_CONFIRMED')
       AND result = 'PASS' AND length(trim(evidence_reference)) > 0;
    IF v_pass_count <> 4 THEN
      RAISE EXCEPTION 'CAPA closure blocked: all four evidence-backed verification conditions must pass' USING ERRCODE = '23514';
    END IF;
    NEW.closed_at := clock_timestamp();
  END IF;
  RETURN NEW;
END;
$qgs$;

-- Reject backdated/future approval timestamps in addition to expiry checks.
CREATE OR REPLACE FUNCTION qgs.guard_approval_record()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, qgs
AS $qgs$
DECLARE v_request qgs.approval_request%ROWTYPE;
BEGIN
  SELECT * INTO v_request FROM qgs.approval_request
   WHERE organization_id = NEW.organization_id AND request_id = NEW.request_id
   FOR UPDATE;
  IF NOT FOUND OR v_request.status <> 'PENDING'
     OR v_request.expires_at <= NEW.approved_at
     OR NEW.approved_at < v_request.created_at
     OR NEW.approved_at > clock_timestamp() THEN
    RAISE EXCEPTION 'Approval request is not pending, correctly timed, and valid at approval time' USING ERRCODE = '23514';
  END IF;
  IF NEW.approver_id IS DISTINCT FROM qgs.current_actor_id() THEN
    RAISE EXCEPTION 'Approver must match the authenticated transaction actor' USING ERRCODE = '42501';
  END IF;
  IF NEW.approver_id = v_request.requested_by THEN
    RAISE EXCEPTION 'Requester cannot approve their own action' USING ERRCODE = '42501';
  END IF;
  IF NEW.role_code <> v_request.required_role OR NEW.action_digest <> v_request.action_digest OR NEW.action_scope <> v_request.action_scope THEN
    RAISE EXCEPTION 'Approval does not match required role, exact action digest, and scope' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM qgs.role_assignment ra
     WHERE ra.organization_id = NEW.organization_id
       AND ra.principal_id = NEW.approver_id
       AND ra.role_code = NEW.role_code
       AND ra.status = 'ACTIVE'
       AND ra.valid_from <= NEW.approved_at
       AND (ra.valid_until IS NULL OR ra.valid_until > NEW.approved_at)
       AND ((ra.scope_type = 'ORGANIZATION' AND ra.scope_id IS NULL)
         OR (ra.scope_type = 'ENGAGEMENT' AND ra.scope_id = v_request.object_id))
  ) THEN
    RAISE EXCEPTION 'Approver lacks an active role assignment for this scope' USING ERRCODE = '42501';
  END IF;
  IF EXISTS (
    SELECT 1 FROM qgs.conflict_declaration cd
     WHERE cd.organization_id = NEW.organization_id
       AND cd.principal_id = NEW.approver_id
       AND cd.status NOT IN ('CLEARED','MITIGATED')
  ) THEN
    RAISE EXCEPTION 'Approver has an unresolved conflict of interest' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$qgs$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA qgs FROM PUBLIC;


-- Approval requests are immutable once created except for a policy-derived,
-- evidence-backed terminal status transition. Prevent post-approval digest/scope swaps.
CREATE OR REPLACE FUNCTION qgs.guard_approval_request_update()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, qgs
AS $qgs$
DECLARE v_approval_count integer;
BEGIN
  IF NEW.organization_id IS DISTINCT FROM OLD.organization_id
     OR NEW.request_id IS DISTINCT FROM OLD.request_id
     OR NEW.object_type IS DISTINCT FROM OLD.object_type
     OR NEW.object_id IS DISTINCT FROM OLD.object_id
     OR NEW.action_digest IS DISTINCT FROM OLD.action_digest
     OR NEW.action_scope IS DISTINCT FROM OLD.action_scope
     OR NEW.requested_by IS DISTINCT FROM OLD.requested_by
     OR NEW.required_role IS DISTINCT FROM OLD.required_role
     OR NEW.required_approval_count IS DISTINCT FROM OLD.required_approval_count
     OR NEW.expires_at IS DISTINCT FROM OLD.expires_at
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Approval request identity, action, scope, authority and expiry fields are immutable' USING ERRCODE = '42501';
  END IF;
  IF OLD.status <> 'PENDING' AND NEW.status IS DISTINCT FROM OLD.status THEN
    RAISE EXCEPTION 'Terminal approval requests cannot be reopened or rewritten' USING ERRCODE = '42501';
  END IF;
  IF NEW.status = 'APPROVED' AND OLD.status = 'PENDING' THEN
    SELECT count(DISTINCT approver_id) INTO v_approval_count
      FROM qgs.approval_record
     WHERE organization_id = NEW.organization_id
       AND request_id = NEW.request_id
       AND decision = 'APPROVE'
       AND action_digest = NEW.action_digest
       AND action_scope = NEW.action_scope
       AND role_code = NEW.required_role
       AND approved_at >= NEW.created_at
       AND approved_at < NEW.expires_at;
    IF v_approval_count < NEW.required_approval_count THEN
      RAISE EXCEPTION 'Approval request cannot be approved without the required distinct exact-action approvals' USING ERRCODE = '42501';
    END IF;
  ELSIF NEW.status = 'REJECTED' AND OLD.status = 'PENDING' THEN
    IF NOT EXISTS (
      SELECT 1 FROM qgs.approval_record
       WHERE organization_id = NEW.organization_id AND request_id = NEW.request_id
         AND decision = 'REJECT' AND action_digest = NEW.action_digest AND action_scope = NEW.action_scope
    ) THEN
      RAISE EXCEPTION 'Approval request cannot be rejected without a recorded matching rejection' USING ERRCODE = '42501';
    END IF;
  ELSIF NEW.status = 'EXPIRED' AND OLD.status = 'PENDING' THEN
    IF NEW.expires_at > clock_timestamp() THEN
      RAISE EXCEPTION 'Approval request cannot expire before its recorded expiry time' USING ERRCODE = '42501';
    END IF;
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    RAISE EXCEPTION 'Unsupported approval request state transition' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$qgs$;

DROP TRIGGER IF EXISTS approval_request_update_guard ON qgs.approval_request;
CREATE TRIGGER approval_request_update_guard BEFORE UPDATE ON qgs.approval_request
  FOR EACH ROW EXECUTE FUNCTION qgs.guard_approval_request_update();

-- Recheck the immutable approval evidence, current role and conflict state at
-- execution time; a later suspension/revocation or newly declared conflict blocks use.
CREATE OR REPLACE FUNCTION qgs.assert_approved_action(
  p_request_id uuid, p_action_digest text, p_action_scope text
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, qgs
AS $qgs$
DECLARE
  v_request qgs.approval_request%ROWTYPE;
  v_valid_approvals integer;
BEGIN
  IF qgs.current_organization_id() IS NULL OR qgs.current_actor_id() IS NULL THEN
    RAISE EXCEPTION 'Trusted organization and actor context is required' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_request FROM qgs.approval_request
   WHERE organization_id = qgs.current_organization_id() AND request_id = p_request_id
   FOR SHARE;
  IF NOT FOUND OR v_request.status <> 'APPROVED' OR v_request.expires_at <= clock_timestamp()
     OR v_request.action_digest <> p_action_digest OR v_request.action_scope <> p_action_scope THEN
    RAISE EXCEPTION 'No current approval matches the exact action digest and scope' USING ERRCODE = '42501';
  END IF;
  SELECT count(DISTINCT ar.approver_id) INTO v_valid_approvals
    FROM qgs.approval_record ar
    JOIN qgs.role_assignment ra
      ON ra.organization_id = ar.organization_id AND ra.principal_id = ar.approver_id
     AND ra.role_code = ar.role_code AND ra.status = 'ACTIVE'
     AND ra.valid_from <= clock_timestamp()
     AND (ra.valid_until IS NULL OR ra.valid_until > clock_timestamp())
     AND ((ra.scope_type = 'ORGANIZATION' AND ra.scope_id IS NULL)
       OR (ra.scope_type = 'ENGAGEMENT' AND ra.scope_id = v_request.object_id))
   WHERE ar.organization_id = v_request.organization_id
     AND ar.request_id = v_request.request_id
     AND ar.decision = 'APPROVE'
     AND ar.role_code = v_request.required_role
     AND ar.action_digest = v_request.action_digest
     AND ar.action_scope = v_request.action_scope
     AND ar.approved_at >= v_request.created_at
     AND ar.approved_at < v_request.expires_at
     AND NOT EXISTS (
       SELECT 1 FROM qgs.conflict_declaration cd
        WHERE cd.organization_id = ar.organization_id
          AND cd.principal_id = ar.approver_id
          AND cd.status NOT IN ('CLEARED','MITIGATED')
     );
  IF v_valid_approvals < v_request.required_approval_count THEN
    RAISE EXCEPTION 'Approval no longer has the required distinct active, conflict-free approvers' USING ERRCODE = '42501';
  END IF;
END;
$qgs$;

-- Resolved conflict declarations are immutable in their entirety, not only when
-- the status column is explicitly named in an UPDATE statement.
CREATE OR REPLACE FUNCTION qgs.guard_conflict_resolution()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, qgs
AS $qgs$
BEGIN
  IF OLD.status IN ('CLEARED','MITIGATED') AND NEW IS DISTINCT FROM OLD THEN
    RAISE EXCEPTION 'Resolved conflict declarations are immutable; create a new declaration for new information' USING ERRCODE = '23514';
  END IF;
  IF NEW.status IN ('CLEARED','MITIGATED') AND OLD.status NOT IN ('CLEARED','MITIGATED') THEN
    IF NEW.resolved_by IS DISTINCT FROM qgs.current_actor_id() OR NEW.resolved_by = NEW.principal_id THEN
      RAISE EXCEPTION 'Conflict resolver must be the authenticated actor and separate from the conflicted principal' USING ERRCODE = '42501';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM qgs.role_assignment ra
       WHERE ra.organization_id = NEW.organization_id
         AND ra.principal_id = NEW.resolved_by
         AND ra.role_code IN ('GOVERNING_AUTHORITY','INDEPENDENT_REVIEWER')
         AND ra.status = 'ACTIVE'
         AND ra.valid_from <= NEW.resolved_at
         AND (ra.valid_until IS NULL OR ra.valid_until > NEW.resolved_at)
         AND ((ra.scope_type = 'ORGANIZATION' AND ra.scope_id IS NULL)
           OR (ra.scope_type = 'ENGAGEMENT' AND ra.scope_id = NEW.engagement_id))
    ) THEN
      RAISE EXCEPTION 'Conflict resolver lacks an active independent governance role' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$qgs$;
DROP TRIGGER IF EXISTS conflict_resolution_guard ON qgs.conflict_declaration;
CREATE TRIGGER conflict_resolution_guard BEFORE UPDATE ON qgs.conflict_declaration
  FOR EACH ROW EXECUTE FUNCTION qgs.guard_conflict_resolution();

-- Principal lifecycle changes (suspension/revocation and deletion) are audited;
-- initial principal creation remains a controlled bootstrap responsibility.
DROP TRIGGER IF EXISTS qgs_audit_principal_update_delete ON qgs.principal;
CREATE TRIGGER qgs_audit_principal_update_delete AFTER UPDATE OR DELETE ON qgs.principal
  FOR EACH ROW EXECUTE FUNCTION qgs.append_audit_event('principal_id');

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA qgs FROM PUBLIC;

COMMIT;
