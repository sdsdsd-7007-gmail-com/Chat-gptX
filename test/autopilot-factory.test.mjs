import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  assessAutopilotOutcome,
  createAutopilotBlueprint
} from '../src/autopilot-factory.mjs';

const cliPath = fileURLToPath(new URL('../scripts/create-autopilot-blueprint.mjs', import.meta.url));
const configPath = fileURLToPath(new URL('../config/qqq-autopilot-factory.example.json', import.meta.url));
const schemaPath = fileURLToPath(new URL('../schemas/qqq-autopilot-blueprint.v1.schema.json', import.meta.url));

const issue = (overrides = {}) => ({
  issueId: 'incident-2026-001',
  title: 'Recurring inventory synchronization delay',
  description: 'Investigate delayed inventory updates, current service impact and future prevention options.',
  timeHorizon: 'cross-temporal',
  domain: 'operations',
  severity: 'high',
  createdAtUtc: '2026-11-21T08:00:00Z',
  futurePlanningHorizonDays: 90,
  requestedBy: 'process-owner-1',
  evidenceReferences: ['evidence:incident-log-001', 'evidence:service-metric-001'],
  ...overrides
});

test('creates evidence-first past, now and future specialists plus a domain specialist', () => {
  const result = createAutopilotBlueprint(issue());
  assert.equal(result.status, 'PROPOSED');
  assert.equal(result.specialistCount, 5);
  assert.deepEqual(
    result.children.map((item) => item.templateId),
    ['evidence-integrity', 'historical-review', 'current-triage', 'future-foresight', 'operations-optimization']
  );
  assert.equal(result.governance.executionMode, 'PLAN_ONLY');
});

test('past-only issues include historical review and the matching domain specialist', () => {
  const result = createAutopilotBlueprint(issue({ timeHorizon: 'past' }));
  assert.deepEqual(result.children.map((item) => item.templateId), ['evidence-integrity', 'historical-review', 'operations-optimization']);
});

test('now-only issues create current triage rather than a future prediction', () => {
  const result = createAutopilotBlueprint(issue({ timeHorizon: 'now' }));
  assert.ok(result.children.some((item) => item.templateId === 'current-triage'));
  assert.ok(!result.children.some((item) => item.templateId === 'future-foresight'));
});

test('future specialist outputs scenarios and indicators, not unconditional predictions', () => {
  const result = createAutopilotBlueprint(issue({ timeHorizon: 'future', domain: 'unknown' }));
  const future = result.children.find((item) => item.templateId === 'future-foresight');
  assert.ok(future);
  assert.ok(future.mandate.includes('conditional scenarios'));
  assert.ok(future.deliverables.includes('early_warning_indicators'));
});

test('security domain creates a defensive governance specialist', () => {
  const result = createAutopilotBlueprint(issue({ timeHorizon: 'now', domain: 'security' }));
  const security = result.children.find((item) => item.templateId === 'security-governance');
  assert.ok(security);
  assert.ok(security.capabilities.includes('security.policy_review'));
  assert.ok(!security.capabilities.includes('network.scan'));
});

test('missing evidence blocks all proposed specialists', () => {
  const result = createAutopilotBlueprint(issue({ evidenceReferences: [] }));
  assert.equal(result.status, 'BLOCKED');
  assert.ok(result.children.every((item) => item.status === 'BLOCKED'));
  assert.ok(result.issues.some((item) => item.includes('evidence reference is required')));
});

test('unsupported issue metadata is blocked rather than silently accepted', () => {
  const result = createAutopilotBlueprint(issue({ domain: 'unknown-domain' }));
  assert.equal(result.status, 'BLOCKED');
  assert.ok(result.issues.some((item) => item.includes('domain is not supported')));
});

test('invalid UTC timestamps are rejected', () => {
  assert.throws(
    () => createAutopilotBlueprint(issue({ createdAtUtc: '2026-02-31T08:00:00Z' })),
    /real UTC ISO timestamp/
  );
});

test('child autopilots have bounded iteration, no child spawning and read-only permissions', () => {
  const result = createAutopilotBlueprint(issue());
  for (const child of result.children) {
    assert.equal(child.runtime.maxIterations, 3);
    assert.equal(child.runtime.maxChildAutopilots, 0);
    assert.equal(child.runtime.maxDepth, 1);
    assert.equal(child.runtime.mode, 'ANALYSIS_ONLY');
    assert.equal(child.permissions.readOnly, true);
    assert.equal(child.permissions.externalWritesAllowed, false);
    assert.equal(child.permissions.selfModificationAllowed, false);
  }
});

test('forbidden capabilities cannot be removed by caller options', () => {
  const result = createAutopilotBlueprint(issue());
  const child = result.children[0];
  for (const blocked of ['production.write', 'permission.grant', 'policy.modify', 'self.modify', 'credential.read']) {
    assert.ok(child.forbiddenCapabilities.includes(blocked));
  }
});

test('requested limits may reduce but cannot exceed hard safety caps', () => {
  const result = createAutopilotBlueprint(issue(), { limits: { maxChildren: 2, maxIterations: 2, maxToolCalls: 4 } });
  assert.equal(result.status, 'PARTIAL');
  assert.equal(result.specialistCount, 2);
  assert.equal(result.children[0].runtime.maxIterations, 2);
  assert.throws(
    () => createAutopilotBlueprint(issue(), { limits: { maxChildren: 99 } }),
    /maxChildren/
  );
});

test('factory output is deterministic for the same issue and options', () => {
  const first = createAutopilotBlueprint(issue());
  const second = createAutopilotBlueprint(issue());
  assert.equal(first.factoryId, second.factoryId);
  assert.equal(first.blueprintFingerprint, second.blueprintFingerprint);
  assert.deepEqual(first.children, second.children);
});

test('learning evaluation proposes improvement only with evidence and a sufficient sample', () => {
  const spec = createAutopilotBlueprint(issue()).children[0];
  const result = assessAutopilotOutcome(spec, {
    metric: 'evidence_coverage',
    baselineValue: 0.78,
    observedValue: 0.91,
    sampleSize: 12,
    benchmarkId: 'benchmark-qz-001',
    measuredAtUtc: '2026-11-21T09:00:00Z',
    evidenceReferences: ['evaluation:run-001']
  });
  assert.equal(result.decision, 'IMPROVEMENT_CANDIDATE');
  assert.equal(result.promotion.applied, false);
  assert.equal(result.promotion.runtimeChanged, false);
  assert.equal(result.promotion.requiresIndependentReview, true);
});

test('small samples and missing evidence cannot promote a specialist', () => {
  const spec = createAutopilotBlueprint(issue()).children[0];
  const result = assessAutopilotOutcome(spec, {
    metric: 'acceptance_rate',
    baselineValue: 0.8,
    observedValue: 0.95,
    sampleSize: 2,
    benchmarkId: 'benchmark-qz-002',
    measuredAtUtc: '2026-11-21T09:00:00Z',
    evidenceReferences: []
  });
  assert.equal(result.decision, 'NEEDS_EVIDENCE');
  assert.equal(result.promotion.applied, false);
});

test('regressed outcomes do not trigger promotion', () => {
  const spec = createAutopilotBlueprint(issue()).children[0];
  const result = assessAutopilotOutcome(spec, {
    metric: 'false_positive_rate',
    baselineValue: 0.04,
    observedValue: 0.09,
    sampleSize: 10,
    benchmarkId: 'benchmark-qz-003',
    measuredAtUtc: '2026-11-21T09:00:00Z',
    evidenceReferences: ['evaluation:run-003']
  });
  assert.equal(result.decision, 'NO_PROMOTION');
});

test('unknown metrics are rejected as insufficient evaluation evidence', () => {
  const spec = createAutopilotBlueprint(issue()).children[0];
  const result = assessAutopilotOutcome(spec, {
    metric: 'model_intelligence_score',
    baselineValue: 0.8,
    observedValue: 0.99,
    sampleSize: 10,
    benchmarkId: 'benchmark-qz-004',
    measuredAtUtc: '2026-11-21T09:00:00Z',
    evidenceReferences: ['evaluation:run-004']
  });
  assert.equal(result.decision, 'NEEDS_EVIDENCE');
  assert.ok(result.issues.some((item) => item.includes('approved evaluation catalogue')));
});


test('CLI emits a valid cross-temporal blueprint from issue JSON', () => {
  const result = spawnSync(process.execPath, [cliPath], {
    input: JSON.stringify(issue()),
    encoding: 'utf8'
  });
  assert.equal(result.status, 0, result.stderr);
  const blueprint = JSON.parse(result.stdout);
  assert.equal(blueprint.status, 'PROPOSED');
  assert.equal(blueprint.specialistCount, 5);
});

test('CLI returns a blocked blueprint when evidence is missing', () => {
  const result = spawnSync(process.execPath, [cliPath], {
    input: JSON.stringify(issue({ evidenceReferences: [] })),
    encoding: 'utf8'
  });
  assert.equal(result.status, 2);
  assert.equal(JSON.parse(result.stdout).status, 'BLOCKED');
});

test('CLI rejects malformed JSON without crashing', () => {
  const result = spawnSync(process.execPath, [cliPath], {
    input: '{"not-json":',
    encoding: 'utf8'
  });
  assert.equal(result.status, 1);
  assert.equal(JSON.parse(result.stdout).status, 'INVALID_INPUT');
});


test('every generated specialist satisfies the versioned schema required-field contract', () => {
  const schema = JSON.parse(readFileSync(schemaPath, 'utf8'));
  const result = createAutopilotBlueprint(issue());
  for (const key of schema.required) assert.ok(Object.hasOwn(result, key), 'missing root field: ' + key);
  for (const key of Object.keys(result)) assert.ok(Object.hasOwn(schema.properties, key), 'unexpected root field: ' + key);
  assert.equal(result.specialistCount, result.children.length);
  assert.deepEqual(result.limits, {
    maxChildren: 5,
    maxIterations: 3,
    maxToolCalls: 12,
    maxEvidenceReferences: 20
  });
  const childSchema = schema.properties.children.items;
  for (const child of result.children) {
    for (const key of childSchema.required) assert.ok(Object.hasOwn(child, key), 'missing child field: ' + key);
    for (const key of Object.keys(child)) assert.ok(Object.hasOwn(childSchema.properties, key), 'unexpected child field: ' + key);
    assert.ok(childSchema.properties.timeHorizon.enum.includes(child.timeHorizon));
    assert.equal(child.specFingerprint.length, 64);
  }
  const domainChild = result.children.find((item) => item.templateId === 'operations-optimization');
  assert.equal(domainChild.timeHorizon, 'cross-temporal');
});

test('future-oriented issues require an explicit bounded planning horizon', () => {
  const result = createAutopilotBlueprint(issue({ futurePlanningHorizonDays: undefined }));
  assert.equal(result.status, 'BLOCKED');
  assert.equal(result.issue.futurePlanningHorizonDays, null);
  assert.ok(result.issues.some((item) => item.includes('futurePlanningHorizonDays')));
});

test('configured evidence reference limit is enforced and returned in the blueprint', () => {
  const result = createAutopilotBlueprint(issue(), {
    limits: { maxEvidenceReferences: 1 }
  });
  assert.equal(result.limits.maxEvidenceReferences, 1);
  assert.equal(result.status, 'BLOCKED');
  assert.ok(result.issues.some((item) => item.includes('evidenceReferences exceeds')));
  assert.throws(
    () => createAutopilotBlueprint(issue(), { limits: { maxEvidenceReferences: 21 } }),
    /maxEvidenceReferences/
  );
});

test('evaluation policy can raise the sample threshold and restrict approved metrics', () => {
  const spec = createAutopilotBlueprint(issue()).children[0];
  const evaluation = {
    metric: 'evidence_coverage',
    baselineValue: 0.78,
    observedValue: 0.91,
    sampleSize: 8,
    benchmarkId: 'benchmark-qz-policy-001',
    measuredAtUtc: '2026-11-21T09:00:00Z',
    evidenceReferences: ['evaluation:run-policy-001']
  };
  const sampleBlocked = assessAutopilotOutcome(spec, evaluation, {
    minimumSampleSizeForImprovementCandidate: 10
  });
  assert.equal(sampleBlocked.decision, 'NEEDS_EVIDENCE');
  const metricBlocked = assessAutopilotOutcome(spec, evaluation, {
    approvedMetrics: ['acceptance_rate']
  });
  assert.equal(metricBlocked.decision, 'NEEDS_EVIDENCE');
  assert.ok(metricBlocked.issues.some((item) => item.includes('approved evaluation catalogue')));
});

test('ratio metrics reject values outside the defined zero-to-one scale', () => {
  const spec = createAutopilotBlueprint(issue()).children[0];
  const result = assessAutopilotOutcome(spec, {
    metric: 'evidence_coverage',
    baselineValue: 0.8,
    observedValue: 1.2,
    sampleSize: 10,
    benchmarkId: 'benchmark-qz-ratio-001',
    measuredAtUtc: '2026-11-21T09:00:00Z',
    evidenceReferences: ['evaluation:run-ratio-001']
  });
  assert.equal(result.decision, 'NEEDS_EVIDENCE');
  assert.ok(result.issues.some((item) => item.includes('between 0 and 1')));
});

test('CLI reads the versioned example configuration', () => {
  const result = spawnSync(process.execPath, [cliPath, '--config', configPath], {
    input: JSON.stringify(issue()),
    encoding: 'utf8'
  });
  assert.equal(result.status, 0, result.stderr);
  const blueprint = JSON.parse(result.stdout);
  assert.equal(blueprint.factoryVersion, '1.0.1');
  assert.equal(blueprint.limits.maxEvidenceReferences, 20);
});

test('CLI rejects a config with an incompatible factory version', () => {
  const temporaryDirectory = mkdtempSync(join(tmpdir(), 'qqq-autopilot-config-'));
  const invalidConfigPath = join(temporaryDirectory, 'invalid-config.json');
  const invalidConfig = JSON.parse(readFileSync(configPath, 'utf8'));
  invalidConfig.factoryVersion = '0.0.0';
  writeFileSync(invalidConfigPath, JSON.stringify(invalidConfig), 'utf8');
  try {
    const result = spawnSync(process.execPath, [cliPath, '--config', invalidConfigPath], {
      input: JSON.stringify(issue()),
      encoding: 'utf8'
    });
    assert.equal(result.status, 1);
    assert.match(JSON.parse(result.stdout).error, /factoryVersion must match/);
  } finally {
    rmSync(temporaryDirectory, { recursive: true, force: true });
  }
});


test('malformed intake text is blocked but still yields a schema-shaped blueprint', () => {
  const result = createAutopilotBlueprint(issue({
    issueId: 'x'.repeat(200),
    title: 't'.repeat(200),
    description: 'd'.repeat(5000),
    requestedBy: 'r'.repeat(200)
  }));
  assert.equal(result.status, 'BLOCKED');
  assert.equal(result.issue.issueId.length, 128);
  assert.equal(result.issue.title.length, 160);
  assert.equal(result.issue.description.length, 4000);
  assert.equal(result.issue.requestedBy.length, 128);
  assert.equal(result.issue.timeHorizon, 'cross-temporal');
  assert.equal(result.issue.futurePlanningHorizonDays, 90);
  const schema = JSON.parse(readFileSync(schemaPath, 'utf8'));
  for (const key of schema.required) assert.ok(Object.hasOwn(result, key));
  for (const key of schema.properties.issue.required) assert.ok(Object.hasOwn(result.issue, key));
});

test('duplicate and overlong evidence references are blocked and normalized safely', () => {
  const result = createAutopilotBlueprint(issue({
    evidenceReferences: ['evidence:duplicate', 'evidence:duplicate', 'z'.repeat(3000)]
  }));
  assert.equal(result.status, 'BLOCKED');
  assert.equal(result.issue.evidenceReferences.length, 2);
  assert.ok(result.issue.evidenceReferences.every((reference) => reference.length <= 2048));
  assert.ok(result.issues.some((item) => item.includes('must be unique')));
  assert.ok(result.issues.some((item) => item.includes('exceeds 2048')));
});

test('future planning horizon outside the allowed range is blocked and normalized', () => {
  const result = createAutopilotBlueprint(issue({ futurePlanningHorizonDays: 9000 }));
  assert.equal(result.status, 'BLOCKED');
  assert.equal(result.issue.futurePlanningHorizonDays, null);
  assert.ok(result.issues.some((item) => item.includes('futurePlanningHorizonDays')));
});

test('non-array evidence input is blocked without emitting malformed child references', () => {
  const result = createAutopilotBlueprint(issue({ evidenceReferences: 'not-an-array' }));
  assert.equal(result.status, 'BLOCKED');
  assert.deepEqual(result.issue.evidenceReferences, []);
});
