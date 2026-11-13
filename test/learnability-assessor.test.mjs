import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { assessLearningCycle, calculateBrierScore, validateLearningCycle } from '../src/learnability-assessor.mjs';

const fixtureText = readFileSync(new URL('./fixtures/learnability-demo-cycle.v1.json', import.meta.url), 'utf8');
const demoFixture = JSON.parse(fixtureText);
const demoCycle = () => structuredClone(demoFixture);

test('computes baseline, gain, mastery, delayed change, transfer and feedback KPIs', () => {
  const result = assessLearningCycle(demoCycle());
  assert.equal(result.status, 'DEMO_ONLY');
  assert.equal(result.engineVersion, '1.0.1');
  assert.equal(result.versions.engine, '1.0.1');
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
  assert.equal(result.kpis.evidenceCoveragePct, 66.67);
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
  cycle.evidence.assessedClaims[2].evidenceReferences = ['fixture:assessment'];
  const result = assessLearningCycle(cycle);
  assert.equal(result.status, 'READY_FOR_INDEPENDENT_REVIEW');
  assert.equal(result.completeness.m5EvidenceComplete, true);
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

test('blocks synthetic records with a real-pilot subject reference', () => {
  const cycle = demoCycle();
  cycle.subjectRef = 'anon:should-not-be-synthetic';
  const result = validateLearningCycle(cycle);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((item) => item.includes('SYNTHETIC_FIXTURE records require')));
});

test('blocks real-pilot records with a synthetic subject reference', () => {
  const cycle = demoCycle();
  cycle.mode = 'REAL_PILOT';
  const result = validateLearningCycle(cycle);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((item) => item.includes('REAL_PILOT records require')));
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

test('marks a real pilot partial when M5 transfer or evidence is missing', () => {
  const cycle = demoCycle();
  cycle.mode = 'REAL_PILOT';
  cycle.subjectRef = 'anon:pilot-002';
  cycle.evidence.assessedClaims[2].evidenceReferences = ['fixture:assessment'];
  cycle.transferTasks = [];
  const result = assessLearningCycle(cycle);
  assert.equal(result.status, 'PARTIAL_NEEDS_EVIDENCE');
  assert.equal(result.completeness.m5EvidenceComplete, false);
  assert.equal(result.approvalStatus, 'NOT_GRANTED');
});

test('schema contract remains versioned and strict', () => {
  const schema = JSON.parse(readFileSync(new URL('../schemas/qqq-learnability-cycle.v1.schema.json', import.meta.url), 'utf8'));
  assert.equal(schema.$schema, 'https://json-schema.org/draft/2020-12/schema');
  assert.equal(schema.$id, 'urn:qqq:schema:learnability-cycle:v1');
  assert.equal(schema.allOf.length, 2);
  assert.equal(schema.properties.schemaVersion.const, 'qqq.learnability-cycle.v1');
  assert.equal(schema.additionalProperties, false);
  assert.ok(schema.properties.delayed.oneOf[1].required.includes('intervalDays'));
});

test('CLI consumes the versioned synthetic fixture and emits DEMO_ONLY JSON', () => {
  const cliPath = fileURLToPath(new URL('../src/assess-learning-cycle.mjs', import.meta.url));
  const run = spawnSync(process.execPath, [cliPath], { input: fixtureText, encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  const result = JSON.parse(run.stdout);
  assert.equal(result.status, 'DEMO_ONLY');
  assert.equal(result.promotionEligible, false);
});

test('CLI rejects malformed JSON with a non-zero exit code', () => {
  const cliPath = fileURLToPath(new URL('../src/assess-learning-cycle.mjs', import.meta.url));
  const run = spawnSync(process.execPath, [cliPath], { input: '{not-json', encoding: 'utf8' });
  assert.equal(run.status, 1);
  assert.match(run.stderr, /valid JSON/);
});

test('semantic version schema pattern accepts 1.0.0 and rejects incomplete versions', () => {
  const schema = JSON.parse(readFileSync(new URL('../schemas/qqq-learnability-cycle.v1.schema.json', import.meta.url), 'utf8'));
  const pattern = new RegExp(schema.properties.versions.properties.engine.pattern);
  assert.equal(pattern.test('1.0.0'), true);
  assert.equal(pattern.test('1.0'), false);
});
