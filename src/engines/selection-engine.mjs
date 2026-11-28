/**
 * QQQ governed engine/platform selection.
 * This module ranks options; it never authorizes deployment or external actions.
 */
const DEFAULT_WEIGHTS = Object.freeze({
  reliability: 0.25,
  security: 0.25,
  evidence: 0.20,
  integrationFit: 0.15,
  costEfficiency: 0.10,
  reversibility: 0.05
});

const REQUIRED_DIMENSIONS = Object.freeze(Object.keys(DEFAULT_WEIGHTS));

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function validateWeights(weights) {
  if (!isRecord(weights)) throw new TypeError('weights must be an object');
  const keys = Object.keys(DEFAULT_WEIGHTS);
  if (keys.some((key) => !Number.isFinite(weights[key]) || weights[key] < 0)) {
    throw new TypeError('every scoring weight must be a finite non-negative number');
  }
  if (keys.some((key) => !Object.hasOwn(weights, key)) ||
      Object.keys(weights).some((key) => !keys.includes(key))) {
    throw new TypeError('weights must contain exactly the supported dimensions');
  }
  const total = keys.reduce((sum, key) => sum + weights[key], 0);
  if (Math.abs(total - 1) > 1e-9) throw new RangeError('scoring weights must sum to 1');
}

export function scoreEngineOptions(options, {
  weights = DEFAULT_WEIGHTS,
  minimumScore = 70,
  requiredGates = ['reviewable', 'stagingOnly', 'rollbackDefined']
} = {}) {
  validateWeights(weights);
  if (!Array.isArray(options) || options.length === 0) {
    throw new TypeError('options must be a non-empty array');
  }
  if (!Number.isFinite(minimumScore) || minimumScore < 0 || minimumScore > 100) {
    throw new RangeError('minimumScore must be between 0 and 100');
  }
  if (!Array.isArray(requiredGates) || requiredGates.some((gate) => typeof gate !== 'string')) {
    throw new TypeError('requiredGates must be an array of gate names');
  }

  const ids = new Set();
  const ranked = options.map((option) => {
    if (!isRecord(option) || typeof option.id !== 'string' || option.id.trim() === '') {
      throw new TypeError('each option requires a non-empty id');
    }
    if (ids.has(option.id)) throw new Error('option ids must be unique');
    ids.add(option.id);
    if (!isRecord(option.ratings)) throw new TypeError('each option requires ratings');
    const missing = REQUIRED_DIMENSIONS.filter((key) =>
      !Number.isFinite(option.ratings[key]) || option.ratings[key] < 1 || option.ratings[key] > 5
    );
    if (missing.length) throw new RangeError('ratings must be 1..5; invalid: ' + missing.join(', '));

    const weightedMean = REQUIRED_DIMENSIONS.reduce(
      (sum, key) => sum + option.ratings[key] * weights[key], 0
    );
    const score = Number((weightedMean / 5 * 100).toFixed(2));
    const gates = isRecord(option.gates) ? option.gates : {};
    const failedGates = requiredGates.filter((gate) => gates[gate] !== true);
    const eligible = score >= minimumScore && failedGates.length === 0;
    return {
      id: option.id,
      score,
      eligible,
      failedGates,
      ratings: { ...option.ratings },
      evidenceClass: option.evidenceClass || 'ESTIMATED',
      decision: eligible ? 'CANDIDATE_FOR_HUMAN_REVIEW' : 'HOLD'
    };
  });

  ranked.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  const selected = ranked.find((item) => item.eligible) || null;
  return {
    engine: 'QQQ_GOVERNED_SELECTION',
    formula: 'score = 100 * SUM(weight_i * rating_i) / 5',
    weights: { ...weights },
    minimumScore,
    selectedOptionId: selected?.id || null,
    selectionState: selected ? 'RECOMMENDATION_ONLY' : 'NO_ELIGIBLE_OPTION',
    rankedOptions: ranked
  };
}

export const DEFAULT_SELECTION_WEIGHTS = DEFAULT_WEIGHTS;
