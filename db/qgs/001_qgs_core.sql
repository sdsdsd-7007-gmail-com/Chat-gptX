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
