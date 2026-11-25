const finite = Number.isFinite;

export function assessFinancialRisk({ scenarios, evidenceQuality, legalScopeConfirmed, exposureCurrency }) {
  if (!Array.isArray(scenarios) || scenarios.length === 0) throw new TypeError("scenarios required");
  if (!finite(evidenceQuality) || evidenceQuality < 0 || evidenceQuality > 1) throw new RangeError("evidenceQuality must be in [0,1]");
  if (!exposureCurrency) throw new TypeError("exposureCurrency required");
  const totalProbability = scenarios.reduce((sum, s) => sum + s.probability, 0);
  if (scenarios.some((s) => !finite(s.probability) || s.probability < 0 ||
      !finite(s.loss) || s.loss < 0) || Math.abs(totalProbability - 1) > 1e-6) {
    throw new RangeError("scenario probabilities must sum to 1 and losses must be non-negative");
  }
  const expectedLoss = scenarios.reduce((sum, s) => sum + s.probability * s.loss, 0);
  const status = !legalScopeConfirmed ? "LEGAL_REVIEW_REQUIRED"
    : evidenceQuality < 0.70 ? "INSUFFICIENT_EVIDENCE"
    : evidenceQuality < 0.90 ? "INDEPENDENT_REVIEW" : "DECISION_SUPPORT_ONLY";
  return {
    expectedLoss, currency: exposureCurrency, complianceRisk: status,
    financingRecommendation: status === "DECISION_SUPPORT_ONLY" ? "ELIGIBLE_FOR_HUMAN_REVIEW" : "NO_DECISION",
    humanReviewRequired: true,
    reasonCodes: [
      ...(!legalScopeConfirmed ? ["LEGAL_SCOPE_UNCONFIRMED"] : []),
      ...(evidenceQuality < 0.70 ? ["EVIDENCE_QUALITY_BELOW_MINIMUM"] : [])
    ]
  };
}
