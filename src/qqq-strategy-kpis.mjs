function ratio(n, d) {
  if (!Number.isFinite(n) || !Number.isFinite(d) || n < 0 || d < 0 || n > d) throw new RangeError('counts must be finite, non-negative and numerator cannot exceed denominator');
  return d === 0 ? null : Number((n / d * 100).toFixed(2));
}
export function calculateStrategyKpis({ milestonesCompleted, milestonesDue, outcomesAchieved, outcomesPlanned, risksMitigated, risksIdentified, decisionsWithEvidence, decisionsReviewed, budgetUsed, budgetApproved } = {}) {
  return {
    milestoneCompletionPercent: ratio(milestonesCompleted, milestonesDue),
    outcomeAchievementPercent: ratio(outcomesAchieved, outcomesPlanned),
    riskMitigationCoveragePercent: ratio(risksMitigated, risksIdentified),
    evidenceReviewCoveragePercent: ratio(decisionsWithEvidence, decisionsReviewed),
    budgetUtilizationPercent: ratio(budgetUsed, budgetApproved),
    budgetVariance: Number.isFinite(budgetUsed) && Number.isFinite(budgetApproved) ? Number((budgetApproved - budgetUsed).toFixed(2)) : null,
    interpretation: 'Null means zero or unavailable denominator; pair each KPI with period, owner, source, target and data-quality status.'
  };
}
