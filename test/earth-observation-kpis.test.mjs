import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateEarthObservationKpis } from '../src/earth-observation-kpis.mjs';

test('calculates completeness, provenance, processing success and latency percentiles', () => {
  const result = calculateEarthObservationKpis({
    expectedAssets: 10,
    ingestedAssets: 8,
    sourceBackedOutputs: 9,
    totalOutputs: 10,
    successfulJobs: 18,
    totalJobs: 20,
    acquisitionToIngestionMs: [50, 10, 30, 20, 40]
  });
  assert.equal(result.completenessPct, 80);
  assert.equal(result.provenancePct, 90);
  assert.equal(result.processingSuccessPct, 90);
  assert.equal(result.latencyP50Ms, 30);
  assert.equal(result.latencyP95Ms, 50);
});

test('returns null, not a misleading percentage, when evidence denominator is zero', () => {
  const result = calculateEarthObservationKpis();
  assert.equal(result.completenessPct, null);
  assert.equal(result.provenancePct, null);
  assert.equal(result.processingSuccessPct, null);
  assert.equal(result.latencyP50Ms, null);
  assert.equal(result.latencyP95Ms, null);
});

test('computes precision, recall and F1 from explicit reference counts', () => {
  const result = calculateEarthObservationKpis({
    truePositives: 8,
    falsePositives: 2,
    falseNegatives: 2
  });
  assert.equal(result.detection.precisionPct, 80);
  assert.equal(result.detection.recallPct, 80);
  assert.equal(result.detection.f1Pct, 80);
});

test('rejects negative, fractional and inconsistent counts', () => {
  assert.throws(() => calculateEarthObservationKpis({ expectedAssets: -1 }), /non-negative integer/);
  assert.throws(() => calculateEarthObservationKpis({ expectedAssets: 2, ingestedAssets: 3 }), /cannot exceed/);
  assert.throws(() => calculateEarthObservationKpis({ totalJobs: 1, successfulJobs: 1.5 }), /non-negative integer/);
});

test('rejects invalid latency samples and does not mutate caller arrays', () => {
  const samples = [3, 1, 2];
  calculateEarthObservationKpis({ acquisitionToIngestionMs: samples });
  assert.deepEqual(samples, [3, 1, 2]);
  assert.throws(() => calculateEarthObservationKpis({ acquisitionToIngestionMs: [-1] }), /finite non-negative/);
});

test('keeps detection metrics unknown when no positive predictions or references exist', () => {
  const result = calculateEarthObservationKpis({
    truePositives: 0,
    falsePositives: 0,
    falseNegatives: 0
  });
  assert.equal(result.detection.precisionPct, null);
  assert.equal(result.detection.recallPct, null);
  assert.equal(result.detection.f1Pct, null);
});
