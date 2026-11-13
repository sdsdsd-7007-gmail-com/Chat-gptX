import test from 'node:test';
import assert from 'node:assert/strict';
import { compareDualEngineOutputs } from '../src/qqq-dual-engine-compatibility.mjs';

const paired = (a = { answer: 42, sources: ['s1'] }, b = { sources: ['s1'], answer: 42 }) => ({
  taskId: 'task-01',
  traceId: 'trace-01',
  results: [
    { engineId: 'gemini', runId: 'g-1', modelId: 'gemini-pinned-1', promptVersion: 'p1', output: a },
    { engineId: 'jiminy', runId: 'j-1', modelId: 'jiminy-pinned-1', promptVersion: 'p1', output: b }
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
