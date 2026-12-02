import { createHash } from 'node:crypto';

export const AUTOPILOT_FACTORY_VERSION = '1.0.1';

const HARD_LIMITS = Object.freeze({
  maxChildren: 5,
  maxIterations: 5,
  maxToolCalls: 20,
  maxEvidenceReferences: 20
});

const HORIZONS = new Set(['past', 'now', 'future', 'cross-temporal']);
const DOMAINS = new Set([
  'operations', 'data', 'security', 'software', 'strategy',
  'service', 'sustainability', 'unknown'
]);
const SEVERITIES = new Set(['low', 'medium', 'high', 'critical']);

const COMMON_CAPABILITIES = Object.freeze([
  'evidence.read',
  'evidence.compare',
  'analysis.summarize',
  'recommendation.draft',
  'kpi.evaluate'
]);

const FORBIDDEN_CAPABILITIES = Object.freeze([
  'credential.read',
  'secret.export',
  'policy.modify',
  'permission.grant',
  'production.write',
  'production.deploy',
  'data.delete',
  'external.publish',
  'financial.execute',
  'self.modify',
  'child.create'
]);

const TEMPORAL_TEMPLATES = Object.freeze({
  past: Object.freeze({
    templateId: 'historical-review',
    name: 'Historical Review Autopilot',
    horizon: 'past',
    mandate: 'Reconstruct what happened from dated evidence; separate verified facts, interpretations, contradictions and unknowns.',
    work: [
      'Build an event timeline with source dates and retrieval dates.',
      'Compare intended outcomes with measured outcomes.',
      'Identify plausible contributing factors without treating correlation as proof of causation.',
      'Extract lessons and unresolved questions for future prevention.'
    ],
    deliverables: ['evidence_timeline', 'root_cause_hypotheses', 'lessons_learned', 'open_questions'],
    metrics: ['source_coverage', 'timeline_completeness', 'reviewer_acceptance_rate']
  }),
  now: Object.freeze({
    templateId: 'current-triage',
    name: 'Current-State Triage Autopilot',
    horizon: 'now',
    mandate: 'Assess the latest available state, freshness, severity, dependencies and immediate decision needs without executing external actions.',
    work: [
      'Validate source freshness and identify missing or conflicting signals.',
      'Classify impact, urgency, scope and affected workstreams.',
      'Separate confirmed current facts from assumptions and stale observations.',
      'Draft bounded response options with owners and verification criteria.'
    ],
    deliverables: ['current_state_snapshot', 'priority_assessment', 'response_options', 'verification_checklist'],
    metrics: ['fresh_evidence_coverage', 'triage_acceptance_rate', 'time_to_verified_assessment']
  }),
  future: Object.freeze({
    templateId: 'future-foresight',
    name: 'Future Foresight Autopilot',
    horizon: 'future',
    mandate: 'Create conditional scenarios, leading indicators and preparedness options; forecasts must state assumptions and uncertainty.',
    work: [
      'Define a bounded planning horizon and explicit assumptions.',
      'Create plausible upside, baseline and downside scenarios.',
      'Identify observable leading indicators and decision triggers.',
      'Propose reversible preparedness options and review dates.'
    ],
    deliverables: ['scenario_set', 'assumption_register', 'early_warning_indicators', 'contingency_options'],
    metrics: ['scenario_coverage', 'indicator_observability', 'forecast_calibration']
  })
});

const DOMAIN_TEMPLATES = Object.freeze({
  operations: Object.freeze({
    templateId: 'operations-optimization',
    name: 'Operations Optimization Autopilot',
    mandate: 'Map process constraints, handoffs, queues, service levels and measurable improvement opportunities.',
    work: ['Map the as-is process and ownership.', 'Identify bottlenecks and failure points.', 'Compare low-risk improvement options.', 'Define operational acceptance and rollback criteria.'],
    deliverables: ['process_map', 'bottleneck_register', 'improvement_options', 'operational_kpis'],
    capabilities: ['process.map', 'kpi.evaluate']
  }),
  data: Object.freeze({
    templateId: 'data-integrity',
    name: 'Data Integrity Autopilot',
    mandate: 'Assess data contracts, provenance, freshness, completeness, duplication and reconciliation risks.',
    work: ['Inspect schema and field contracts.', 'Check provenance, completeness and freshness evidence.', 'Identify duplicates, conflicts and broken lineage.', 'Draft quarantine and repair recommendations.'],
    deliverables: ['data_quality_report', 'lineage_gaps', 'reconciliation_plan', 'data_quality_kpis'],
    capabilities: ['data.contract_review', 'data.provenance_review']
  }),
  security: Object.freeze({
    templateId: 'security-governance',
    name: 'Security Governance Autopilot',
    mandate: 'Review documented defensive controls, access scope, approval boundaries and audit evidence; do not probe external systems.',
    work: ['Review declared permissions and trust boundaries.', 'Check least-privilege and separation-of-duties evidence.', 'Identify missing logging, review or recovery controls.', 'Draft defensive mitigations and approval requirements.'],
    deliverables: ['control_gap_register', 'access_scope_review', 'risk_treatment_options', 'security_acceptance_criteria'],
    capabilities: ['security.policy_review', 'security.audit_review']
  }),
  software: Object.freeze({
    templateId: 'software-reliability',
    name: 'Software Reliability Autopilot',
    mandate: 'Review software change evidence, test coverage, failure modes, dependency risk and recovery readiness.',
    work: ['Map code changes to acceptance criteria.', 'Review test and CI evidence for the exact candidate version.', 'Identify reliability and dependency risks.', 'Draft staged verification and rollback steps.'],
    deliverables: ['change_impact_map', 'test_evidence_matrix', 'reliability_risks', 'release_gate_recommendation'],
    capabilities: ['software.change_review', 'software.test_evidence_review']
  }),
  strategy: Object.freeze({
    templateId: 'strategy-alignment',
    name: 'Strategy Alignment Autopilot',
    mandate: 'Connect the issue to strategic objectives, alternatives, constraints, expected value and measurable outcomes.',
    work: ['Map the issue to stated objectives.', 'Compare strategic options and trade-offs.', 'Identify dependencies, assumptions and externalities.', 'Propose measurable objectives and review checkpoints.'],
    deliverables: ['objective_alignment_map', 'option_comparison', 'dependency_register', 'outcome_kpis'],
    capabilities: ['strategy.map_objectives', 'strategy.compare_options']
  }),
  service: Object.freeze({
    templateId: 'service-quality',
    name: 'Service Quality Autopilot',
    mandate: 'Review service outcomes, user impact, reliability, accessibility and feedback signals.',
    work: ['Map impacted users and service journeys.', 'Review verified service-level and feedback evidence.', 'Identify failure demand and recurring friction.', 'Draft service recovery and quality measures.'],
    deliverables: ['service_impact_map', 'service_gap_register', 'recovery_options', 'service_kpis'],
    capabilities: ['service.journey_review', 'service.kpi_review']
  }),
  sustainability: Object.freeze({
    templateId: 'resource-sustainability',
    name: 'Resource Sustainability Autopilot',
    mandate: 'Assess resource flows, resilience, waste, lifecycle effects and measurable sustainability trade-offs.',
    work: ['Map relevant resource flows and boundaries.', 'Separate measured quantities from estimates.', 'Identify resilience and waste-reduction opportunities.', 'Draft monitored options with lifecycle assumptions.'],
    deliverables: ['resource_flow_map', 'lifecycle_assumptions', 'resilience_options', 'resource_kpis'],
    capabilities: ['resource.flow_review', 'resource.lifecycle_review']
  })
});

const METRICS = Object.freeze({
  evidence_coverage: { direction: 'higher', unit: 'ratio' },
  acceptance_rate: { direction: 'higher', unit: 'ratio' },
  false_positive_rate: { direction: 'lower', unit: 'ratio' },
  p95_latency_ms: { direction: 'lower', unit: 'milliseconds' },
  cost_per_accepted_result: { direction: 'lower', unit: 'declared_cost_unit' }
});

const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

function validUtc(value) {
  if (typeof value !== 'string') return false;
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?Z$/);
  if (!match) return false;
  const date = new Date(value);
  return !Number.isNaN(date.getTime()) &&
    date.getUTCFullYear() === Number(match[1]) &&
    date.getUTCMonth() + 1 === Number(match[2]) &&
    date.getUTCDate() === Number(match[3]) &&
    date.getUTCHours() === Number(match[4]) &&
    date.getUTCMinutes() === Number(match[5]) &&
    date.getUTCSeconds() === Number(match[6]);
}

function cleanText(value, maxLength) {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

function cleanReferences(value, maximum = HARD_LIMITS.maxEvidenceReferences) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value
    .filter((item) => typeof item === 'string')
    .map((item) => item.trim().slice(0, 2048))
    .filter(Boolean))]
    .slice(0, maximum);
}

function digest(value) {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex');
}

function normalizedLimits(options) {
  if (!isRecord(options)) throw new TypeError('options must be an object');
  const requested = isRecord(options.limits) ? options.limits : {};
  const maxChildren = requested.maxChildren ?? HARD_LIMITS.maxChildren;
  const maxIterations = requested.maxIterations ?? 3;
  const maxToolCalls = requested.maxToolCalls ?? 12;
  const maxEvidenceReferences = requested.maxEvidenceReferences ?? HARD_LIMITS.maxEvidenceReferences;
  if (!Number.isInteger(maxChildren) || maxChildren < 1 || maxChildren > HARD_LIMITS.maxChildren) {
    throw new RangeError('limits.maxChildren must be an integer from 1 to ' + HARD_LIMITS.maxChildren);
  }
  if (!Number.isInteger(maxIterations) || maxIterations < 1 || maxIterations > HARD_LIMITS.maxIterations) {
    throw new RangeError('limits.maxIterations must be an integer from 1 to ' + HARD_LIMITS.maxIterations);
  }
  if (!Number.isInteger(maxToolCalls) || maxToolCalls < 0 || maxToolCalls > HARD_LIMITS.maxToolCalls) {
    throw new RangeError('limits.maxToolCalls must be an integer from 0 to ' + HARD_LIMITS.maxToolCalls);
  }
  if (!Number.isInteger(maxEvidenceReferences) || maxEvidenceReferences < 1 || maxEvidenceReferences > HARD_LIMITS.maxEvidenceReferences) {
    throw new RangeError('limits.maxEvidenceReferences must be an integer from 1 to ' + HARD_LIMITS.maxEvidenceReferences);
  }
  return { maxChildren, maxIterations, maxToolCalls, maxEvidenceReferences };
}

function selectedTemplates(horizon, domain) {
  const temporal = horizon === 'cross-temporal'
    ? [TEMPORAL_TEMPLATES.past, TEMPORAL_TEMPLATES.now, TEMPORAL_TEMPLATES.future]
    : [TEMPORAL_TEMPLATES[horizon]];
  const selected = [Object.freeze({
    templateId: 'evidence-integrity',
    name: 'Evidence Integrity Autopilot',
    horizon: 'all',
    mandate: 'Check source traceability, provenance, freshness, contradiction handling and evidence sufficiency before downstream conclusions.',
    work: ['Check that every material claim maps to a registered source.', 'Record source dates, retrieval dates and known limitations.', 'Flag contradictions, unsupported claims and missing evidence.', 'Return a verifiable evidence register.'],
    deliverables: ['evidence_register', 'freshness_report', 'contradiction_register', 'evidence_gaps'],
    metrics: ['source_coverage', 'fresh_evidence_coverage', 'reviewer_acceptance_rate']
  }), ...temporal];
  if (domain !== 'unknown' && DOMAIN_TEMPLATES[domain]) selected.push(DOMAIN_TEMPLATES[domain]);
  return selected;
}

function buildChild(template, root, limits, evidenceReferences, blocked) {
  const childCore = {
    schemaVersion: '1.0',
    autopilotId: 'ap-' + digest({ rootId: root.factoryId, templateId: template.templateId }).slice(0, 16),
    templateId: template.templateId,
    name: template.name,
    version: 1,
    parentFactoryId: root.factoryId,
    issueId: root.issue.issueId,
    timeHorizon: template.horizon || root.issue.timeHorizon,
    domain: root.issue.domain,
    mandate: template.mandate,
    workPlan: [...template.work],
    deliverables: [...template.deliverables],
    evaluationMetrics: [...(template.metrics || ['reviewer_acceptance_rate'])],
    evidenceReferences: [...evidenceReferences],
    runtime: {
      mode: 'ANALYSIS_ONLY',
      maxIterations: limits.maxIterations,
      maxToolCalls: limits.maxToolCalls,
      maxChildAutopilots: 0,
      maxDepth: 1,
      timeoutSeconds: 300,
      idempotencyRequired: true,
      cancellationSupported: true
    },
    capabilities: [...new Set([...COMMON_CAPABILITIES, ...(template.capabilities || [])])],
    forbiddenCapabilities: [...FORBIDDEN_CAPABILITIES],
    permissions: {
      readOnly: true,
      externalWritesAllowed: false,
      productionAccessAllowed: false,
      credentialAccessAllowed: false,
      policyChangesAllowed: false,
      selfModificationAllowed: false
    },
    approvalPolicy: {
      approvalRequiredBeforeAnySideEffect: true,
      approvalRequiredBeforeHighOrCriticalRecommendationsAreActioned: true,
      reviewerMustBeIndependentFromRequester: true,
      approvalMustBindExactProposalFingerprint: true,
      approvalMustBeAuthenticatedByTrustedService: true,
      failClosedOnMissingOrExpiredApproval: true
    },
    status: blocked ? 'BLOCKED' : 'PROPOSED'
  };
  return { ...childCore, specFingerprint: digest(childCore) };
}

/**
 * Deterministically creates a bounded family of specialist autopilot blueprints.
 * It creates declarative plans only; it does not instantiate models, grant tools,
 * execute external actions, or recursively create further agents.
 */
export function createAutopilotBlueprint(issue, options = {}) {
  if (!isRecord(issue)) throw new TypeError('issue must be an object');
  const limits = normalizedLimits(options);
  const issueId = cleanText(issue.issueId, 128);
  const title = cleanText(issue.title, 160);
  const description = cleanText(issue.description, 4000);
  const requestedBy = cleanText(issue.requestedBy, 128);
  const createdAtUtc = issue.createdAtUtc;
  const horizon = issue.timeHorizon;
  const domain = issue.domain;
  const severity = issue.severity;
  const evidenceReferences = cleanReferences(issue.evidenceReferences, limits.maxEvidenceReferences);
  const issues = [];

  if (typeof issue.issueId === 'string' && issue.issueId.trim().length > 128) issues.push('issueId exceeds 128 characters');
  if (typeof issue.title === 'string' && issue.title.trim().length > 160) issues.push('title exceeds 160 characters');
  if (typeof issue.description === 'string' && issue.description.trim().length > 4000) issues.push('description exceeds 4000 characters');
  if (typeof issue.requestedBy === 'string' && issue.requestedBy.trim().length > 128) issues.push('requestedBy exceeds 128 characters');

  if (!issueId) issues.push('issueId is required');
  else if (issueId.length > 128) issues.push('issueId exceeds 128 characters');
  if (!title) issues.push('title is required');
  else if (title.length > 160) issues.push('title exceeds 160 characters');
  if (!description) issues.push('description is required');
  else if (description.length > 4000) issues.push('description exceeds 4000 characters');
  if (!requestedBy) issues.push('requestedBy is required for accountability');
  else if (requestedBy.length > 128) issues.push('requestedBy exceeds 128 characters');
  if (!validUtc(createdAtUtc)) issues.push('createdAtUtc must be a real UTC ISO timestamp');
  if (!HORIZONS.has(horizon)) issues.push('timeHorizon must be past, now, future, or cross-temporal');
  if ((horizon === 'future' || horizon === 'cross-temporal') &&
      (!Number.isInteger(issue.futurePlanningHorizonDays) || issue.futurePlanningHorizonDays < 1 || issue.futurePlanningHorizonDays > 3650)) {
    issues.push('futurePlanningHorizonDays must be an integer from 1 to 3650 for future-oriented issues');
  }
  if (!DOMAINS.has(domain)) issues.push('domain is not supported');
  if (!SEVERITIES.has(severity)) issues.push('severity must be low, medium, high, or critical');
  if (!Array.isArray(issue.evidenceReferences)) {
    issues.push('evidenceReferences must be an array');
  } else {
    const rawReferences = issue.evidenceReferences;
    if (rawReferences.length === 0) issues.push('at least one evidence reference is required; missing evidence cannot be treated as a pass');
    if (rawReferences.some((reference) => typeof reference !== 'string' || reference.trim() === '')) {
      issues.push('every evidence reference must be a non-empty string');
    }
    const normalizedReferences = rawReferences.filter((reference) => typeof reference === 'string').map((reference) => reference.trim());
    if (normalizedReferences.some((reference) => reference.length > 2048)) {
      issues.push('an evidence reference exceeds 2048 characters');
    }
    if (new Set(normalizedReferences).size !== normalizedReferences.length) {
      issues.push('evidenceReferences must be unique');
    }
    if (rawReferences.length > limits.maxEvidenceReferences) {
      issues.push('evidenceReferences exceeds the configured limit');
    }
  }
  if (evidenceReferences.length === 0) issues.push('at least one usable evidence reference is required');

  if (!validUtc(createdAtUtc)) {
    throw new TypeError(issues.join('; '));
  }

  const normalizedIssue = {
    issueId: issueId.slice(0, 128) || 'invalid-issue',
    title: title.slice(0, 160) || '[BLOCKED: invalid title]',
    description: description.slice(0, 4000) || '[BLOCKED: invalid description]',
    timeHorizon: HORIZONS.has(horizon) ? horizon : 'cross-temporal',
    futurePlanningHorizonDays: Number.isInteger(issue.futurePlanningHorizonDays) &&
      issue.futurePlanningHorizonDays >= 1 && issue.futurePlanningHorizonDays <= 3650
      ? issue.futurePlanningHorizonDays
      : null,
    domain: DOMAINS.has(domain) ? domain : 'unknown',
    severity: SEVERITIES.has(severity) ? severity : 'critical',
    createdAtUtc,
    requestedBy: requestedBy.slice(0, 128) || 'unknown-requester',
    evidenceReferences: [...evidenceReferences]
  };

  const factoryId = 'factory-' + digest({
    factoryVersion: AUTOPILOT_FACTORY_VERSION,
    issue: normalizedIssue
  }).slice(0, 20);
  const root = { factoryId, issue: normalizedIssue };
  const templates = selectedTemplates(normalizedIssue.timeHorizon, normalizedIssue.domain);
  const selected = templates.slice(0, limits.maxChildren);
  if (selected.length < templates.length) {
    issues.push('child limit applied; lower-priority specialist templates were not generated');
  }

  const blocked = issues.some((item) =>
    item.includes('required') ||
    item.includes('supported') ||
    item.includes('must be') ||
    item.includes('exceeds')
  );

  const children = selected.map((template) =>
    buildChild(template, root, limits, evidenceReferences, blocked)
  );

  const core = {
    schemaVersion: '1.0',
    factoryVersion: AUTOPILOT_FACTORY_VERSION,
    factoryId,
    createdAtUtc,
    status: blocked ? 'BLOCKED' : (selected.length < templates.length ? 'PARTIAL' : 'PROPOSED'),
    issue: normalizedIssue,
    specialistCount: children.length,
    limits,
    children,
    issues,
    governance: {
      executionMode: 'PLAN_ONLY',
      autoExecutionEnabled: false,
      autoPromotionEnabled: false,
      recursiveChildCreationEnabled: false,
      maxDepth: 1,
      policySelfModificationEnabled: false,
      evidenceRequired: true,
      independentReviewRequired: true,
      immutableAuditReferenceRequired: true,
      unknownOrConflictingEvidenceFailsClosed: true
    }
  };
  return { ...core, blueprintFingerprint: digest(core) };
}

/**
 * Scores a measured outcome and returns a learning proposal.
 * A proposal is not a promotion: no child spec or runtime policy is modified.
 */
export function assessAutopilotOutcome(spec, evaluation, policy = {}) {
  if (!isRecord(spec) || typeof spec.autopilotId !== 'string' || typeof spec.specFingerprint !== 'string') {
    throw new TypeError('spec must be a generated autopilot specification');
  }
  if (!isRecord(evaluation)) throw new TypeError('evaluation must be an object');

  if (!isRecord(policy)) throw new TypeError('policy must be an object');
  const minimumSampleSize = policy.minimumSampleSizeForImprovementCandidate ?? 5;
  const approvedMetrics = policy.approvedMetrics ?? Object.keys(METRICS);
  if (!Number.isInteger(minimumSampleSize) || minimumSampleSize < 5 || minimumSampleSize > 10000) {
    throw new RangeError('minimumSampleSizeForImprovementCandidate must be an integer from 5 to 10000');
  }
  if (!Array.isArray(approvedMetrics) || approvedMetrics.length === 0 ||
      approvedMetrics.some((name) => !Object.hasOwn(METRICS, name))) {
    throw new TypeError('approvedMetrics must contain only metrics in the built-in catalogue');
  }

  const metricName = evaluation.metric;
  const metric = approvedMetrics.includes(metricName) ? METRICS[metricName] : undefined;
  const baseline = evaluation.baselineValue;
  const observed = evaluation.observedValue;
  const sampleSize = evaluation.sampleSize;
  const benchmarkId = cleanText(evaluation.benchmarkId, 128);
  const measuredAtUtc = evaluation.measuredAtUtc;
  const evidenceReferences = cleanReferences(evaluation.evidenceReferences);
  const issues = [];

  if (!metric) issues.push('metric is not in the approved evaluation catalogue');
  if (typeof baseline !== 'number' || !Number.isFinite(baseline) || baseline < 0) issues.push('baselineValue must be a non-negative finite number');
  if (typeof observed !== 'number' || !Number.isFinite(observed) || observed < 0) issues.push('observedValue must be a non-negative finite number');
  if (metric?.unit === 'ratio' &&
      ((typeof baseline === 'number' && baseline > 1) || (typeof observed === 'number' && observed > 1))) {
    issues.push('ratio metrics must be between 0 and 1');
  }
  if (!Number.isInteger(sampleSize) || sampleSize < minimumSampleSize) issues.push('sampleSize must be at least ' + minimumSampleSize + ' for an improvement candidate');
  if (!benchmarkId) issues.push('benchmarkId is required');
  if (!validUtc(measuredAtUtc)) issues.push('measuredAtUtc must be a real UTC ISO timestamp');
  if (evidenceReferences.length === 0) issues.push('evaluation evidence references are required');

  const measurable = issues.length === 0;
  const improved = measurable && (
    metric.direction === 'higher' ? observed > baseline : observed < baseline
  );
  const core = {
    proposalId: 'learn-' + digest({
      autopilotId: spec.autopilotId,
      specFingerprint: spec.specFingerprint,
      metric: metricName,
      baseline,
      observed,
      benchmarkId,
      measuredAtUtc,
      evidenceReferences
    }).slice(0, 20),
    targetAutopilotId: spec.autopilotId,
    targetSpecFingerprint: spec.specFingerprint,
    benchmarkId,
    measuredAtUtc: validUtc(measuredAtUtc) ? measuredAtUtc : null,
    metric: metricName || null,
    direction: metric?.direction || 'unknown',
    baselineValue: Number.isFinite(baseline) ? baseline : null,
    observedValue: Number.isFinite(observed) ? observed : null,
    sampleSize: Number.isInteger(sampleSize) ? sampleSize : null,
    evidenceReferences,
    decision: !measurable ? 'NEEDS_EVIDENCE' : (improved ? 'IMPROVEMENT_CANDIDATE' : 'NO_PROMOTION'),
    issues,
    promotion: {
      applied: false,
      requiresIndependentReview: true,
      requiresRegressionAndSafetyEvaluation: true,
      requiresNewVersion: true,
      runtimeChanged: false
    }
  };
  return { ...core, proposalFingerprint: digest(core) };
}
