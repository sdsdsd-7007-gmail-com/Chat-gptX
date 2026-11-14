function ratio(n, d) {
  if (!Number.isFinite(n) || !Number.isFinite(d) || n < 0 || d < 0 || n > d) throw new RangeError('counts must be finite, non-negative and numerator cannot exceed denominator');
  return d === 0 ? null : Number((n / d * 100).toFixed(2));
}
function budgetUtilization(used, approved) {
  if (!Number.isFinite(used) || !Number.isFinite(approved) || used < 0 || approved < 0) {
    throw new RangeError('budget values must be finite and non-negative');
  }
  return approved === 0 ? null : Number((used / approved * 100).toFixed(2));
}
export function calculateStrategyKpis({ milestonesCompleted, milestonesDue, outcomesAchieved, outcomesPlanned, risksMitigated, risksIdentified, decisionsWithEvidence, decisionsReviewed, budgetUsed, budgetApproved } = {}) {
  return {
    milestoneCompletionPercent: ratio(milestonesCompleted, milestonesDue),
    outcomeAchievementPercent: ratio(outcomesAchieved, outcomesPlanned),
    riskMitigationCoveragePercent: ratio(risksMitigated, risksIdentified),
    evidenceReviewCoveragePercent: ratio(decisionsWithEvidence, decisionsReviewed),
    budgetUtilizationPercent: budgetUtilization(budgetUsed, budgetApproved),
    budgetVariance: Number.isFinite(budgetUsed) && Number.isFinite(budgetApproved) ? Number((budgetApproved - budgetUsed).toFixed(2)) : null,
    interpretation: 'Null means zero or unavailable denominator; pair each KPI with period, owner, source, target and data-quality status.'
  };
}
