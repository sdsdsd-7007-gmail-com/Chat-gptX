const finite = Number.isFinite;
const clamp01 = (x) => Math.max(0, Math.min(1, x));

export function normalizeProbabilities(items) {
  if (!Array.isArray(items) || items.length === 0) throw new TypeError("candidates must be non-empty");
  const weights = items.map((item) => {
    if (!item.vesselId || !finite(item.prior) || item.prior < 0 ||
        !finite(item.jointLikelihood) || item.jointLikelihood < 0) {
      throw new TypeError("vesselId, prior and jointLikelihood are required and valid");
    }
    return item.prior * item.jointLikelihood;
  });
  const total = weights.reduce((a, b) => a + b, 0);
  if (total <= 0) return items.map((item) => ({ vesselId: item.vesselId, probability: null }));
  return items.map((item, i) => ({ vesselId: item.vesselId, probability: weights[i] / total }))
    .sort((a, b) => b.probability - a.probability);
}

export function assessWeatherReliability({ cloudFraction, visibilityKm, sensorQuality }) {
  for (const [key, value] of Object.entries({ cloudFraction, visibilityKm, sensorQuality })) {
    if (!finite(value)) throw new TypeError(key + " must be finite");
  }
  if (cloudFraction < 0 || cloudFraction > 1 || visibilityKm < 0 || sensorQuality < 0 || sensorQuality > 1) {
    throw new RangeError("weather and sensor values outside supported range");
  }
  return clamp01(sensorQuality * (1 - cloudFraction) * visibilityKm / (visibilityKm + 5));
}

export function matchObservation({ observationId, candidates, weather }) {
  if (!observationId) throw new TypeError("observationId is required");
  const ranked = normalizeProbabilities(candidates);
  const reliability = assessWeatherReliability(weather);
  const best = ranked[0];
  const second = ranked[1]?.probability ?? 0;
  const probability = best.probability;
  const decision = probability === null || reliability < 0.35 ? "BLOCKED"
    : probability >= 0.95 && probability - second >= 0.20 ? "HIGH_CONFIDENCE"
    : probability >= 0.80 ? "REVIEW" : "UNMATCHED";
  return {
    observationId, bestCandidate: best.vesselId, matchProbability: probability,
    alternativeProbability: second, weatherReliability: reliability, decision,
    reasonCodes: reliability < 0.35 ? ["LOW_OBSERVATION_RELIABILITY"] : []
  };
}
