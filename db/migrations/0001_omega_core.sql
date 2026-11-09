-- QQQ OMEGA X core schema — PostgreSQL 18.6 baseline
-- Migration: 0001_omega_core.sql
-- Status: proposed, testable development migration; not applied to production.
-- Runtime access must be provisioned separately with least-privilege roles.
BEGIN;

CREATE SCHEMA IF NOT EXISTS omega;

CREATE TABLE omega.tenant (
    tenant_id       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_code     text NOT NULL UNIQUE,
    display_name    text NOT NULL,
    created_at      timestamptz NOT NULL DEFAULT transaction_timestamp()
);

CREATE TABLE omega.principal (
    tenant_id       uuid NOT NULL REFERENCES omega.tenant (tenant_id) ON DELETE RESTRICT,
    principal_id    uuid NOT NULL DEFAULT gen_random_uuid(),
    principal_code  text NOT NULL,
    display_name    text NOT NULL,
    principal_type  text NOT NULL CHECK (principal_type IN ('HUMAN', 'SERVICE', 'SYSTEM')),
    enabled         boolean NOT NULL DEFAULT true,
    created_at      timestamptz NOT NULL DEFAULT transaction_timestamp(),
    PRIMARY KEY (tenant_id, principal_id),
    UNIQUE (tenant_id, principal_code)
);

CREATE TABLE omega.source_record (
    tenant_id       uuid NOT NULL REFERENCES omega.tenant (tenant_id) ON DELETE RESTRICT,
    source_id       uuid NOT NULL DEFAULT gen_random_uuid(),
    source_code     text NOT NULL,
    source_class    text NOT NULL CHECK (source_class IN (
        'EMPIRICAL_SCIENCE', 'HISTORICAL_RECORD', 'SCRIPTURE',
        'THEOLOGICAL_INTERPRETATION', 'POLICY_AND_LAW',
        'MARKET_AND_OPERATIONAL', 'MODEL_OUTPUT', 'USER_PROJECT_INTENT'
    )),
    publisher       text,
    source_uri      text NOT NULL,
    published_at    timestamptz,
    retrieved_at    timestamptz NOT NULL,
    licence_note    text,
    rights_status   text NOT NULL DEFAULT 'REVIEW_REQUIRED'
                    CHECK (rights_status IN ('ALLOWED', 'RESTRICTED', 'REVIEW_REQUIRED', 'PROHIBITED')),
    content_sha256  text CHECK (content_sha256 IS NULL OR content_sha256 ~ '^[0-9a-f]{64}$'),
    created_at      timestamptz NOT NULL DEFAULT transaction_timestamp(),
    PRIMARY KEY (tenant_id, source_id),
    UNIQUE (tenant_id, source_code)
);

CREATE TABLE omega.evidence_record (
    tenant_id       uuid NOT NULL REFERENCES omega.tenant (tenant_id) ON DELETE RESTRICT,
    evidence_id     uuid NOT NULL DEFAULT gen_random_uuid(),
    source_id       uuid NOT NULL,
    evidence_code   text NOT NULL,
    evidence_class  text NOT NULL CHECK (evidence_class IN (
        'VERIFIED', 'REPORTED', 'INFERRED', 'HYPOTHESIS',
        'UNKNOWN', 'STALE', 'CONFLICTED', 'BLOCKED'
    )),
    claim_summary   text NOT NULL,
    reference_locator text NOT NULL,
    event_time      timestamptz,
    captured_at     timestamptz NOT NULL,
    confidence      numeric(6,5) CHECK (confidence IS NULL OR confidence BETWEEN 0 AND 1),
    limitation_note text,
    created_at      timestamptz NOT NULL DEFAULT transaction_timestamp(),
    PRIMARY KEY (tenant_id, evidence_id),
    UNIQUE (tenant_id, evidence_code),
    FOREIGN KEY (tenant_id, source_id)
        REFERENCES omega.source_record (tenant_id, source_id) ON DELETE RESTRICT
);

CREATE TABLE omega.managed_object (
    tenant_id       uuid NOT NULL REFERENCES omega.tenant (tenant_id) ON DELETE RESTRICT,
    object_id       uuid NOT NULL DEFAULT gen_random_uuid(),
    object_code     text NOT NULL,
    object_type     text NOT NULL CHECK (object_type IN (
        'PROJECT', 'CAPABILITY', 'STRATEGY', 'RISK', 'DECISION', 'PROGRAM'
    )),
    object_name     text NOT NULL,
    owner_id        uuid NOT NULL,
    lifecycle_state text NOT NULL DEFAULT 'PROPOSED'
                    CHECK (lifecycle_state IN (
                        'PROPOSED', 'DESIGNED', 'IMPLEMENTED', 'TEST_PASS',
                        'STAGING_VERIFIED', 'ONLINE_VERIFIED', 'DEGRADED',
                        'FAILED', 'HOLD', 'RETIRED'
                    )),
    created_at      timestamptz NOT NULL DEFAULT transaction_timestamp(),
    updated_at      timestamptz NOT NULL DEFAULT transaction_timestamp(),
    PRIMARY KEY (tenant_id, object_id),
    UNIQUE (tenant_id, object_code),
    UNIQUE (tenant_id, object_id, object_type),
    FOREIGN KEY (tenant_id, owner_id)
        REFERENCES omega.principal (tenant_id, principal_id) ON DELETE RESTRICT
);

CREATE TABLE omega.project (
    tenant_id       uuid NOT NULL,
    object_id       uuid NOT NULL,
    object_type     text NOT NULL DEFAULT 'PROJECT' CHECK (object_type = 'PROJECT'),
    project_domain  text NOT NULL,
    project_summary text,
    PRIMARY KEY (tenant_id, object_id),
    FOREIGN KEY (tenant_id, object_id, object_type)
        REFERENCES omega.managed_object (tenant_id, object_id, object_type) ON DELETE CASCADE
);

CREATE TABLE omega.capability (
    tenant_id       uuid NOT NULL,
    object_id       uuid NOT NULL,
    object_type     text NOT NULL DEFAULT 'CAPABILITY' CHECK (object_type = 'CAPABILITY'),
    capability_type text NOT NULL CHECK (capability_type IN ('PEOPLE', 'PROCESS', 'TECHNOLOGY', 'DATA', 'GOVERNANCE')),
    assessment_rubric_version text,
    PRIMARY KEY (tenant_id, object_id),
    FOREIGN KEY (tenant_id, object_id, object_type)
        REFERENCES omega.managed_object (tenant_id, object_id, object_type) ON DELETE CASCADE
);

CREATE TABLE omega.capability_assessment (
    tenant_id       uuid NOT NULL,
    assessment_id   uuid NOT NULL DEFAULT gen_random_uuid(),
    capability_id   uuid NOT NULL,
    assessed_by     uuid NOT NULL,
    assessed_at     timestamptz NOT NULL,
    rubric_version  text NOT NULL,
    maturity_score  numeric(5,2) NOT NULL CHECK (maturity_score BETWEEN 0 AND 100),
    evidence_id     uuid,
    assessment_note text,
    PRIMARY KEY (tenant_id, assessment_id),
    FOREIGN KEY (tenant_id, capability_id)
        REFERENCES omega.capability (tenant_id, object_id) ON DELETE RESTRICT,
    FOREIGN KEY (tenant_id, assessed_by)
        REFERENCES omega.principal (tenant_id, principal_id) ON DELETE RESTRICT,
    FOREIGN KEY (tenant_id, evidence_id)
        REFERENCES omega.evidence_record (tenant_id, evidence_id) ON DELETE RESTRICT
);

CREATE TABLE omega.risk (
    tenant_id       uuid NOT NULL,
    object_id       uuid NOT NULL,
    object_type     text NOT NULL DEFAULT 'RISK' CHECK (object_type = 'RISK'),
    risk_category   text NOT NULL,
    risk_statement  text NOT NULL,
    PRIMARY KEY (tenant_id, object_id),
    FOREIGN KEY (tenant_id, object_id, object_type)
        REFERENCES omega.managed_object (tenant_id, object_id, object_type) ON DELETE CASCADE
);

CREATE TABLE omega.assumption (
    tenant_id       uuid NOT NULL REFERENCES omega.tenant (tenant_id) ON DELETE RESTRICT,
    assumption_id   uuid NOT NULL DEFAULT gen_random_uuid(),
    assumption_code text NOT NULL,
    subject_id      uuid NOT NULL,
    owner_id        uuid NOT NULL,
    assumption_text text NOT NULL,
    confidence      numeric(6,5) CHECK (confidence IS NULL OR confidence BETWEEN 0 AND 1),
    validation_state text NOT NULL DEFAULT 'PENDING'
                     CHECK (validation_state IN ('PENDING', 'VALIDATED', 'INVALIDATED', 'EXPIRED', 'DISPUTED')),
    review_due_at   timestamptz,
    created_at      timestamptz NOT NULL DEFAULT transaction_timestamp(),
    updated_at      timestamptz NOT NULL DEFAULT transaction_timestamp(),
    PRIMARY KEY (tenant_id, assumption_id),
    UNIQUE (tenant_id, assumption_code),
    FOREIGN KEY (tenant_id, subject_id)
        REFERENCES omega.managed_object (tenant_id, object_id) ON DELETE RESTRICT,
    FOREIGN KEY (tenant_id, owner_id)
        REFERENCES omega.principal (tenant_id, principal_id) ON DELETE RESTRICT
);

CREATE TABLE omega.assumption_evidence (
    tenant_id       uuid NOT NULL,
    assumption_id   uuid NOT NULL,
    evidence_id     uuid NOT NULL,
    relationship    text NOT NULL CHECK (relationship IN ('SUPPORTS', 'CONTRADICTS', 'CONTEXT')),
    linked_at       timestamptz NOT NULL DEFAULT transaction_timestamp(),
    PRIMARY KEY (tenant_id, assumption_id, evidence_id, relationship),
    FOREIGN KEY (tenant_id, assumption_id)
        REFERENCES omega.assumption (tenant_id, assumption_id) ON DELETE CASCADE,
    FOREIGN KEY (tenant_id, evidence_id)
        REFERENCES omega.evidence_record (tenant_id, evidence_id) ON DELETE RESTRICT
);

CREATE TABLE omega.decision_record (
    tenant_id       uuid NOT NULL REFERENCES omega.tenant (tenant_id) ON DELETE RESTRICT,
    decision_id     uuid NOT NULL,
    object_type     text NOT NULL DEFAULT 'DECISION' CHECK (object_type = 'DECISION'),
    decision_code   text NOT NULL,
    decision_summary text NOT NULL,
    decision_state  text NOT NULL DEFAULT 'DRAFT'
                    CHECK (decision_state IN ('DRAFT', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'EXPIRED', 'REVOKED', 'HOLD')),
    framework_version text NOT NULL,
    decided_by      uuid,
    decided_at      timestamptz,
    created_at      timestamptz NOT NULL DEFAULT transaction_timestamp(),
    PRIMARY KEY (tenant_id, decision_id),
    UNIQUE (tenant_id, decision_code),
    FOREIGN KEY (tenant_id, decision_id, object_type)
        REFERENCES omega.managed_object (tenant_id, object_id, object_type) ON DELETE CASCADE,
    FOREIGN KEY (tenant_id, decided_by)
        REFERENCES omega.principal (tenant_id, principal_id) ON DELETE RESTRICT,
    CHECK ((decision_state <> 'APPROVED') OR (decided_by IS NOT NULL AND decided_at IS NOT NULL))
);

CREATE TABLE omega.decision_option (
    tenant_id       uuid NOT NULL,
    decision_id     uuid NOT NULL,
    option_id       uuid NOT NULL DEFAULT gen_random_uuid(),
    option_code     text NOT NULL,
    option_summary  text NOT NULL,
    estimated_cost  numeric(20,4),
    estimated_value numeric(20,4),
    PRIMARY KEY (tenant_id, option_id),
    UNIQUE (tenant_id, decision_id, option_code),
    FOREIGN KEY (tenant_id, decision_id)
        REFERENCES omega.decision_record (tenant_id, decision_id) ON DELETE CASCADE
);

CREATE TABLE omega.decision_assessment (
    tenant_id       uuid NOT NULL,
    assessment_id   uuid NOT NULL DEFAULT gen_random_uuid(),
    option_id       uuid NOT NULL,
    criterion_code  text NOT NULL,
    rubric_version  text NOT NULL,
    normalized_score numeric(8,6) NOT NULL CHECK (normalized_score BETWEEN 0 AND 1),
    weight          numeric(8,6) CHECK (weight IS NULL OR weight BETWEEN 0 AND 1),
    gate_state      text NOT NULL DEFAULT 'NOT_APPLICABLE'
                    CHECK (gate_state IN ('PASS', 'FAIL', 'HOLD', 'NOT_APPLICABLE')),
    evidence_id     uuid,
    assessed_by     uuid NOT NULL,
    assessed_at     timestamptz NOT NULL DEFAULT transaction_timestamp(),
    PRIMARY KEY (tenant_id, assessment_id),
    UNIQUE (tenant_id, option_id, criterion_code, rubric_version),
    FOREIGN KEY (tenant_id, option_id)
        REFERENCES omega.decision_option (tenant_id, option_id) ON DELETE CASCADE,
    FOREIGN KEY (tenant_id, evidence_id)
        REFERENCES omega.evidence_record (tenant_id, evidence_id) ON DELETE RESTRICT,
    FOREIGN KEY (tenant_id, assessed_by)
        REFERENCES omega.principal (tenant_id, principal_id) ON DELETE RESTRICT
);

CREATE TABLE omega.metric_definition (
    tenant_id       uuid NOT NULL REFERENCES omega.tenant (tenant_id) ON DELETE RESTRICT,
    metric_id       uuid NOT NULL DEFAULT gen_random_uuid(),
    metric_code     text NOT NULL,
    metric_name     text NOT NULL,
    definition_text text NOT NULL,
    formula_text    text NOT NULL,
    unit            text NOT NULL,
    grain_definition text NOT NULL,
    owner_id        uuid NOT NULL,
    freshness_sla_seconds integer CHECK (freshness_sla_seconds IS NULL OR freshness_sla_seconds > 0),
    active          boolean NOT NULL DEFAULT true,
    PRIMARY KEY (tenant_id, metric_id),
    UNIQUE (tenant_id, metric_code),
    FOREIGN KEY (tenant_id, owner_id)
        REFERENCES omega.principal (tenant_id, principal_id) ON DELETE RESTRICT
);

CREATE TABLE omega.metric_observation (
    tenant_id       uuid NOT NULL,
    observation_id  uuid NOT NULL DEFAULT gen_random_uuid(),
    metric_id       uuid NOT NULL,
    object_id       uuid NOT NULL,
    period_start    timestamptz NOT NULL,
    period_end      timestamptz NOT NULL,
    observed_value  numeric(24,8) NOT NULL,
    target_value    numeric(24,8),
    evidence_id     uuid NOT NULL,
    confidence      numeric(6,5) CHECK (confidence IS NULL OR confidence BETWEEN 0 AND 1),
    quality_state   text NOT NULL DEFAULT 'UNKNOWN'
                    CHECK (quality_state IN ('VALID', 'ESTIMATED', 'STALE', 'CONFLICTED', 'UNKNOWN', 'REJECTED')),
    observed_at     timestamptz NOT NULL DEFAULT transaction_timestamp(),
    PRIMARY KEY (tenant_id, observation_id),
    UNIQUE (tenant_id, metric_id, object_id, period_start, period_end),
    CHECK (period_end > period_start),
    FOREIGN KEY (tenant_id, metric_id)
        REFERENCES omega.metric_definition (tenant_id, metric_id) ON DELETE RESTRICT,
    FOREIGN KEY (tenant_id, object_id)
        REFERENCES omega.managed_object (tenant_id, object_id) ON DELETE RESTRICT,
    FOREIGN KEY (tenant_id, evidence_id)
        REFERENCES omega.evidence_record (tenant_id, evidence_id) ON DELETE RESTRICT
);

CREATE TABLE omega.enterprise_memory (
    tenant_id       uuid NOT NULL REFERENCES omega.tenant (tenant_id) ON DELETE RESTRICT,
    memory_id       uuid NOT NULL DEFAULT gen_random_uuid(),
    memory_code     text NOT NULL,
    title           text NOT NULL,
    content         text NOT NULL,
    pattern_type    text NOT NULL CHECK (pattern_type IN ('SUCCESS_PATTERN', 'FAILURE_PATTERN', 'BEST_PRACTICE', 'PLAYBOOK', 'LESSON')),
    version_number  integer NOT NULL CHECK (version_number > 0),
    review_state    text NOT NULL DEFAULT 'DRAFT'
                    CHECK (review_state IN ('DRAFT', 'IN_REVIEW', 'APPROVED', 'REJECTED', 'RETIRED')),
    reusable_flag   boolean NOT NULL DEFAULT false,
    owner_id        uuid NOT NULL,
    evidence_id     uuid NOT NULL,
    reviewed_by     uuid,
    reviewed_at     timestamptz,
    valid_until     timestamptz,
    created_at      timestamptz NOT NULL DEFAULT transaction_timestamp(),
    PRIMARY KEY (tenant_id, memory_id),
    UNIQUE (tenant_id, memory_code, version_number),
    CHECK (NOT reusable_flag OR (review_state = 'APPROVED' AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL)),
    FOREIGN KEY (tenant_id, owner_id)
        REFERENCES omega.principal (tenant_id, principal_id) ON DELETE RESTRICT,
    FOREIGN KEY (tenant_id, evidence_id)
        REFERENCES omega.evidence_record (tenant_id, evidence_id) ON DELETE RESTRICT,
    FOREIGN KEY (tenant_id, reviewed_by)
        REFERENCES omega.principal (tenant_id, principal_id) ON DELETE RESTRICT
);

CREATE TABLE omega.entity_relationship (
    tenant_id       uuid NOT NULL,
    relationship_id uuid NOT NULL DEFAULT gen_random_uuid(),
    from_object_id  uuid NOT NULL,
    to_object_id    uuid NOT NULL,
    relationship_type text NOT NULL,
    evidence_id     uuid NOT NULL,
    confidence      numeric(6,5) CHECK (confidence IS NULL OR confidence BETWEEN 0 AND 1),
    valid_from      timestamptz,
    valid_until     timestamptz,
    created_at      timestamptz NOT NULL DEFAULT transaction_timestamp(),
    PRIMARY KEY (tenant_id, relationship_id),
    CHECK (from_object_id <> to_object_id),
    CHECK (valid_until IS NULL OR valid_from IS NULL OR valid_until > valid_from),
    FOREIGN KEY (tenant_id, from_object_id)
        REFERENCES omega.managed_object (tenant_id, object_id) ON DELETE RESTRICT,
    FOREIGN KEY (tenant_id, to_object_id)
        REFERENCES omega.managed_object (tenant_id, object_id) ON DELETE RESTRICT,
    FOREIGN KEY (tenant_id, evidence_id)
        REFERENCES omega.evidence_record (tenant_id, evidence_id) ON DELETE RESTRICT
);

CREATE TABLE omega.audit_event (
    tenant_id       uuid NOT NULL,
    event_id        uuid NOT NULL DEFAULT gen_random_uuid(),
    actor_id        uuid NOT NULL,
    subject_id      uuid,
    event_type      text NOT NULL,
    policy_version  text,
    correlation_id  uuid NOT NULL,
    occurred_at     timestamptz NOT NULL DEFAULT transaction_timestamp(),
    payload_sha256  text CHECK (payload_sha256 IS NULL OR payload_sha256 ~ '^[0-9a-f]{64}$'),
    PRIMARY KEY (tenant_id, event_id),
    FOREIGN KEY (tenant_id, actor_id)
        REFERENCES omega.principal (tenant_id, principal_id) ON DELETE RESTRICT,
    FOREIGN KEY (tenant_id, subject_id)
        REFERENCES omega.managed_object (tenant_id, object_id) ON DELETE RESTRICT
);

CREATE INDEX source_record_retrieved_idx
    ON omega.source_record (tenant_id, retrieved_at DESC);
CREATE INDEX evidence_record_source_idx
    ON omega.evidence_record (tenant_id, source_id, captured_at DESC);
CREATE INDEX managed_object_owner_idx
    ON omega.managed_object (tenant_id, owner_id, lifecycle_state);
CREATE INDEX assumption_subject_idx
    ON omega.assumption (tenant_id, subject_id, validation_state);
CREATE INDEX metric_observation_series_idx
    ON omega.metric_observation (tenant_id, metric_id, object_id, period_end DESC);
CREATE INDEX relationship_from_idx
    ON omega.entity_relationship (tenant_id, from_object_id, relationship_type);
CREATE INDEX audit_event_subject_idx
    ON omega.audit_event (tenant_id, subject_id, occurred_at DESC);

CREATE OR REPLACE FUNCTION omega.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
    NEW.updated_at := clock_timestamp();
    RETURN NEW;
END;
$function$;

CREATE TRIGGER managed_object_set_updated_at
    BEFORE UPDATE ON omega.managed_object
    FOR EACH ROW EXECUTE FUNCTION omega.set_updated_at();

CREATE TRIGGER assumption_set_updated_at
    BEFORE UPDATE ON omega.assumption
    FOR EACH ROW EXECUTE FUNCTION omega.set_updated_at();

-- SECURITY INVOKER ensures tenant RLS is evaluated as the querying role.
CREATE VIEW omega.navigation_metric
WITH (security_invoker = true)
AS
SELECT DISTINCT ON (o.tenant_id, o.metric_id, o.object_id)
       o.tenant_id,
       o.metric_id,
       d.metric_code,
       o.object_id,
       o.period_end,
       o.observed_value AS current_value,
       o.target_value,
       CASE WHEN o.target_value IS NOT NULL AND o.target_value <> 0
            THEN o.observed_value / o.target_value
       END AS progress_ratio,
       CASE WHEN o.target_value IS NOT NULL AND o.target_value <> 0
            THEN (o.observed_value / o.target_value) * 100
       END AS progress_pct,
       o.confidence,
       o.quality_state,
       o.evidence_id
FROM omega.metric_observation AS o
JOIN omega.metric_definition AS d
  ON d.tenant_id = o.tenant_id AND d.metric_id = o.metric_id
ORDER BY o.tenant_id, o.metric_id, o.object_id, o.period_end DESC, o.observed_at DESC;

-- Velocity uses only the latest VALID observation for each measurement endpoint.
-- The result is a change rate in the declared metric unit per elapsed second, not a unitless score.
CREATE VIEW omega.metric_velocity
WITH (security_invoker = true)
AS
WITH ranked AS (
    SELECT o.tenant_id, o.metric_id, o.object_id, d.metric_code, d.unit,
           o.observation_id, o.period_start, o.period_end, o.observed_value,
           o.evidence_id, o.confidence, o.quality_state, o.observed_at,
           ROW_NUMBER() OVER (
               PARTITION BY o.tenant_id, o.metric_id, o.object_id, o.period_end
               ORDER BY o.observed_at DESC, o.observation_id DESC
           ) AS endpoint_rank
    FROM omega.metric_observation AS o
    JOIN omega.metric_definition AS d
      ON d.tenant_id = o.tenant_id AND d.metric_id = o.metric_id
),
valid_observations AS (
    SELECT tenant_id, metric_id, object_id, metric_code, unit,
           observation_id, period_start, period_end, observed_value,
           evidence_id, confidence, quality_state
    FROM ranked
    WHERE endpoint_rank = 1
      AND quality_state = 'VALID'
),
ordered AS (
    SELECT v.*,
           LAG(v.period_end) OVER (
               PARTITION BY v.tenant_id, v.metric_id, v.object_id
               ORDER BY v.period_end, v.observation_id
           ) AS previous_period_end,
           LAG(v.observed_value) OVER (
               PARTITION BY v.tenant_id, v.metric_id, v.object_id
               ORDER BY v.period_end, v.observation_id
           ) AS previous_value,
           LAG(v.evidence_id) OVER (
               PARTITION BY v.tenant_id, v.metric_id, v.object_id
               ORDER BY v.period_end, v.observation_id
           ) AS previous_evidence_id
    FROM valid_observations AS v
)
SELECT tenant_id, metric_id, object_id, metric_code, unit,
       period_end, previous_period_end,
       EXTRACT(EPOCH FROM (period_end - previous_period_end)) AS elapsed_seconds,
       (observed_value - previous_value)
       / NULLIF(EXTRACT(EPOCH FROM (period_end - previous_period_end)), 0) AS value_per_second,
       evidence_id, previous_evidence_id, confidence, quality_state
FROM ordered
WHERE previous_period_end IS NOT NULL
  AND period_end > previous_period_end;

-- RLS: absent app.tenant_id returns NULL and therefore exposes no tenant rows.
-- app.tenant_id must be set transaction-locally by a trusted authenticated gateway.
-- This GUC alone is not cryptographic identity; see the assurance document.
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
        EXECUTE format('ALTER TABLE omega.%I ENABLE ROW LEVEL SECURITY', table_name);
        EXECUTE format('ALTER TABLE omega.%I FORCE ROW LEVEL SECURITY', table_name);
        EXECUTE format(
            'CREATE POLICY tenant_isolation ON omega.%I USING (tenant_id = NULLIF(current_setting(''app.tenant_id'', true), '''')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting(''app.tenant_id'', true), '''')::uuid)',
            table_name
        );
    END LOOP;
END;
$rls$;

COMMENT ON SCHEMA omega IS
    'QQQ OMEGA X governed intelligence core; runtime roles and tenant identity are provisioned separately.';
COMMENT ON TABLE omega.audit_event IS
    'Append-oriented audit metadata. Runtime role should receive SELECT/INSERT only; export to separately controlled retention.';
COMMENT ON VIEW omega.navigation_metric IS
    'Latest metric observation per tenant/metric/object; progress is derived and may exceed 100 percent.';
COMMENT ON VIEW omega.metric_velocity IS
    'Derived metric-unit per second from timestamped observations; not a precision-time claim.';

COMMIT;
