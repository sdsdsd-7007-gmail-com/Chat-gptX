import test from 'node:test';
import assert from 'node:assert/strict';
import { compareDualEngineOutputs } from '../src/qqq-dual-engine-compatibility.mjs';

const shared = {
  taskId: 'task-01',
  traceId: 'trace-01',
  promptVersion: 'prompt-v1',
  contractVersion: '1.0.0',
  policyVersion: 'policy-v1',
  sourceSnapshotSha256: 'a'.repeat(64),
  toolProfileSha256: 'b'.repeat(64),
  dataClassification: 'synthetic'
};

const paired = (a = { answer: 42, sources: ['s1'] }, b = { sources: ['s1'], answer: 42 }) => ({
  taskId: shared.taskId,
  traceId: shared.traceId,
  results: [
    { ...shared, engineId: 'gemini', runId: 'g-1', modelId: 'gemini-pinned-1', adapterVersion: 'gemini-adapter-1', output: a },
    { ...shared, engineId: 'jiminy', runId: 'j-1', modelId: 'jiminy-pinned-1', adapterVersion: 'jiminy-adapter-1', output: b }
  ]
});

test('reports exact match after canonical object-key ordering', () => {
  const result = compareDualEngineOutputs(paired());
  assert.equal(result.status, 'EXACT_MATCH');
  assert.equal(result.comparable, true);
});

test('reports divergence without selecting a winner', () => {
  const result = compareDualEngineOutputs(paired({ answer: 42 }, { answer: 43 }));
  assert.equal(result.status, 'DIVERGENCE');
  assert.equal(result.exactMatch, false);
  assert.match(result.interpretation, /No engine is selected as winner/);
});

test('reports incomplete when a required engine is missing', () => {
  const input = paired();
  input.results.pop();
  const result = compareDualEngineOutputs(input);
  assert.equal(result.status, 'INCOMPLETE');
  assert.equal(result.comparable, false);
  assert.ok(result.missing.includes('jiminy'));
});

test('rejects duplicate engine runs', () => {
  const input = paired();
  input.results.push({ ...input.results[0], runId: 'g-2' });
  assert.equal(compareDualEngineOutputs(input).status, 'INCOMPLETE');
});

test('rejects unpinned or missing model metadata', () => {
  const input = paired();
  delete input.results[1].modelId;
  assert.equal(compareDualEngineOutputs(input).status, 'INCOMPLETE');
});

test('rejects non-JSON output values', () => {
  const input = paired();
  input.results[0].output = { bad: undefined };
  assert.equal(compareDualEngineOutputs(input).status, 'INCOMPLETE');
});

test('does not treat equal outputs as proof of correctness', () => {
  const result = compareDualEngineOutputs(paired({ answer: 'wrong' }, { answer: 'wrong' }));
  assert.equal(result.status, 'EXACT_MATCH');
  assert.match(result.interpretation, /correctness verification is still required/);
});

test('returns NOT_COMPARABLE when prompt versions differ', () => {
  const input = paired();
  input.results[1].promptVersion = 'prompt-v2';
  const result = compareDualEngineOutputs(input);
  assert.equal(result.status, 'NOT_COMPARABLE');
  assert.ok(result.mismatchedContextFields.includes('promptVersion'));
});

test('returns NOT_COMPARABLE when source snapshots differ', () => {
  const input = paired();
  input.results[1].sourceSnapshotSha256 = 'c'.repeat(64);
  assert.equal(compareDualEngineOutputs(input).status, 'NOT_COMPARABLE');
});

test('rejects task identity mismatch', () => {
  const input = paired();
  input.results[1].taskId = 'another-task';
  assert.equal(compareDualEngineOutputs(input).status, 'INCOMPLETE');
});

test('rejects malformed source fingerprint', () => {
  const input = paired();
  input.results[0].sourceSnapshotSha256 = 'not-a-sha';
  assert.equal(compareDualEngineOutputs(input).status, 'INCOMPLETE');
});

test('rejects circular output safely', () => {
  const input = paired();
  const circular = {};
  circular.self = circular;
  input.results[0].output = circular;
  assert.equal(compareDualEngineOutputs(input).status, 'INCOMPLETE');
});
