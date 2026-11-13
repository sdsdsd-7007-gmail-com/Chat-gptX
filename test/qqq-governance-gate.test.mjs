import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateControlRegistry, evaluateGovernanceGate, runGovernedStudyCycle,
  createAuditRecord, verifyAuditChain, appendAuditRecord
} from '../src/qqq-governance-gate.mjs';

const control = (overrides = {}) => ({
  control_id: 'QGS-001', title: 'Evidence gate', domain: 'evidence', version: '1.0.0',
  owner: 'Platform Owner', reviewer: 'Independent Reviewer', risk_level: 'high',
  lifecycle_status: 'approved', requirements: ['Evidence is checked before execution.'],
  evidence_refs: ['evidence:1'], test_refs: ['test:1'], decision: 'accept',
  deployment_status: 'staging', ...overrides
});
const registry = (controls = [control()]) => ({ schema_version: '1.0.0', registry_id: 'QQQ-QGS-BASELINE', registry_version: '1.0.0', controls });

test('blocks a registry control that is only designed, pending, or missing evidence/tests', () => {
  const result = evaluateControlRegistry(registry([control({ lifecycle_status: 'designed', decision: 'pending', evidence_refs: [], test_refs: [] })]));
  assert.equal(result.allowed, false);
  assert.ok(result.issues.length >= 3);
});
test('blocks duplicate control IDs', () => {
  const result = evaluateControlRegistry(registry([control(), control()]));
  assert.equal(result.allowed, false);
  assert.ok(result.issues.some((issue) => issue.includes('duplicate control id')));
});
test('requires evidence and test verifiers to return true', async () => {
  const result = await evaluateGovernanceGate({ registry: registry(), requiredControlIds: ['QGS-001'], verifyEvidence: async () => false, verifyTest: async () => true });
  assert.equal(result.allowed, false);
  assert.ok(result.issues.some((issue) => issue.includes('evidence reference is not verified')));
});
test('passes gate only when required control, evidence and test are verified', async () => {
  const result = await evaluateGovernanceGate({ registry: registry(), requiredControlIds: ['QGS-001'], verifyEvidence: async () => true, verifyTest: async () => true });
  assert.equal(result.allowed, true);
});
test('missing verifier fails closed', async () => {
  const result = await evaluateGovernanceGate({ registry: registry(), requiredControlIds: ['QGS-001'] });
  assert.equal(result.allowed, false);
});
test('governed autopilot does not run study cycle while governance gate is blocked', async () => {
  const result = await runGovernedStudyCycle({ study: {}, config: {}, registry: registry([control({ lifecycle_status: 'designed' })]), requiredControlIds: ['QGS-001'] });
  assert.equal(result.state, 'BLOCKED_BY_GOVERNANCE');
  assert.equal(result.updateProposal, null);
});
test('audit hash chain verifies and detects tampering', () => {
  const first = createAuditRecord({ sequence: 1, eventType: 'GATE_CHECK', actor: 'ci', subjectId: 'QGS-001', outcome: 'BLOCKED', occurredAt: '2026-11-13T17:00:00Z' });
  const second = createAuditRecord({ sequence: 2, previousHash: first.recordHash, eventType: 'GATE_CHECK', actor: 'ci', subjectId: 'QGS-002', outcome: 'PASS', occurredAt: '2026-11-13T17:01:00Z' });
  assert.equal(verifyAuditChain([first, second]).valid, true);
  assert.equal(verifyAuditChain([first, { ...second, outcome: 'FORGED' }]).valid, false);
});
test('audit append checks the existing chain and verifies the persisted result', async () => {
  const records = [];
  const store = { readAll: async () => structuredClone(records), append: async (record) => records.push(structuredClone(record)) };
  const first = createAuditRecord({ sequence: 1, eventType: 'CI', actor: 'github-actions', subjectId: 'PR-52', outcome: 'FAIL', occurredAt: '2026-11-13T17:00:00Z' });
  const result = await appendAuditRecord(store, first);
  assert.equal(result.valid, true);
  assert.equal(result.recordCount, 1);
});
test('audit append refuses a broken existing chain', async () => {
  const records = [{ sequence: 1, recordHash: 'not-a-real-hash' }];
  const store = { readAll: async () => records, append: async () => { throw new Error('must not append'); } };
  const next = createAuditRecord({ sequence: 2, previousHash: 'not-a-real-hash', eventType: 'CI', actor: 'ci', subjectId: 'PR-52', outcome: 'PASS', occurredAt: '2026-11-13T17:01:00Z' });
  await assert.rejects(() => appendAuditRecord(store, next), /existing audit chain is invalid/);
});
