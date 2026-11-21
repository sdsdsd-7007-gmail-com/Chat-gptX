import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  assessAutopilotOutcome,
  createAutopilotBlueprint
} from '../src/autopilot-factory.mjs';

const cliPath = fileURLToPath(new URL('../scripts/create-autopilot-blueprint.mjs', import.meta.url));

const issue = (overrides = {}) => ({
  issueId: 'incident-2026-001',
  title: 'Recurring inventory synchronization delay',
  description: 'Investigate delayed inventory updates, current service impact and future prevention options.',
  timeHorizon: 'cross-temporal',
  domain: 'operations',
  severity: 'high',
  createdAtUtc: '2026-11-21T08:00:00Z',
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
