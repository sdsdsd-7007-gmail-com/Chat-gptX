const isNonNegativeInteger = (value) => Number.isInteger(value) && value >= 0;

function assertCount(name, value) {
  if (!isNonNegativeInteger(value)) {
    throw new TypeError(name + " must be a non-negative integer");
  }
}

function percentage(numerator, denominator) {
  if (denominator === 0) return null;
  return Number(((numerator / denominator) * 100).toFixed(2));
}

function percentile(values, percentileValue) {
  if (!Array.isArray(values)) throw new TypeError("latencies must be an array");
  if (!values.every((value) => typeof value === "number" && Number.isFinite(value) && value >= 0)) {
    throw new TypeError("latencies must contain finite non-negative numbers");
  }
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.max(1, Math.ceil((percentileValue / 100) * sorted.length));
  return sorted[rank - 1];
}

/**
 * Calculate transparent, denominator-aware Earth-observation pipeline KPIs.
 * A null percentage means the denominator is zero / no evidence exists; it is
 * never silently converted to 0% or 100%.
 */
export function calculateEarthObservationKpis(input = {}) {
  const {
    expectedAssets = 0,
    ingestedAssets = 0,
    sourceBackedOutputs = 0,
    totalOutputs = 0,
    successfulJobs = 0,
    totalJobs = 0,
    acquisitionToIngestionMs = [],
    truePositives,
    falsePositives,
    falseNegatives
  } = input;

  for (const [name, value] of Object.entries({
    expectedAssets, ingestedAssets, sourceBackedOutputs, totalOutputs, successfulJobs, totalJobs
  })) assertCount(name, value);

  if (ingestedAssets > expectedAssets) throw new RangeError("ingestedAssets cannot exceed expectedAssets");
  if (sourceBackedOutputs > totalOutputs) throw new RangeError("sourceBackedOutputs cannot exceed totalOutputs");
  if (successfulJobs > totalJobs) throw new RangeError("successfulJobs cannot exceed totalJobs");

  const result = {
    completenessPct: percentage(ingestedAssets, expectedAssets),
    provenancePct: percentage(sourceBackedOutputs, totalOutputs),
    processingSuccessPct: percentage(successfulJobs, totalJobs),
    latencyP50Ms: percentile(acquisitionToIngestionMs, 50),
    latencyP95Ms: percentile(acquisitionToIngestionMs, 95),
    sampleCounts: {
      expectedAssets,
      ingestedAssets,
      totalOutputs,
      sourceBackedOutputs,
      totalJobs,
      successfulJobs,
      latencySamples: acquisitionToIngestionMs.length
    }
  };

  const hasAnyConfusionCount = [truePositives, falsePositives, falseNegatives].some((value) => value !== undefined);
  if (hasAnyConfusionCount) {
    assertCount("truePositives", truePositives);
    assertCount("falsePositives", falsePositives);
    assertCount("falseNegatives", falseNegatives);
    const precisionDenominator = truePositives + falsePositives;
    const recallDenominator = truePositives + falseNegatives;
    const precision = precisionDenominator === 0 ? null : truePositives / precisionDenominator;
    const recall = recallDenominator === 0 ? null : truePositives / recallDenominator;
    result.detection = {
      precisionPct: precision === null ? null : Number((precision * 100).toFixed(2)),
      recallPct: recall === null ? null : Number((recall * 100).toFixed(2)),
      f1Pct: precision === null || recall === null || precision + recall === 0
        ? null
        : Number(((2 * precision * recall / (precision + recall)) * 100).toFixed(2)),
      sampleCounts: { truePositives, falsePositives, falseNegatives }
    };
  }

  return result;
}
