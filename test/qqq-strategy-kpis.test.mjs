import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateStrategyKpis } from '../src/qqq-strategy-kpis.mjs';
test('calculates strategy delivery KPIs',()=>{const k=calculateStrategyKpis({milestonesCompleted:8,milestonesDue:10,outcomesAchieved:6,outcomesPlanned:8,risksMitigated:3,risksIdentified:4,decisionsWithEvidence:9,decisionsReviewed:10,budgetUsed:70,budgetApproved:100});assert.equal(k.milestoneCompletionPercent,80);assert.equal(k.outcomeAchievementPercent,75);assert.equal(k.riskMitigationCoveragePercent,75);assert.equal(k.evidenceReviewCoveragePercent,90);assert.equal(k.budgetUtilizationPercent,70);});
test('uses null for zero denominator and rejects impossible counts',()=>{const k=calculateStrategyKpis({milestonesCompleted:0,milestonesDue:0,outcomesAchieved:0,outcomesPlanned:0,risksMitigated:0,risksIdentified:0,decisionsWithEvidence:0,decisionsReviewed:0,budgetUsed:0,budgetApproved:0});assert.equal(k.milestoneCompletionPercent,null);assert.throws(()=>calculateStrategyKpis({milestonesCompleted:2,milestonesDue:1,outcomesAchieved:0,outcomesPlanned:0,risksMitigated:0,risksIdentified:0,decisionsWithEvidence:0,decisionsReviewed:0,budgetUsed:0,budgetApproved:0}));});

test('allows budget utilization above 100 percent and reports negative variance', () => {
  const k = calculateStrategyKpis({
    milestonesCompleted: 1, milestonesDue: 1,
    outcomesAchieved: 1, outcomesPlanned: 1,
    risksMitigated: 1, risksIdentified: 1,
    decisionsWithEvidence: 1, decisionsReviewed: 1,
    budgetUsed: 120, budgetApproved: 100
  });
  assert.equal(k.budgetUtilizationPercent, 120);
  assert.equal(k.budgetVariance, -20);
});
test('rejects negative or non-finite budget values', () => {
  const common = {
    milestonesCompleted: 0, milestonesDue: 0, outcomesAchieved: 0, outcomesPlanned: 0,
    risksMitigated: 0, risksIdentified: 0, decisionsWithEvidence: 0, decisionsReviewed: 0
  };
  assert.throws(() => calculateStrategyKpis({ ...common, budgetUsed: -1, budgetApproved: 100 }), /budget values/);
  assert.throws(() => calculateStrategyKpis({ ...common, budgetUsed: 10, budgetApproved: Infinity }), /budget values/);
});
