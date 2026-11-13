import test from 'node:test';
import assert from 'node:assert/strict';
import { assessLearningCycle, calculateBrierScore, validateLearningCycle } from '../src/learnability-assessor.mjs';

const demoCycle = () => ({
  schemaVersion: 'qqq.learnability-cycle.v1',
  cycleId: 'demo-pr-status-001',
  mode: 'SYNTHETIC_FIXTURE',
  subjectRef: 'synthetic:qqq-demo-001',
  startedAtUtc: '2026-11-13T08:00:00Z',
  firstDemonstratedAtUtc: '2026-11-13T10:00:00Z',
  versions: {
    competencyMap: '1.0.0', sourcePack: '1.0.0', curriculum: '1.0.0',
    rubric: '1.0.0', assessment: '1.0.0', engine: '1.0.0'
  },
  baseline: { score: 6, maxScore: 10 },
  immediate: { score: 8, maxScore: 10 },
  delayed: { score: 7, maxScore: 10, intervalDays: 7 },
  competencies: [
    { competencyId: 'PR-STATE', score: 9, maxScore: 10, masteryThresholdPct: 80 },
    { competencyId: 'CI-EVIDENCE', score: 6, maxScore: 10, masteryThresholdPct: 70 }
  ],
  transferTasks: [
    { taskId: 'novel-case-a', novel: true, score: 4, maxScore: 5, masteryThresholdPct: 80 },
    { taskId: 'novel-case-b', novel: true, score: 2, maxScore: 5, masteryThresholdPct: 60 }
  ],
  feedback: { actionableItemsSelected: 4, itemsCorrected: 3 },
  confidencePredictions: [
    { confidence: 0.8, correct: true },
    { confidence: 0.9, correct: false }
  ],
  errors: { recurrentErrors: 2, eligibleOpportunities: 8 },
  evidence: {
    registeredReferences: ['fixture:baseline', 'fixture:assessment'],
    assessedClaims: [
      { claimId: 'claim-1', evidenceReferences: ['fixture:baseline'] },
      { claimId: 'claim-2', evidenceReferences: ['fixture:assessment'] },
      { claimId: 'claim-3', evidenceReferences: [] }
    ]
  }
});

test('computes baseline, gain, mastery, delayed change, transfer and feedback KPIs', () => {
  const result = assessLearningCycle(demoCycle());
  assert.equal(result.status, 'DEMO_ONLY');
  assert.equal(result.approvalStatus, 'NOT_GRANTED');
  assert.equal(result.promotionEligible, false);
  assert.equal(result.kpis.baselineSkillScorePct, 60);
  assert.equal(result.kpis.immediateAssessmentScorePct, 80);
  assert.equal(result.kpis.learningGainPercentagePoints, 20);
  assert.equal(result.kpis.masteryRatePct, 50);
  assert.equal(result.kpis.delayedRetentionChangePercentagePoints, -10);
  assert.equal(result.kpis.transferSuccessPct, 50);
  assert.equal(result.kpis.feedbackUptakePct, 75);
  assert.equal(result.kpis.confidenceCalibrationBrierScore, 0.425);
  assert.equal(result.kpis.recurrentErrorRatePct, 25);
  assert.equal(result.kpis.evidenceCoveragePct, 200 / 3);
  assert.equal(result.kpis.timeToDemonstratedCompetenceHours, 2);
});

test('reports a synthetic cycle as demo only, never as a completed pilot', () => {
  const result = assessLearningCycle(demoCycle());
  assert.equal(result.completeness.independentlyReviewed, false);
  assert.ok(result.limitations.some((item) => item.includes('not a real learner result')));
});

test('accepts a pseudonymous real-pilot record only as ready for independent review', () => {
  const cycle = demoCycle();
  cycle.mode = 'REAL_PILOT';
  cycle.subjectRef = 'anon:pilot-001';
  const result = assessLearningCycle(cycle);
  assert.equal(result.status, 'READY_FOR_INDEPENDENT_REVIEW');
  assert.equal(result.approvalStatus, 'NOT_GRANTED');
  assert.equal(result.promotionEligible, false);
});

test('blocks unsupported root properties rather than silently ignoring them', () => {
  const result = validateLearningCycle({ ...demoCycle(), privateNotes: 'should not be collected' });
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((item) => item.includes('unsupported field')));
});

test('blocks direct identifiers in the subject reference', () => {
  const cycle = demoCycle();
  cycle.subjectRef = 'person@example.org';
  assert.equal(validateLearningCycle(cycle).valid, false);
});

test('blocks missing semantic versions', () => {
  const cycle = demoCycle();
  delete cycle.versions.rubric;
  const result = validateLearningCycle(cycle);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((item) => item.includes('versions.rubric')));
});

test('blocks evidence references that are not in the registered source list', () => {
  const cycle = demoCycle();
  cycle.evidence.assessedClaims[0].evidenceReferences = ['fixture:not-registered'];
  const result = validateLearningCycle(cycle);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((item) => item.includes('unregistered evidence')));
});

test('blocks transfer tasks that are not confirmed novel', () => {
  const cycle = demoCycle();
  cycle.transferTasks[0].novel = false;
  const result = validateLearningCycle(cycle);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((item) => item.includes('novel must be true')));
});

test('blocks impossible score denominators and out-of-range scores', () => {
  const cycle = demoCycle();
  cycle.baseline.maxScore = 0;
  cycle.immediate.score = 11;
  assert.equal(validateLearningCycle(cycle).valid, false);
});

test('blocks correction counts greater than selected actionable feedback', () => {
  const cycle = demoCycle();
  cycle.feedback.itemsCorrected = 5;
  assert.equal(validateLearningCycle(cycle).valid, false);
});

test('rejects malformed or impossible UTC timestamps', () => {
  const cycle = demoCycle();
  cycle.startedAtUtc = '2026-02-30T08:00:00Z';
  assert.equal(validateLearningCycle(cycle).valid, false);
});

test('uses null for unavailable delayed-retention and zero-denominator KPIs', () => {
  const cycle = demoCycle();
  cycle.delayed = null;
  cycle.feedback = { actionableItemsSelected: 0, itemsCorrected: 0 };
  cycle.errors = { recurrentErrors: 0, eligibleOpportunities: 0 };
  const result = assessLearningCycle(cycle);
  assert.equal(result.kpis.delayedRetentionChangePercentagePoints, null);
  assert.equal(result.kpis.feedbackUptakePct, null);
  assert.equal(result.kpis.recurrentErrorRatePct, null);
});

test('Brier score penalizes confident incorrect predictions more than calibrated predictions', () => {
  const calibrated = calculateBrierScore([{ confidence: 0.8, correct: true }, { confidence: 0.2, correct: false }]);
  const overconfident = calculateBrierScore([{ confidence: 1, correct: true }, { confidence: 1, correct: false }]);
  assert.ok(calibrated < overconfident);
  assert.equal(calculateBrierScore([]), null);
});

test('keeps all six artefact versions in every result for reproducibility', () => {
  const result = assessLearningCycle(demoCycle());
  assert.deepEqual(Object.keys(result.versions).sort(), [
    'assessment', 'competencyMap', 'curriculum', 'engine', 'rubric', 'sourcePack'
  ]);
});
