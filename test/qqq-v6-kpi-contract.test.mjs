import test from 'node:test';
import assert from 'node:assert/strict';
import { validateKpiRecord } from '../src/qqq-v6-kpi-contract.mjs';

const EXPECTED_SHA = 'a'.repeat(40);
const validRecord = (overrides = {}) => ({
  schema_version: '1.0',
  kpi_id: 'OPS_THROUGHPUT',
  kpi_version: '1.0.0',
  name: 'Operations throughput',
  definition: 'Completed units divided by planned units',
  unit: 'ratio',
  direction: 'higher_is_better',
  numerator: 80,
  denominator: 100,
  actual: 0.8,
  period_start_utc: '2026-11-01T00:00:00Z',
  period_end_utc: '2026-11-08T00:00:00Z',
  baseline: 0.7,
  target: 0.85,
  sample_size: 100,
  source_reference: 'system://operations/weekly',
  owner_id: 'owner-01',
  reviewer_id: 'reviewer-02',
  commit_sha: EXPECTED_SHA,
  evidence_reference: 'evidence://weekly/001',
  status: 'VERIFIED',
  ...overrides
});

test('accepts a semantically consistent verified KPI record bound to expected SHA', () => {
  assert.deepEqual(validateKpiRecord(validRecord(), { expectedCommitSha: EXPECTED_SHA }), { valid: true, errors: [] });
});

test('rejects measured KPI records without an expected candidate SHA', () => {
  const result = validateKpiRecord(validRecord());
  assert.ok(result.errors.includes('expectedCommitSha is required for measured KPI records'));
});

test('rejects a measured KPI whose actual does not match numerator / denominator', () => {
  const result = validateKpiRecord(validRecord({ actual: 0.9 }), { expectedCommitSha: EXPECTED_SHA });
  assert.ok(result.errors.some((error) => error.includes('actual must equal')));
});

test('rejects zero or negative denominators for measured records', () => {
  for (const denominator of [0, -1]) {
    const result = validateKpiRecord(validRecord({ denominator }), { expectedCommitSha: EXPECTED_SHA });
    assert.ok(result.errors.some((error) => error.includes('denominator')));
  }
});

test('rejects reversed or invalid measurement periods', () => {
  const reversed = validateKpiRecord(validRecord({
    period_start_utc: '2026-11-08T00:00:00Z',
    period_end_utc: '2026-11-01T00:00:00Z'
  }), { expectedCommitSha: EXPECTED_SHA });
  assert.ok(reversed.errors.some((error) => error.includes('period_end_utc')));
  const invalid = validateKpiRecord(validRecord({ period_start_utc: '2026-02-31T00:00:00Z' }), { expectedCommitSha: EXPECTED_SHA });
  assert.ok(invalid.errors.some((error) => error.includes('period_start_utc')));
});

test('rejects identical owner and reviewer identities case-insensitively', () => {
  const result = validateKpiRecord(validRecord({ owner_id: 'Reviewer-A', reviewer_id: ' reviewer-a ' }), { expectedCommitSha: EXPECTED_SHA });
  assert.ok(result.errors.some((error) => error.includes('different people')));
});

test('rejects empty source and evidence references', () => {
  const result = validateKpiRecord(validRecord({ source_reference: ' ', evidence_reference: '' }), { expectedCommitSha: EXPECTED_SHA });
  assert.ok(result.errors.some((error) => error.includes('source_reference')));
  assert.ok(result.errors.some((error) => error.includes('evidence_reference')));
});

test('rejects non-finite values and invalid sample sizes', () => {
  const result = validateKpiRecord(validRecord({ numerator: Infinity, sample_size: -1 }), { expectedCommitSha: EXPECTED_SHA });
  assert.ok(result.errors.some((error) => error.includes('numerator')));
  assert.ok(result.errors.some((error) => error.includes('sample_size')));
});

test('rejects invalid ratio tolerance rather than disabling arithmetic checks', () => {
  for (const ratioTolerance of [-1, Number.NaN, Infinity]) {
    const result = validateKpiRecord(validRecord(), { expectedCommitSha: EXPECTED_SHA, ratioTolerance });
    assert.ok(result.errors.includes('ratioTolerance must be a non-negative finite number'));
  }
});

test('allows a draft KPI to remain unmeasured', () => {
  const result = validateKpiRecord(validRecord({
    status: 'DRAFT', numerator: null, denominator: null, actual: null, sample_size: 0
  }));
  assert.deepEqual(result, { valid: true, errors: [] });
});

test('rejects invalid or mismatched candidate commit SHA', () => {
  const malformed = validateKpiRecord(validRecord({ commit_sha: 'not-a-sha' }), { expectedCommitSha: EXPECTED_SHA });
  assert.ok(malformed.errors.some((error) => error.includes('commit_sha')));
  const mismatch = validateKpiRecord(validRecord(), { expectedCommitSha: 'b'.repeat(40) });
  assert.ok(mismatch.errors.includes('commit_sha does not match expectedCommitSha'));
});
