import test from 'node:test';
import assert from 'node:assert/strict';
import { DRIFT_CHECK_IDS, evaluateDriftSet } from '../src/qqq-v6-drift-contract.mjs';
import { validateKpiRecord } from '../src/qqq-v6-kpi-contract.mjs';

const candidateSha = 'c'.repeat(40);
const now = new Date();
const timestamp = now.toISOString();

function driftRecord(check_id) {
  return {
    schema_version: '1.0', check_id, check_version: '1.0.0',
    status: 'PASS', severity: 'HIGH', run_id: 'integration-run-001',
    timestamp_utc: timestamp, commit_sha: candidateSha,
    owner: 'engine-owner', reviewer: 'independent-reviewer',
    notes: 'Integration fixture', evidence_reference: 'fixture://drift/' + check_id
  };
}

function kpiRecord(overrides = {}) {
  return {
    schema_version: '1.0', kpi_id: 'OPS_THROUGHPUT', kpi_version: '1.0.0',
    name: 'Operations throughput', definition: 'Completed / planned units',
    unit: 'ratio', direction: 'higher_is_better',
    numerator: 90, denominator: 100, actual: 0.9,
    period_start_utc: '2026-11-01T00:00:00Z',
    period_end_utc: '2026-11-08T00:00:00Z',
    baseline: 0.8, target: 0.95, sample_size: 100,
    source_reference: 'system://ops/weekly',
    owner_id: 'owner-01', reviewer_id: 'reviewer-02',
    commit_sha: candidateSha, evidence_reference: 'evidence://ops/weekly/001',
    status: 'VERIFIED', ...overrides
  };
}

test('integrates exact-head drift evidence with a KPI record on the same candidate SHA', () => {
  const drift = evaluateDriftSet(DRIFT_CHECK_IDS.map(driftRecord), {
    expectedCommitSha: candidateSha,
    nowUtc: now
  });
  const kpi = validateKpiRecord(kpiRecord(), { expectedCommitSha: candidateSha });
  assert.equal(drift.decision, 'READY_FOR_INDEPENDENT_REVIEW');
  assert.equal(drift.releaseAuthorized, false);
  assert.equal(kpi.valid, true);
});

test('fails closed when KPI evidence is attached to a different candidate SHA', () => {
  const drift = evaluateDriftSet(DRIFT_CHECK_IDS.map(driftRecord), {
    expectedCommitSha: candidateSha,
    nowUtc: now
  });
  const kpi = validateKpiRecord(kpiRecord({ commit_sha: 'd'.repeat(40) }), {
    expectedCommitSha: candidateSha
  });
  assert.equal(drift.decision, 'READY_FOR_INDEPENDENT_REVIEW');
  assert.equal(kpi.valid, false);
  assert.ok(kpi.errors.includes('commit_sha does not match expectedCommitSha'));
});
