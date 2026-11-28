import test from 'node:test';
import assert from 'node:assert/strict';
import { scoreEngineOptions, DEFAULT_SELECTION_WEIGHTS } from '../src/engines/selection-engine.mjs';

const option = (id, ratings, gates = {}) => ({ id, ratings, gates, evidenceClass: 'ESTIMATED' });
const strongRatings = {
  reliability: 4, security: 4, evidence: 4,
  integrationFit: 5, costEfficiency: 5, reversibility: 5
};

test('ranks a gated option and labels the result recommendation-only', () => {
  const result = scoreEngineOptions([
    option('stack-a', strongRatings, { reviewable: true, stagingOnly: true, rollbackDefined: true })
  ]);
  assert.equal(result.selectedOptionId, 'stack-a');
  assert.equal(result.selectionState, 'RECOMMENDATION_ONLY');
  assert.equal(result.rankedOptions[0].decision, 'CANDIDATE_FOR_HUMAN_REVIEW');
});

test('a high score cannot bypass a missing governance gate', () => {
  const result = scoreEngineOptions([
    option('ungated', strongRatings, { reviewable: true, stagingOnly: true })
  ]);
  assert.equal(result.selectedOptionId, null);
  assert.deepEqual(result.rankedOptions[0].failedGates, ['rollbackDefined']);
  assert.equal(result.rankedOptions[0].decision, 'HOLD');
});

test('unknown or invalid ratings fail closed', () => {
  assert.throws(() => scoreEngineOptions([
    option('unknown', { ...strongRatings, evidence: 0 }, {
      reviewable: true, stagingOnly: true, rollbackDefined: true
    })
  ]), /ratings must be 1..5/);
});

test('weights must sum to one', () => {
  assert.throws(() => scoreEngineOptions([], {
    weights: { ...DEFAULT_SELECTION_WEIGHTS, security: 0.2 }
  }), /weights must sum to 1/);
});

test('duplicate option ids are rejected', () => {
  const gates = { reviewable: true, stagingOnly: true, rollbackDefined: true };
  assert.throws(() => scoreEngineOptions([
    option('duplicate', strongRatings, gates),
    option('duplicate', strongRatings, gates)
  ]), /unique/);
});
