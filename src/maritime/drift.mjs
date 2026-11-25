const finite = Number.isFinite;

export function calculatePsi(reference, current, epsilon = 1e-6) {
  if (!Array.isArray(reference) || !Array.isArray(current) || reference.length === 0 || reference.length !== current.length) {
    throw new TypeError("reference/current must be equal non-empty bucket arrays");
  }
  const valid = (arr) => arr.every((x) => finite(x) && x >= 0) &&
    Math.abs(arr.reduce((a, b) => a + b, 0) - 1) <= 1e-6;
  if (!valid(reference) || !valid(current)) throw new RangeError("bucket proportions must be non-negative and sum to 1");
  return reference.reduce((sum, expected, i) => {
    const actual = current[i];
    const e = Math.max(expected, epsilon);
    const a = Math.max(actual, epsilon);
    return sum + (a - e) * Math.log(a / e);
  }, 0);
}

export function assessDrift({ referenceDistribution, currentDistribution, baselineMetric, currentMetric }) {
  const psi = calculatePsi(referenceDistribution, currentDistribution);
  if (![baselineMetric, currentMetric].every(finite)) throw new TypeError("performance metrics must be finite");
  const performanceChange = currentMetric - baselineMetric;
  const status = psi >= 0.25 || performanceChange <= -0.10 ? "CRITICAL"
    : psi >= 0.10 || performanceChange <= -0.05 ? "WARNING" : "STABLE";
  return {
    dataDriftScore: psi, performanceChange, qualityStatus: status,
    recommendation: status === "CRITICAL" ? "SUSPEND_AFFECTED_MODEL_OUTPUTS_AND_REVIEW"
      : status === "WARNING" ? "INVESTIGATE_AND_INCREASE_MONITORING" : "CONTINUE_MONITORING",
    retrainingProposal: status !== "STABLE", approvalRequired: true
  };
}
