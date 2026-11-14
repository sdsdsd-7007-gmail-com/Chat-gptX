import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateControlRegistry, evaluateGovernanceGate, runGovernedStudyCycle, createAuditRecord, verifyAuditChain, appendAuditRecord } from '../src/qqq-governance-gate.mjs';

const control = (overrides = {}) => ({
  control_id: 'QGS-001', title: 'Evidence gate', domain: 'evidence', version: '1.0.0',
  owner: 'Platform Owner', reviewer: 'Independent Reviewer', risk_level: 'high',
  lifecycle_status: 'approved', requirements: ['Evidence is checked before execution.'],
  evidence_refs: ['evidence:1'], test_refs: ['test:1'], decision: 'accept',
  deployment_status: 'staging', ...overrides
});
const registry = (controls = [control()]) => ({ schema_version: '1.0.0', registry_id: 'QQQ-QGS-BASELINE', registry_version: '1.0.0', controls });

test('registry structural validation accepts designed controls but rejects duplicate IDs', () => {
  assert.equal(evaluateControlRegistry(registry([control({ lifecycle_status: 'designed', decision: 'pending', evidence_refs: [], test_refs: [] })])).valid, true);
  assert.equal(evaluateControlRegistry(registry([control(), control()])).valid, false);
});
test('blocks a required control that is only designed, pending, or missing evidence/tests', async () => {
  const result = await evaluateGovernanceGate({ registry: registry([control({ lifecycle_status: 'designed', decision: 'pending', evidence_refs: [], test_refs: [] })]), requiredControlIds: ['QGS-001'], verifyEvidence: async () => true, verifyTest: async () => true });
  assert.equal(result.allowed, false);
  assert.ok(result.issues.length >= 3);
});
test('requires evidence and test verifiers to return true', async () => {
  const result = await evaluateGovernanceGate({ registry: registry(), requiredControlIds: ['QGS-001'], verifyEvidence: async () => false, verifyTest: async () => true });
  assert.equal(result.allowed, false);
  assert.ok(result.issues.some((issue) => issue.includes('evidence reference is not verified')));
});
test('passes only when required control, evidence and test are verified', async () => {
  const result = await evaluateGovernanceGate({ registry: registry(), requiredControlIds: ['QGS-001'], verifyEvidence: async () => true, verifyTest: async () => true });
  assert.equal(result.allowed, true);
});
test('missing verifier fails closed', async () => {
  const result = await evaluateGovernanceGate({ registry: registry(), requiredControlIds: ['QGS-001'] });
  assert.equal(result.allowed, false);
});
test('governed autopilot blocks before study evaluation if the gate fails', async () => {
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
test('audit append verifies persisted record', async () => {
  const records = [];
  const store = { readAll: async () => structuredClone(records), appendIfHead: async (record, expectedHead) => { if ((records.at(-1)?.recordHash || null) !== expectedHead) return false; records.push(structuredClone(record)); return true; } };
  const first = createAuditRecord({ sequence: 1, eventType: 'CI', actor: 'github-actions', subjectId: 'PR-52', outcome: 'FAIL', occurredAt: '2026-11-13T17:00:00Z' });
  assert.equal((await appendAuditRecord(store, first)).valid, true);
});
test('audit append refuses a broken existing chain', async () => {
  const records = [{ sequence: 1, recordHash: 'not-a-real-hash' }];
  const store = { readAll: async () => records, appendIfHead: async () => { throw new Error('must not append'); } };
  const next = createAuditRecord({ sequence: 2, previousHash: 'not-a-real-hash', eventType: 'CI', actor: 'ci', subjectId: 'PR-52', outcome: 'PASS', occurredAt: '2026-11-13T17:01:00Z' });
  await assert.rejects(() => appendAuditRecord(store, next), /existing audit chain is invalid/);
});
test('invalid registry collections return a blocked result instead of throwing', async () => {
  const result = await evaluateGovernanceGate({ registry: { schema_version: '1.0.0', controls: {} }, requiredControlIds: ['QGS-001'] });
  assert.equal(result.allowed, false);
  assert.ok(result.issues.length > 0);
});
test('audit canonicalization rejects non-JSON values and lone surrogates', () => {
  const base = { sequence: 1, eventType: 'CI', actor: 'ci', subjectId: 'PR-52', outcome: 'PASS', occurredAt: '2026-11-13T17:00:00Z' };
  assert.throws(() => createAuditRecord({ ...base, evidenceRefs: [undefined] }), /JSON-compatible/);
  assert.throws(() => createAuditRecord({ ...base, evidenceRefs: [Number.NaN] }), /non-finite/);
  assert.throws(() => createAuditRecord({ ...base, subjectId: '\uD800' }), /lone surrogate/);
});
test('audit append validates the candidate before persistence', async () => {
  const records = [];
  const store = { readAll: async () => structuredClone(records), appendIfHead: async (record, expectedHead) => {
    if ((records.at(-1)?.recordHash || null) !== expectedHead) return false;
    records.push(structuredClone(record)); return true;
  } };
  const candidate = createAuditRecord({ sequence: 1, eventType: 'CI', actor: 'ci', subjectId: 'PR-52', outcome: 'PASS', occurredAt: '2026-11-13T17:00:00Z' });
  candidate.outcome = 'MUTATED';
  await assert.rejects(() => appendAuditRecord(store, candidate), /candidate audit record is invalid/);
  assert.equal(records.length, 0);
});
test('concurrent audit appends cannot corrupt the hash chain', async () => {
  const records = [];
  const store = {
    readAll: async () => structuredClone(records),
    appendIfHead: async (record, expectedHead) => {
      if ((records.at(-1)?.recordHash || null) !== expectedHead) return false;
      records.push(structuredClone(record));
      return true;
    },
  };
  const a = createAuditRecord({ sequence: 1, eventType: 'CI', actor: 'ci-a', subjectId: 'PR-52', outcome: 'PASS', occurredAt: '2026-11-13T17:00:00Z' });
  const b = createAuditRecord({ sequence: 1, eventType: 'CI', actor: 'ci-b', subjectId: 'PR-52', outcome: 'PASS', occurredAt: '2026-11-13T17:00:01Z' });
  const outcomes = await Promise.allSettled([appendAuditRecord(store, a), appendAuditRecord(store, b)]);
  assert.equal(outcomes.filter((x) => x.status === 'fulfilled').length, 1);
  assert.equal(records.length, 1);
  assert.equal(verifyAuditChain(records).valid, true);
});
test('sparse required evidence and test references fail closed', async () => {
  const sparseEvidence = control({ evidence_refs: new Array(1) });
  const sparseTests = control({ test_refs: new Array(1) });
  for (const item of [sparseEvidence, sparseTests]) {
    const result = await evaluateGovernanceGate({ registry: registry([item]), requiredControlIds: ['QGS-001'], verifyEvidence: async () => true, verifyTest: async () => true });
    assert.equal(result.allowed, false);
    assert.ok(result.issues.some((issue) => /invalid or missing/.test(issue)));
  }
});
test('audit append verification permits a valid successor after the candidate', async () => {
  const records = [];
  const store = {
    readAll: async () => structuredClone(records),
    appendIfHead: async (candidate, expectedHead) => {
      if ((records.at(-1)?.recordHash || null) !== expectedHead) return false;
      records.push(structuredClone(candidate));
      const successor = createAuditRecord({
        sequence: candidate.sequence + 1, previousHash: candidate.recordHash,
        eventType: 'FOLLOW_UP', actor: 'writer-b', subjectId: 'PR-52',
        outcome: 'PASS', occurredAt: '2026-11-13T17:00:02Z',
      });
      records.push(successor);
      return true;
    },
  };
  const candidate = createAuditRecord({ sequence: 1, eventType: 'CI', actor: 'writer-a', subjectId: 'PR-52', outcome: 'PASS', occurredAt: '2026-11-13T17:00:01Z' });
  const result = await appendAuditRecord(store, candidate);
  assert.equal(result.valid, true);
  assert.equal(result.recordCount, 2);
  assert.equal(records[0].recordHash, candidate.recordHash);
});
test('audit verification rejects sparse record arrays instead of skipping holes', () => {
  const first = createAuditRecord({ sequence: 1, eventType: 'CI', actor: 'ci', subjectId: 'PR-52', outcome: 'PASS', occurredAt: '2026-11-14T08:00:00Z' });
  const sparse = [first]; sparse.length = 2;
  const result = verifyAuditChain(sparse);
  assert.equal(result.valid, false);
  assert.ok(result.issues.some((issue) => issue.includes('sparse')));
});
test('audit verification rejects malformed or accessor-backed records without throwing', () => {
  const first = createAuditRecord({ sequence: 1, eventType: 'CI', actor: 'ci', subjectId: 'PR-52', outcome: 'PASS', occurredAt: '2026-11-14T08:00:00Z' });
  const missingField = { ...first }; delete missingField.actor;
  assert.equal(verifyAuditChain([missingField]).valid, false);
  const accessorRecord = { ...first }; delete accessorRecord.actor;
  Object.defineProperty(accessorRecord, 'actor', { enumerable: true, get() { throw new Error('getter must not execute'); } });
  const accessorResult = verifyAuditChain([accessorRecord]);
  assert.equal(accessorResult.valid, false);
  assert.ok(accessorResult.issues.some((issue) => issue.includes('JSON-compatible')));
});
test('audit verification rejects accessor-backed recordHash without throwing', () => {
  const first = createAuditRecord({ sequence: 1, eventType: 'CI', actor: 'ci', subjectId: 'PR-52', outcome: 'PASS', occurredAt: '2026-11-14T08:00:00Z' });
  const accessorRecord = { ...first };
  delete accessorRecord.recordHash;
  Object.defineProperty(accessorRecord, 'recordHash', {
    enumerable: true,
    get() { throw new Error('recordHash getter must not execute'); }
  });
  const result = verifyAuditChain([accessorRecord]);
  assert.equal(result.valid, false);
  assert.equal(result.headHash, null);
  assert.ok(result.issues.some((issue) => issue.includes('JSON-compatible')));
});

test('required reference arrays reject accessors and custom array prototypes', async () => {
  const accessorRefs = [];
  Object.defineProperty(accessorRefs, '0', { enumerable: true, get() { throw new Error('must not invoke getter'); } });
  accessorRefs.length = 1;
  class CustomRefs extends Array {}
  const customRefs = new CustomRefs('evidence:1');
  for (const evidence_refs of [accessorRefs, customRefs]) {
    const result = await evaluateGovernanceGate({
      registry: registry([control({ evidence_refs })]),
      requiredControlIds: ['QGS-001'],
      verifyEvidence: async () => true,
      verifyTest: async () => true
    });
    assert.equal(result.allowed, false);
    assert.ok(result.issues.some((issue) => issue.includes('invalid or missing evidence references')));
  }
});
