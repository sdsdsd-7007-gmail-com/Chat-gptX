import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateLearningKpis } from '../src/qqq-learning-kpis.mjs';

test('calculates gain, retention, transfer and review adherence', () => {
  const result = calculateLearningKpis({
    baselineScore: 50, postScore: 80, delayedRecallScore: 64, transferScore: 70,
    reviewsCompleted: 8, reviewsDue: 10, confidenceBefore: 60, confidenceAfter: 82
  });
  assert.equal(result.learningGainPoints, 30);
  assert.equal(result.relativeLearningGainPercent, 60);
  assert.equal(result.retentionPercent, 80);
  assert.equal(result.reviewAdherencePercent, 80);
  assert.equal(result.confidenceCalibrationGapBefore, 10);
  assert.equal(result.confidenceCalibrationGapAfter, 2);
});
test('handles missing optional measurements and zero denominators', () => {
  const result = calculateLearningKpis({ baselineScore: 100, postScore: 100 });
  assert.equal(result.relativeLearningGainPercent, null);
  assert.equal(result.retentionPercent, null);
  assert.equal(result.reviewAdherencePercent, null);
});
test('rejects out-of-range scores and inconsistent review counts', () => {
  assert.throws(() => calculateLearningKpis({ baselineScore: 101, postScore: 80 }), /between 0 and 100/);
  assert.throws(() => calculateLearningKpis({ baselineScore: 20, postScore: 30, reviewsCompleted: 4, reviewsDue: 3 }), /cannot exceed due/);
});
