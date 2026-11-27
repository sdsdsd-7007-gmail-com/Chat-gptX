-- QQQ Ω Meta-Intelligence Governance schema v1.0.0
-- PostgreSQL reference DDL only. Not executed against Supabase or any live database.
-- Run only after owner approval, migration review, backup and staging validation.

CREATE TABLE IF NOT EXISTS qqq_reality_object (
    reality_object_id UUID PRIMARY KEY,
    object_type VARCHAR(100) NOT NULL,
    canonical_key VARCHAR(255) NOT NULL UNIQUE,
    object_name VARCHAR(500) NOT NULL,
    source_of_truth VARCHAR(1000) NOT NULL,
    accountable_owner VARCHAR(255) NOT NULL,
    valid_from TIMESTAMPTZ,
    valid_to TIMESTAMPTZ,
    lifecycle_status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE'
        CHECK (lifecycle_status IN ('ACTIVE','INACTIVE','DISPUTED','RETIRED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (valid_to IS NULL OR valid_from IS NULL OR valid_to >= valid_from)
);

CREATE TABLE IF NOT EXISTS qqq_evidence_record (
    evidence_id UUID PRIMARY KEY,
    reality_object_id UUID REFERENCES qqq_reality_object(reality_object_id),
    source_uri TEXT NOT NULL,
    publisher VARCHAR(500) NOT NULL,
    source_published_at TIMESTAMPTZ,
    retrieved_at TIMESTAMPTZ NOT NULL,
    content_sha256 CHAR(64),
    evidence_state VARCHAR(20) NOT NULL
        CHECK (evidence_state IN ('VERIFIED','REPORTED','ESTIMATED','INFERRED','STALE','CONFLICTED','UNKNOWN','NOT_CONNECTED')),
    data_classification VARCHAR(30) NOT NULL
        CHECK (data_classification IN ('PUBLIC','INTERNAL','CONFIDENTIAL','RESTRICTED')),
    permitted_purpose TEXT NOT NULL,
    retention_rule VARCHAR(255) NOT NULL,
    evidence_owner VARCHAR(255) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS qqq_layer_record (
    layer_record_id UUID PRIMARY KEY,
    layer_code VARCHAR(5) NOT NULL
        CHECK (layer_code IN ('L0','L1','L2','L3','L4','L5','L6','L7','L8','L9','L10','L11','L12','L13','L14','L15','L16','L17','L18')),
    subject_type VARCHAR(100) NOT NULL,
    subject_key VARCHAR(255) NOT NULL,
    parent_layer_record_id UUID REFERENCES qqq_layer_record(layer_record_id),
    input_summary TEXT NOT NULL,
    output_summary TEXT NOT NULL,
    evidence_state VARCHAR(20) NOT NULL
        CHECK (evidence_state IN ('VERIFIED','REPORTED','ESTIMATED','INFERRED','STALE','CONFLICTED','UNKNOWN','NOT_CONNECTED')),
    maturity_level SMALLINT NOT NULL CHECK (maturity_level BETWEEN 0 AND 5),
    quality_score NUMERIC(5,2) CHECK (quality_score BETWEEN 0 AND 100),
    confidence_score NUMERIC(5,2) CHECK (confidence_score BETWEEN 0 AND 100),
    method_version VARCHAR(40) NOT NULL,
    owner_role VARCHAR(255) NOT NULL,
    reviewer_role VARCHAR(255),
    governance_status VARCHAR(25) NOT NULL
        CHECK (governance_status IN ('PROPOSED','IN_PROGRESS','VERIFIED','ACCEPTED','BLOCKED','NOT_RUN','UNKNOWN')),
    decision_reference VARCHAR(255),
    stop_or_rollback_condition TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    reviewed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS qqq_wisdom_assessment (
    wisdom_assessment_id UUID PRIMARY KEY,
    layer_record_id UUID NOT NULL REFERENCES qqq_layer_record(layer_record_id),
    truth_score NUMERIC(5,2) NOT NULL CHECK (truth_score BETWEEN 0 AND 100),
    clarity_score NUMERIC(5,2) NOT NULL CHECK (clarity_score BETWEEN 0 AND 100),
    benefit_score NUMERIC(5,2) NOT NULL CHECK (benefit_score BETWEEN 0 AND 100),
    sustainability_score NUMERIC(5,2) NOT NULL CHECK (sustainability_score BETWEEN 0 AND 100),
    hard_gate_status VARCHAR(20) NOT NULL
        CHECK (hard_gate_status IN ('CLEAR','HOLD','UNKNOWN')),
    wisdom_score NUMERIC(5,2) CHECK (wisdom_score BETWEEN 0 AND 100),
    rubric_version VARCHAR(40) NOT NULL,
    assessor VARCHAR(255) NOT NULL,
    reviewer VARCHAR(255),
    assessed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS qqq_learning_cycle (
    learning_cycle_id UUID PRIMARY KEY,
    source_layer_record_id UUID REFERENCES qqq_layer_record(layer_record_id),
    outcome_reference VARCHAR(255) NOT NULL,
    expected_result TEXT NOT NULL,
    actual_result TEXT NOT NULL,
    lesson TEXT NOT NULL,
    pattern_reference VARCHAR(255),
    improvement_action TEXT,
    effectiveness_score NUMERIC(5,2) CHECK (effectiveness_score BETWEEN 0 AND 100),
    owner_role VARCHAR(255) NOT NULL,
    reviewer_role VARCHAR(255),
    cycle_status VARCHAR(20) NOT NULL
        CHECK (cycle_status IN ('OPEN','CLOSED_VERIFIED','BLOCKED','NOT_RUN','REJECTED')),
    method_version VARCHAR(40) NOT NULL,
    opened_at TIMESTAMPTZ NOT NULL,
    closed_at TIMESTAMPTZ,
    evidence_reference TEXT NOT NULL,
    CHECK (closed_at IS NULL OR closed_at >= opened_at)
);

CREATE TABLE IF NOT EXISTS qqq_foresight_scenario (
    scenario_id UUID PRIMARY KEY,
    scenario_name VARCHAR(255) NOT NULL,
    forecast_variable VARCHAR(255) NOT NULL,
    forecast_value NUMERIC(24,8),
    probability_pct NUMERIC(5,2) CHECK (probability_pct BETWEEN 0 AND 100),
    confidence_score NUMERIC(5,2) CHECK (confidence_score BETWEEN 0 AND 100),
    expected_value NUMERIC(24,8),
    unit_of_measure VARCHAR(100) NOT NULL,
    forecast_as_of TIMESTAMPTZ NOT NULL,
    horizon_end TIMESTAMPTZ NOT NULL,
    assumptions TEXT NOT NULL,
    evidence_reference TEXT NOT NULL,
    actual_value NUMERIC(24,8),
    evaluated_at TIMESTAMPTZ,
    scoring_method VARCHAR(40) NOT NULL
        CHECK (scoring_method IN ('WAPE','Brier','INTERVAL_COVERAGE','OTHER')),
    CHECK (horizon_end > forecast_as_of)
);

CREATE TABLE IF NOT EXISTS qqq_strategic_navigation (
    navigation_id UUID PRIMARY KEY,
    objective_key VARCHAR(255) NOT NULL,
    kpi_key VARCHAR(255) NOT NULL,
    formula_version VARCHAR(40) NOT NULL,
    unit_of_measure VARCHAR(100) NOT NULL,
    direction_of_improvement VARCHAR(10) NOT NULL
        CHECK (direction_of_improvement IN ('UP','DOWN','RANGE')),
    baseline_value NUMERIC(24,8),
    current_state NUMERIC(24,8),
    target_state NUMERIC(24,8),
    gap_value NUMERIC(24,8),
    velocity_per_period NUMERIC(24,8),
    acceleration_per_period_squared NUMERIC(24,8),
    confidence_score NUMERIC(5,2) CHECK (confidence_score BETWEEN 0 AND 100),
    source_reference TEXT NOT NULL,
    measurement_period_start TIMESTAMPTZ NOT NULL,
    measurement_period_end TIMESTAMPTZ NOT NULL,
    accountable_owner VARCHAR(255) NOT NULL,
    CHECK (measurement_period_end >= measurement_period_start)
);

CREATE TABLE IF NOT EXISTS qqq_meta_intelligence_snapshot (
    meta_snapshot_id UUID PRIMARY KEY,
    scope_key VARCHAR(255) NOT NULL,
    data_trust_index NUMERIC(5,2) CHECK (data_trust_index BETWEEN 0 AND 100),
    knowledge_quality_index NUMERIC(5,2) CHECK (knowledge_quality_index BETWEEN 0 AND 100),
    decision_quality_index NUMERIC(5,2) CHECK (decision_quality_index BETWEEN 0 AND 100),
    learning_effectiveness NUMERIC(5,2) CHECK (learning_effectiveness BETWEEN 0 AND 100),
    adaptation_effectiveness NUMERIC(5,2) CHECK (adaptation_effectiveness BETWEEN 0 AND 100),
    meta_intelligence_score NUMERIC(5,2) CHECK (meta_intelligence_score BETWEEN 0 AND 100),
    component_coverage_pct NUMERIC(5,2) NOT NULL CHECK (component_coverage_pct BETWEEN 0 AND 100),
    critical_blocker_count INTEGER NOT NULL DEFAULT 0 CHECK (critical_blocker_count >= 0),
    score_method_version VARCHAR(40) NOT NULL,
    calculated_at TIMESTAMPTZ NOT NULL,
    governance_disposition VARCHAR(20) NOT NULL
        CHECK (governance_disposition IN ('HOLD','NOT_COMPUTABLE','ELIGIBLE_FOR_REVIEW','ACCEPTED')),
    evidence_reference TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS qqq_evolution_cycle (
    evolution_cycle_id UUID PRIMARY KEY,
    cycle_number BIGINT NOT NULL UNIQUE CHECK (cycle_number > 0),
    baseline_version VARCHAR(100) NOT NULL,
    candidate_version VARCHAR(100) NOT NULL,
    baseline_score NUMERIC(5,2) CHECK (baseline_score BETWEEN 0 AND 100),
    improved_score NUMERIC(5,2) CHECK (improved_score BETWEEN 0 AND 100),
    improvement_pct NUMERIC(7,3),
    evaluation_scope TEXT NOT NULL,
    regression_status VARCHAR(20) NOT NULL
        CHECK (regression_status IN ('CLEAR','REGRESSION','UNKNOWN')),
    independent_review_status VARCHAR(20) NOT NULL
        CHECK (independent_review_status IN ('APPROVED','CHANGES_REQUESTED','PENDING','NOT_RECORDED')),
    staging_status VARCHAR(20) NOT NULL
        CHECK (staging_status IN ('ACCEPTED','REJECTED','PENDING','NOT_RUN')),
    release_status VARCHAR(20) NOT NULL
        CHECK (release_status IN ('AUTHORIZED','HOLD','NOT_AUTHORIZED')),
    rollback_reference TEXT NOT NULL,
    evidence_reference TEXT NOT NULL,
    owner_role VARCHAR(255) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_qqq_layer_record_subject
    ON qqq_layer_record(layer_code, subject_key, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_qqq_evidence_state_time
    ON qqq_evidence_record(evidence_state, retrieved_at DESC);
CREATE INDEX IF NOT EXISTS idx_qqq_learning_status
    ON qqq_learning_cycle(cycle_status, opened_at DESC);
CREATE INDEX IF NOT EXISTS idx_qqq_foresight_horizon
    ON qqq_foresight_scenario(horizon_end, forecast_as_of);
