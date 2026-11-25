export function aggregateMaritimeDecision({ satellite, engineering, finance, drift }) {
  const blockers = [];
  if (!satellite || !["HIGH_CONFIDENCE", "REVIEW"].includes(satellite.decision)) blockers.push("VESSEL_IDENTITY_UNRESOLVED");
  if (!engineering || engineering.evidenceLevel !== "REFERENCE_CALIBRATED") blockers.push("ENGINEERING_EVIDENCE_INSUFFICIENT");
  if (!finance || finance.financingRecommendation !== "ELIGIBLE_FOR_HUMAN_REVIEW") blockers.push("FINANCIAL_OR_LEGAL_GATE");
  if (!drift || drift.qualityStatus === "CRITICAL") blockers.push("MODEL_QUALITY_GATE");
  return {
    status: blockers.length ? "REVIEW_REQUIRED" : "ELIGIBLE_FOR_HUMAN_REVIEW",
    blockers, automaticComplianceVerdict: false, automaticFinancingDecision: false,
    productionRelease: false,
    requiredActions: blockers.length ? ["HUMAN_REVIEW", "PRESERVE_EVIDENCE"] : ["INDEPENDENT_REVIEW", "PRESERVE_EVIDENCE"]
  };
}
