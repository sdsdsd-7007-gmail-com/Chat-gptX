import test from 'node:test';
import assert from 'node:assert/strict';
import { DRIFT_CHECK_IDS, evaluateDriftSet, validateDriftResult } from '../src/qqq-v6-drift-contract.mjs';

const EXPECTED_SHA = 'a'.repeat(40);
const FIXTURE_NOW = new Date('2026-11-21T00:00:00.000Z');
const FIXTURE_TIMESTAMP = FIXTURE_NOW.toISOString();
const resultFor = (check_id, overrides = {}) => ({
  schema_version: '1.0', check_id, check_version: '1.0.0', status: 'PASS', severity: 'HIGH',
  run_id: 'fixture-run-001', timestamp_utc: FIXTURE_TIMESTAMP,
  commit_sha: EXPECTED_SHA, owner: 'engine-owner', reviewer: 'reviewer-pending',
  notes: 'Deterministic fixture result', evidence_reference: 'fixture://evidence/001',
  observed_value: 0, threshold: 1, ...overrides
});
const completePassSet = (overrides = {}) => DRIFT_CHECK_IDS.map((id) => resultFor(id, overrides));
const evaluate = (results, options = {}) => evaluateDriftSet(results, {
  expectedCommitSha: EXPECTED_SHA, nowUtc: FIXTURE_NOW, ...options
});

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

test('rejects a result whose owner and reviewer are the same identity', () => {
  const result = validateDriftResult(resultFor('D01', { owner: 'Ops-Owner', reviewer: ' ops-owner ' }));
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((error) => error.includes('different people')));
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
  const result = evaluate(completePassSet().slice(0, 47));
  assert.equal(result.decision, 'HOLD');
  assert.deepEqual(result.missing, ['T06']);
});

test('holds on duplicate check IDs', () => {
  const results = completePassSet();
  results[1] = resultFor('D01');
  const decision = evaluate(results);
  assert.equal(decision.decision, 'HOLD');
  assert.deepEqual(decision.duplicates, ['D01']);
});

test('holds on FAIL and NOT_RUN results', () => {
  const failed = completePassSet();
  failed[0] = resultFor('D01', { status: 'FAIL' });
  const notRun = completePassSet();
  notRun[1] = resultFor('D02', { status: 'NOT_RUN', evidence_reference: '', notes: 'Fixture deliberately not executed' });
  assert.equal(evaluate(failed).decision, 'HOLD');
  assert.equal(evaluate(notRun).decision, 'HOLD');
});

test('holds a CRITICAL-severity result even if its status is PASS', () => {
  const results = completePassSet();
  results[0] = resultFor('D01', { status: 'PASS', severity: 'CRITICAL' });
  const decision = evaluate(results);
  assert.equal(decision.decision, 'HOLD');
  assert.ok(decision.blocking.some((item) => item.check_id === 'D01' && item.severity === 'CRITICAL'));
});

test('routes WARN results to review rather than release', () => {
  const results = completePassSet();
  results[0] = resultFor('D01', { status: 'WARN' });
  const decision = evaluate(results);
  assert.equal(decision.decision, 'REVIEW_REQUIRED');
  assert.equal(decision.releaseAuthorized, false);
});

test('all coherent PASS results become eligible only for independent review', () => {
  const decision = evaluate(completePassSet());
  assert.equal(decision.decision, 'READY_FOR_INDEPENDENT_REVIEW');
  assert.equal(decision.releaseAuthorized, false);
  assert.deepEqual(decision.evidence_summary.run_ids, ['fixture-run-001']);
  assert.deepEqual(decision.evidence_summary.commit_shas, [EXPECTED_SHA]);
});

test('holds when records mix run IDs', () => {
  const results = completePassSet();
  results[7] = resultFor('M02', { run_id: 'different-run' });
  assert.ok(evaluate(results).coherence_errors.includes('all 48 checks must share exactly one run_id'));
});

test('holds when records mix commit SHAs or do not match the expected candidate', () => {
  const mixed = completePassSet();
  mixed[0] = resultFor('D01', { commit_sha: 'b'.repeat(40) });
  assert.ok(evaluate(mixed).coherence_errors.includes('all 48 checks must share exactly one commit_sha'));
  assert.ok(evaluate(completePassSet(), { expectedCommitSha: 'b'.repeat(40) }).coherence_errors.includes('evidence commit_sha does not match expectedCommitSha'));
});

test('holds when the exact expected commit SHA is omitted', () => {
  const decision = evaluateDriftSet(completePassSet(), { nowUtc: FIXTURE_NOW });
  assert.equal(decision.decision, 'HOLD');
  assert.ok(decision.coherence_errors.some((error) => error.includes('expectedCommitSha')));
});

test('holds on stale, future-dated, or time-dispersed evidence', () => {
  const stale = completePassSet({ timestamp_utc: '2026-11-19T00:00:00Z' });
  assert.ok(evaluate(stale).coherence_errors.includes('evidence set is stale'));
  const future = completePassSet({ timestamp_utc: '2026-11-21T01:00:00Z' });
  assert.ok(evaluate(future).coherence_errors.includes('evidence set timestamp is too far in the future'));
  const dispersed = completePassSet();
  dispersed[0] = resultFor('D01', { timestamp_utc: '2026-11-20T23:00:00Z' });
  assert.ok(evaluate(dispersed).coherence_errors.includes('check timestamps exceed the permitted run window'));
});

test('rejects unknown check IDs and malformed result collections', () => {
  assert.equal(validateDriftResult(resultFor('X99')).valid, false);
  assert.equal(evaluateDriftSet(null).decision, 'HOLD');
});
