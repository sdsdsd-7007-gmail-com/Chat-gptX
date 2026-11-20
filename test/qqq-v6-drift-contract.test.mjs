import test from 'node:test';
import assert from 'node:assert/strict';
import { DRIFT_CHECK_IDS, evaluateDriftSet, validateDriftResult } from '../src/qqq-v6-drift-contract.mjs';

const resultFor = (check_id, overrides = {}) => ({
  schema_version: '1.0', check_id, check_version: '1.0.0', status: 'PASS', severity: 'HIGH',
  run_id: 'fixture-run-001', timestamp_utc: '2026-11-20T12:00:00Z',
  commit_sha: 'a'.repeat(40), owner: 'engine-owner', reviewer: 'reviewer-pending',
  notes: 'Deterministic fixture result', evidence_reference: 'fixture://evidence/001',
  observed_value: 0, threshold: 1, ...overrides
});
const completePassSet = () => DRIFT_CHECK_IDS.map((id) => resultFor(id));

test('registers exactly 48 unique drift checks across eight domains', () => {
  assert.equal(DRIFT_CHECK_IDS.length, 48);
  assert.equal(new Set(DRIFT_CHECK_IDS).size, 48);
  for (const prefix of ['D','M','S','A','O','G','L','T']) {
    assert.equal(DRIFT_CHECK_IDS.filter((id) => id.startsWith(prefix)).length, 6);
  }
});

test('accepts a well-formed PASS result', () => {
  assert.deepEqual(validateDriftResult(resultFor('D01')), { valid: true, errors: [] });
});

test('rejects PASS when evidence is missing', () => {
  const result = validateDriftResult(resultFor('D01', { evidence_reference: '' }));
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((error) => error.includes('evidence_reference')));
});

test('rejects impossible UTC calendar dates', () => {
  const result = validateDriftResult(resultFor('D01', { timestamp_utc: '2026-02-31T12:00:00Z' }));
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((error) => error.includes('timestamp_utc')));
});

test('holds when any registered check is missing', () => {
  const result = evaluateDriftSet(completePassSet().slice(0, 47));
  assert.equal(result.decision, 'HOLD');
  assert.deepEqual(result.missing, ['T06']);
});

test('holds on duplicate check IDs', () => {
  const results = completePassSet();
  results[1] = resultFor('D01');
  const decision = evaluateDriftSet(results);
  assert.equal(decision.decision, 'HOLD');
  assert.deepEqual(decision.duplicates, ['D01']);
});

test('holds on FAIL and NOT_RUN results', () => {
  const failed = completePassSet();
  failed[0] = resultFor('D01', { status: 'FAIL' });
  const notRun = completePassSet();
  notRun[1] = resultFor('D02', { status: 'NOT_RUN', evidence_reference: '', notes: 'Fixture deliberately not executed' });
  assert.equal(evaluateDriftSet(failed).decision, 'HOLD');
  assert.equal(evaluateDriftSet(notRun).decision, 'HOLD');
});

test('routes WARN results to review rather than release', () => {
  const results = completePassSet();
  results[0] = resultFor('D01', { status: 'WARN' });
  const decision = evaluateDriftSet(results);
  assert.equal(decision.decision, 'REVIEW_REQUIRED');
  assert.equal(decision.releaseAuthorized, false);
});

test('all PASS results become eligible only for independent review', () => {
  const decision = evaluateDriftSet(completePassSet());
  assert.equal(decision.decision, 'READY_FOR_INDEPENDENT_REVIEW');
  assert.equal(decision.releaseAuthorized, false);
});

test('rejects unknown check IDs and malformed result collections', () => {
  assert.equal(validateDriftResult(resultFor('X99')).valid, false);
  assert.equal(evaluateDriftSet(null).decision, 'HOLD');
});
