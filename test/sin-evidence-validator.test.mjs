import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateEvidenceRecord,
  canTransition,
  validateAcceptanceRegister
} from '../src/sin/evidence-validator.mjs';

const validRecord = (overrides = {}) => ({
  evidence_id: 'EV-SIN-0001',
  claim_id: 'SIN12-02',
  system: 'SIN',
  component: 'evidence-validator',
  evidence_type: 'TEST',
  artifact_ref: 'https://github.com/example/repo/commit/0123456789abcdef0123456789abcdef01234567',
  artifact_digest: 'sha256:' + 'a'.repeat(64),
  version: '1.2.0',
  observed_at: '2026-11-03T20:00:00Z',
  environment: 'CI',
  result: 'PASS',
  owner: 'engineer-a',
  reviewer: 'reviewer-b',
  decision: 'ACCEPTED',
  limitations: 'Offline test only; does not establish live integration.',
  ...overrides
});

test('accepts a complete evidence record with independent reviewer', () => {
  assert.deepEqual(validateEvidenceRecord(validRecord()), { valid: true, errors: [] });
});

test('rejects missing provenance and malformed digest', () => {
  const result = validateEvidenceRecord(validRecord({ artifact_ref: '', artifact_digest: 'sha256:xyz' }));
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes('artifact_ref')));
  assert.ok(result.errors.some((e) => e.includes('SHA-256')));
});

test('rejects unknown systems and non-UTC timestamps', () => {
  const result = validateEvidenceRecord(validRecord({ system: 'OTHER', observed_at: '2026-11-03T20:00:00+03:00' }));
  assert.equal(result.valid, false);
  assert.ok(result.errors.includes('unknown system'));
  assert.ok(result.errors.some((e) => e.includes('UTC timestamp')));
});

test('rejects a PASS without independent review and recorded decision', () => {
  const result = validateEvidenceRecord(validRecord({
    owner: 'same-person',
    reviewer: 'same-person',
    decision: 'PENDING'
  }));
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes('independent reviewer')));
  assert.ok(result.errors.some((e) => e.includes('recorded decision')));
});

test('does not allow lifecycle stage skipping or evidence-free promotion', () => {
  assert.equal(canTransition('DESIGNED_PROPOSED', 'UNIT_TESTED', [validRecord()]), false);
  assert.equal(canTransition('DESIGNED_PROPOSED', 'IMPLEMENTED_UNVERIFIED', []), false);
  assert.equal(canTransition('DESIGNED_PROPOSED', 'IMPLEMENTED_UNVERIFIED', [validRecord({ evidence_type: 'TEST' })]), false);
  assert.equal(canTransition('DESIGNED_PROPOSED', 'IMPLEMENTED_UNVERIFIED', [validRecord({ evidence_type: 'SOURCE' })]), true);
});

test('operational approval requires explicit independent approval evidence', () => {
  const prior = ['DESIGNED_PROPOSED', 'IMPLEMENTED_UNVERIFIED', 'UNIT_TESTED', 'CONTRACT_VERIFIED', 'INTEGRATION_TESTED_STAGING', 'SECURITY_REVIEWED'];
  assert.equal(canTransition(prior.at(-1), 'OPERATIONALLY_APPROVED', [validRecord()]), false);
  const approval = validRecord({ evidence_type: 'APPROVAL', claim_id: 'release-decision' });
  assert.equal(canTransition(prior.at(-1), 'OPERATIONALLY_APPROVED', [approval]), true);
});

test('suspended and revoked states cannot transition automatically', () => {
  assert.equal(canTransition('SUSPENDED', 'SECURITY_REVIEWED', [validRecord()]), false);
  assert.equal(canTransition('REVOKED', 'DESIGNED_PROPOSED', [validRecord()]), false);
});

test('acceptance register requires all 20 unique criteria and evidence for PASS', () => {
  const rows = Array.from({ length: 20 }, (_, i) => ({
    id: 'SIN12-' + String(i + 1).padStart(2, '0'),
    status: 'NOT_RUN',
    evidence_ids: []
  }));
  assert.equal(validateAcceptanceRegister(rows).valid, true);
  rows[0] = { ...rows[0], status: 'PASS', evidence_ids: ['missing-evidence'] };
  assert.equal(validateAcceptanceRegister(rows).valid, false);
});

test('acceptance register rejects duplicate and missing criteria', () => {
  const rows = Array.from({ length: 20 }, (_, i) => ({
    id: 'SIN12-' + String(i + 1).padStart(2, '0'),
    status: 'NOT_RUN',
    evidence_ids: []
  }));
  rows[1].id = rows[0].id;
  assert.equal(validateAcceptanceRegister(rows).valid, false);
});

test('staging integration requires staging-specific evidence from staging', () => {
  const record = validRecord({ evidence_type: 'STAGING', environment: 'CI' });
  assert.equal(canTransition('CONTRACT_VERIFIED', 'INTEGRATION_TESTED_STAGING', [record]), false);
  const stagingRecord = validRecord({ evidence_type: 'STAGING', environment: 'STAGING' });
  assert.equal(canTransition('CONTRACT_VERIFIED', 'INTEGRATION_TESTED_STAGING', [stagingRecord]), true);
});

test('release requires production-scoped approval evidence', () => {
  const approval = validRecord({ evidence_type: 'APPROVAL', environment: 'STAGING' });
  assert.equal(canTransition('OPERATIONALLY_APPROVED', 'RELEASED', [approval]), false);
  const productionApproval = validRecord({ evidence_type: 'APPROVAL', environment: 'PRODUCTION' });
  assert.equal(canTransition('OPERATIONALLY_APPROVED', 'RELEASED', [productionApproval]), true);
});
