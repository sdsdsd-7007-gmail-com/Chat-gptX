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
