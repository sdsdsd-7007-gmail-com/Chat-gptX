import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateDualCore } from './dual-core.mjs';

const base = () => ({
  builder: { engineId: 'builder-A', decision: 'PROPOSE', findings: [{ id: 'F-1', status: 'PASS', evidenceReferences: ['EV-1'] }] },
  verifier: { engineId: 'verifier-B', decision: 'PROPOSE', findings: [{ id: 'F-1', status: 'PASS', evidenceReferences: ['EV-1'] }] },
  registeredEvidence: ['EV-1']
});

test('matching independently evidenced findings proceed only to human review', () => {
  const result = evaluateDualCore(base());
  assert.equal(result.status, 'PASS');
  assert.equal(result.decision, 'HUMAN_REVIEW_REQUIRED');
  assert.equal(result.executionAuthorized, false);
});

test('missing verifier or same engine identity fails closed', () => {
  assert.equal(evaluateDualCore({ builder: base().builder }).decision, 'HOLD');
  const input = base();
  input.verifier.engineId = input.builder.engineId;
  assert.equal(evaluateDualCore(input).decision, 'HOLD');
});

test('unregistered evidence cannot produce PASS', () => {
  const input = base();
  input.registeredEvidence = [];
  const result = evaluateDualCore(input);
  assert.equal(result.status, 'UNKNOWN');
  assert.equal(result.decision, 'HOLD');
});

test('verifier disagreement cannot produce PASS', () => {
  const input = base();
  input.verifier.findings[0].status = 'FAIL';
  const result = evaluateDualCore(input);
  assert.equal(result.status, 'UNKNOWN');
  assert.equal(result.decision, 'HOLD');
});

test('a verified FAIL remains a HOLD', () => {
  const input = base();
  input.builder.findings[0].status = 'FAIL';
  input.verifier.findings[0].status = 'FAIL';
  const result = evaluateDualCore(input);
  assert.equal(result.status, 'FAIL');
  assert.equal(result.decision, 'HOLD');
});

test('no engine output can self-authorize execution', () => {
  const input = base();
  input.builder.executionAuthorized = true;
  input.verifier.executionAuthorized = true;
  const result = evaluateDualCore(input);
  assert.equal(result.executionAuthorized, false);
});
