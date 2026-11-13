import test from 'node:test';
import assert from 'node:assert/strict';
import { validateDualEngineEnvelope } from '../src/qqq-dual-engine-contract.mjs';

const validEnvelope = () => ({
  contract_version: '1.0.0',
  task_id: 'qqq-task-001',
  trace_id: 'qqq-trace-001',
  project_id: 'QQQ',
  task_type: 'research',
  data_classification: 'synthetic',
  source_refs: ['evidence:source-001'],
  engines: ['gemini', 'jiminy'],
  execution_mode: 'analysis_only',
  authorization_ref: null,
  expected_output: 'evidence_report',
  requester_role: 'requester',
  created_at: '2026-11-13T09:00:00Z'
});

test('accepts a valid BOTH-engine analysis request', () => {
  assert.deepEqual(validateDualEngineEnvelope(validEnvelope()), { valid: true, errors: [] });
});

test('accepts a single-engine request', () => {
  const result = validateDualEngineEnvelope({ ...validEnvelope(), engines: ['gemini'] });
  assert.equal(result.valid, true);
});

test('rejects an unknown engine identity', () => {
  const result = validateDualEngineEnvelope({ ...validEnvelope(), engines: ['gemini', 'unknown'] });
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.includes('unsupported engine ID')));
});

test('rejects duplicate engine identities', () => {
  const result = validateDualEngineEnvelope({ ...validEnvelope(), engines: ['gemini', 'gemini'] });
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.includes('duplicates')));
});

test('rejects unapproved internal data without an authorization reference', () => {
  const result = validateDualEngineEnvelope({
    ...validEnvelope(),
    data_classification: 'approved_internal',
    authorization_ref: null
  });
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.includes('requires authorization_ref')));
});

test('rejects any execution mode that could perform side effects', () => {
  const result = validateDualEngineEnvelope({ ...validEnvelope(), execution_mode: 'execute' });
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.includes('unsupported execution_mode')));
});

test('rejects unsupported fields, including credential-like fields', () => {
  const result = validateDualEngineEnvelope({ ...validEnvelope(), api_key: 'must-not-be-here' });
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.includes('unsupported field')));
});

test('rejects malformed timestamps', () => {
  const result = validateDualEngineEnvelope({ ...validEnvelope(), created_at: 'not-a-date' });
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.includes('ISO 8601')));
});

test('rejects missing required fields', () => {
  const envelope = validEnvelope();
  delete envelope.task_id;
  const result = validateDualEngineEnvelope(envelope);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.includes('missing required field: task_id')));
});

test('rejects a non-object envelope', () => {
  assert.deepEqual(validateDualEngineEnvelope(null), {
    valid: false,
    errors: ['envelope must be an object']
  });
});

test('rejects impossible calendar dates', () => {
  const result = validateDualEngineEnvelope({ ...validEnvelope(), created_at: '2026-02-31T09:00:00Z' });
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.includes('real UTC ISO 8601')));
});

test('rejects duplicate source references', () => {
  const result = validateDualEngineEnvelope({ ...validEnvelope(), source_refs: ['evidence:one', 'evidence:one'] });
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.includes('source_refs must not contain duplicates')));
});

test('accepts internal data only with a referenced authorization record', () => {
  const result = validateDualEngineEnvelope({
    ...validEnvelope(),
    data_classification: 'approved_internal',
    authorization_ref: 'approval:reviewed-001'
  });
  assert.equal(result.valid, true);
});


test('rejects an engine object without throwing during error formatting', () => {
  const result = validateDualEngineEnvelope({
    ...validEnvelope(),
    engines: ['gemini', { toString: null }]
  });
  assert.equal(result.valid, false);
  assert.ok(result.errors.includes('unsupported engine ID'));
});

test('rejects an empty authorization reference for approved internal data', () => {
  const result = validateDualEngineEnvelope({
    ...validEnvelope(),
    data_classification: 'approved_internal',
    authorization_ref: ''
  });
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.includes('authorization_ref')));
});
