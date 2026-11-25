const finite = Number.isFinite;

export function inferEngineeringSignal({ modeLikelihoods, referenceMeasurement, calibration }) {
  if (!modeLikelihoods || typeof modeLikelihoods !== "object") throw new TypeError("modeLikelihoods required");
  const entries = Object.entries(modeLikelihoods);
  if (!entries.length || entries.some(([, p]) => !finite(p) || p < 0 || p > 1)) {
    throw new TypeError("mode likelihoods must be probabilities");
  }
  const total = entries.reduce((sum, [, p]) => sum + p, 0);
  if (Math.abs(total - 1) > 1e-6) throw new RangeError("mode probabilities must sum to 1");
  const estimatedMode = [...entries].sort((a, b) => b[1] - a[1])[0][0];

  if (!referenceMeasurement || !calibration || calibration.status !== "VALIDATED") {
    return {
      estimatedMode, modeProbabilities: { ...modeLikelihoods }, emissionEstimate: null,
      uncertainty: null, evidenceLevel: "NOT_ESTABLISHED", decision: "REQUEST_REFERENCE_DATA"
    };
  }
  const { value, standardUncertainty, unit } = referenceMeasurement;
  const { scale, offset, calibrationId } = calibration;
  if (![value, standardUncertainty, scale, offset].every(finite) ||
      standardUncertainty < 0 || !unit || !calibrationId) {
    throw new TypeError("invalid reference measurement or calibration");
  }
  return {
    estimatedMode, modeProbabilities: { ...modeLikelihoods },
    emissionEstimate: value * scale + offset,
    uncertainty: Math.abs(scale) * standardUncertainty,
    unit, calibrationId, evidenceLevel: "REFERENCE_CALIBRATED", decision: "ENGINEERING_ESTIMATE"
  };
}
