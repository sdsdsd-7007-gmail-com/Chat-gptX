function finiteScore(value, name) {
  if (!Number.isFinite(value) || value < 0 || value > 100) {
    throw new RangeError(name + ' must be a finite score between 0 and 100');
  }
  return value;
}

/** Transparent learning indicators from comparable 0–100 assessments. */
export function calculateLearningKpis({
  baselineScore, postScore, delayedRecallScore, transferScore,
  reviewsCompleted = 0, reviewsDue = 0,
  confidenceBefore = null, confidenceAfter = null
} = {}) {
  const baseline = finiteScore(baselineScore, 'baselineScore');
  const post = finiteScore(postScore, 'postScore');
  const delayed = delayedRecallScore == null ? null : finiteScore(delayedRecallScore, 'delayedRecallScore');
  const transfer = transferScore == null ? null : finiteScore(transferScore, 'transferScore');
  if (!Number.isInteger(reviewsCompleted) || reviewsCompleted < 0 ||
      !Number.isInteger(reviewsDue) || reviewsDue < 0 || reviewsCompleted > reviewsDue) {
    throw new RangeError('review counts must be non-negative integers and completed cannot exceed due');
  }
  for (const [name, value] of [['confidenceBefore', confidenceBefore], ['confidenceAfter', confidenceAfter]]) {
    if (value !== null && (!Number.isFinite(value) || value < 0 || value > 100)) {
      throw new RangeError(name + ' must be null or a score between 0 and 100');
    }
  }
  const gain = post - baseline;
  return {
    baselineScore: baseline,
    postScore: post,
    learningGainPoints: gain,
    relativeLearningGainPercent: baseline === 100 ? null : Number((gain / (100 - baseline) * 100).toFixed(2)),
    delayedRecallScore: delayed,
    retentionPercent: delayed === null || post === 0 ? null : Number((delayed / post * 100).toFixed(2)),
    transferScore: transfer,
    reviewAdherencePercent: reviewsDue === 0 ? null : Number((reviewsCompleted / reviewsDue * 100).toFixed(2)),
    confidenceCalibrationGapBefore: confidenceBefore === null ? null : Number((confidenceBefore - baseline).toFixed(2)),
    confidenceCalibrationGapAfter: confidenceAfter === null ? null : Number((confidenceAfter - post).toFixed(2)),
    interpretation: 'Use comparable assessments and report sample size and uncertainty; these metrics do not establish causation.'
  };
}
