import test from 'node:test';
import assert from 'node:assert/strict';
import { applyApprovedEngineUpdate, runStudyCycle } from '../src/assd-autopilot.mjs';

const config = () => ({
  version: 1, minStudyConfidence: 0.8,
  routing: { confidenceThreshold: 0.85 },
  telemetry: { maxRetryCount: 3 },
  kpi: { alertTolerancePercent: 5 },
  resourceEfficiency: { targetPercent: 80 }
});

const study = (overrides = {}) => ({
  studyId: 'study-001',
  studiedAtUtc: '2026-10-28T09:00:00Z',
  requestedBy: 'analyst-1',
  confidence: 0.95,
  sourceReferences: ['evidence:study-001'],
  subsystems: Object.fromEntries(['MCU','CERE','ARRE','IPSU'].map((id) => [id, { status:'pass', evidenceReferences:['evidence:study-001'], reason:id + ' checks passed' }])),
  recommendation: {
    configPath:'routing.confidenceThreshold',
    proposedValue:0.9,
    rationale:'Staging evidence supports a conservative increase.',
    expectedOutcome:'Reduce low-confidence routing by 10% without increasing failed tasks.',
    evidenceReferences:['evidence:study-001']
  },
  ...overrides
});

test('creates an update proposal only when all four subengines pass with evidence', () => {
  const result = runStudyCycle(study(), config());
  assert.equal(result.state, 'REVIEW_UPDATE');
  assert.equal(result.updateProposal.status, 'PENDING_APPROVAL');
  assert.deepEqual(result.subengines.map((item) => item.engineId), ['MCU','CERE','ARRE','IPSU']);
});

test('unknown subsystem signals force investigation and block the update', () => {
  const input = study();
  delete input.subsystems.ARRE;
  const result = runStudyCycle(input, config());
  assert.equal(result.state, 'INVESTIGATE');
  assert.equal(result.updateProposal.status, 'BLOCKED');
});

test('a pass signal without evidence is not accepted', () => {
  const input = study();
  input.subsystems.MCU.evidenceReferences = [];
  const result = runStudyCycle(input, config());
  assert.equal(result.state, 'INVESTIGATE');
  assert.equal(result.subengines.find((item) => item.engineId === 'MCU').status, 'NOT_VERIFIED');
});

test('a failed critical subengine blocks an update', () => {
  const input = study();
  input.subsystems.MCU.status = 'fail';
  const result = runStudyCycle(input, config());
  assert.equal(result.state, 'INVESTIGATE');
  assert.equal(result.subengines.find((item) => item.engineId === 'MCU').severity, 'CRITICAL');
});

test('low-confidence study blocks updates', () => {
  const result = runStudyCycle(study({ confidence:0.5 }), config());
  assert.equal(result.state, 'INVESTIGATE');
  assert.equal(result.updateProposal.status, 'BLOCKED');
});

test('missing source references blocks updates', () => {
  const result = runStudyCycle(study({ sourceReferences:[] }), config());
  assert.equal(result.state, 'INVESTIGATE');
  assert.equal(result.updateProposal.status, 'BLOCKED');
});

test('protected or unknown config paths cannot be proposed', () => {
  const input = study({ recommendation: { configPath:'security.requireApproval', proposedValue:false, rationale:'disable gate', expectedOutcome:'fewer prompts', evidenceReferences:['evidence:study-001'] } });
  const result = runStudyCycle(input, config());
  assert.equal(result.updateProposal.status, 'BLOCKED');
  assert.ok(result.updateProposal.issues.some((item) => item.includes('allowlist')));
});

test('out-of-range or wrong-type values cannot be proposed', () => {
  const input = study({ recommendation: { configPath:'telemetry.maxRetryCount', proposedValue:99, rationale:'retry more', expectedOutcome:'fewer transient failures', evidenceReferences:['evidence:study-001'] } });
  const result = runStudyCycle(input, config());
  assert.equal(result.updateProposal.status, 'BLOCKED');
});

test('study engine emits verified no-update state when no tuning recommendation exists', () => {
  const input = study();
  delete input.recommendation;
  const result = runStudyCycle(input, config());
  assert.equal(result.state, 'STUDY_VERIFIED_NO_UPDATE');
  assert.equal(result.updateProposal, null);
});

test('legacy approval entry point rejects every caller-supplied approval and leaves config unchanged', () => {
  const base = config();
  const result = runStudyCycle(study(), base);
  const before = structuredClone(base);
  const attempts = [
    null,
    { status:'approved', proposalId:result.updateProposal.proposalId, reviewerId:'analyst-1' },
    { status:'approved', proposalId:result.updateProposal.proposalId, reviewerId:'reviewer-2',
      proposalFingerprint:result.updateProposal.fingerprint, evidenceReference:'approval:123',
      approvedAtUtc:'2026-10-28T10:00:00Z', baseConfigVersion:1 },
    { status:'approved', proposalId:'different-proposal', reviewerId:'reviewer-2',
      proposalFingerprint:'0'.repeat(64), evidenceReference:'untrusted', approvedAtUtc:'invalid', baseConfigVersion:999 }
  ];
  for (const approval of attempts) {
    assert.throws(
      () => applyApprovedEngineUpdate(base, result.updateProposal, approval),
      /caller-supplied approval objects are untrusted/
    );
    assert.deepEqual(base, before);
  }
});

test('subengine evidence outside the registered study sources blocks updates', () => {
  const input = study();
  input.subsystems.CERE.evidenceReferences = ['unregistered:reference'];
  const result = runStudyCycle(input, config());
  assert.equal(result.state, 'INVESTIGATE');
  assert.equal(result.subengines.find((item) => item.engineId === 'CERE').status, 'NOT_VERIFIED');
});

test('invalid confidence policy blocks the study rather than falling back silently', () => {
  const invalidConfig = config();
  invalidConfig.minStudyConfidence = 2;
  const result = runStudyCycle(study(), invalidConfig);
  assert.equal(result.state, 'INVESTIGATE');
  assert.ok(result.issues.some((item) => item.includes('minStudyConfidence')));
});

test('not-applicable subengine without evidence blocks study updates', () => {
  const input = study();
  input.subsystems.CERE.status = 'not_applicable';
  input.subsystems.CERE.evidenceReferences = [];
  input.subsystems.CERE.reason = 'No resource-flow domain applies to this test.';
  const result = runStudyCycle(input, config());
  const cere = result.subengines.find((item) => item.engineId === 'CERE');
  assert.equal(result.state, 'INVESTIGATE');
  assert.equal(cere.status, 'NOT_VERIFIED');
  assert.equal(cere.decision, 'INVESTIGATE');
  assert.match(cere.reason, /evidence reference/);
  assert.equal(result.updateProposal.status, 'BLOCKED');
});

test('not-applicable subengine with registered evidence and rationale remains explicit', () => {
  const input = study();
  input.subsystems.CERE.status = 'not_applicable';
  input.subsystems.CERE.evidenceReferences = ['evidence:study-001'];
  input.subsystems.CERE.reason = 'No resource-flow domain applies to this test.';
  const result = runStudyCycle(input, config());
  const cere = result.subengines.find((item) => item.engineId === 'CERE');
  assert.equal(result.state, 'REVIEW_UPDATE');
  assert.equal(cere.status, 'NOT_APPLICABLE');
  assert.equal(cere.decision, 'CONTINUE');
  assert.equal(result.updateProposal.status, 'PENDING_APPROVAL');
});


for (const engineId of ['MCU', 'ARRE']) {
  test(`not-applicable ${engineId} cannot bypass a high-impact gate`, () => {
    const input = study();
    input.subsystems[engineId] = {
      status: 'not_applicable',
      evidenceReferences: ['evidence:study-001'],
      reason: 'Claimed not applicable for this study.'
    };
    const result = runStudyCycle(input, config());
    const engine = result.subengines.find((item) => item.engineId === engineId);
    assert.equal(engine.status, 'NOT_VERIFIED');
    assert.equal(engine.decision, 'INVESTIGATE');
    assert.equal(engine.severity, 'CRITICAL');
    assert.equal(result.state, 'INVESTIGATE');
    assert.equal(result.updateProposal.status, 'BLOCKED');
  });
}
