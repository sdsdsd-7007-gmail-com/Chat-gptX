import test from "node:test";
import assert from "node:assert/strict";
import { matchObservation } from "../src/maritime/probability.mjs";
import { inferEngineeringSignal } from "../src/maritime/engineering.mjs";
import { assessFinancialRisk } from "../src/maritime/financial-risk.mjs";
import { calculatePsi, assessDrift } from "../src/maritime/drift.mjs";
import { aggregateMaritimeDecision } from "../src/maritime/decision.mjs";

test("vessel matching normalizes calibrated joint likelihoods", () => {
  const result = matchObservation({
    observationId: "OBS-1",
    candidates: [
      { vesselId: "A", prior: 0.5, jointLikelihood: 0.9 },
      { vesselId: "B", prior: 0.5, jointLikelihood: 0.1 }
    ],
    weather: { cloudFraction: 0.1, visibilityKm: 10, sensorQuality: 0.95 }
  });
  assert.equal(result.bestCandidate, "A");
  assert.ok(Math.abs(result.matchProbability - 0.9) < 1e-9);
  assert.equal(result.decision, "REVIEW");
});

test("poor observation reliability blocks attribution", () => {
  const result = matchObservation({
    observationId: "OBS-2",
    candidates: [{ vesselId: "A", prior: 1, jointLikelihood: 1 }],
    weather: { cloudFraction: 0.95, visibilityKm: 0.1, sensorQuality: 0.2 }
  });
  assert.equal(result.decision, "BLOCKED");
});

test("engineering inference refuses uncalibrated remote-only emissions", () => {
  const result = inferEngineeringSignal({
    modeLikelihoods: { AT_BERTH: 0.8, MANEUVERING: 0.2 },
    referenceMeasurement: null, calibration: null
  });
  assert.equal(result.emissionEstimate, null);
  assert.equal(result.evidenceLevel, "NOT_ESTABLISHED");
});

test("engineering inference propagates measurement uncertainty", () => {
  const result = inferEngineeringSignal({
    modeLikelihoods: { AT_BERTH: 1 },
    referenceMeasurement: { value: 10, standardUncertainty: 2, unit: "kg/h" },
    calibration: { status: "VALIDATED", scale: 2, offset: 1, calibrationId: "CAL-1" }
  });
  assert.equal(result.emissionEstimate, 21);
  assert.equal(result.uncertainty, 4);
});

test("financial risk rejects scenario probabilities that do not sum to one", () => {
  assert.throws(() => assessFinancialRisk({
    scenarios: [{ probability: 0.8, loss: 100 }],
    evidenceQuality: 0.95, legalScopeConfirmed: true, exposureCurrency: "JPY"
  }), /sum to 1/);
});

test("financial risk blocks decisions when legal scope is unknown", () => {
  const result = assessFinancialRisk({
    scenarios: [{ probability: 0.7, loss: 100 }, { probability: 0.3, loss: 500 }],
    evidenceQuality: 0.95, legalScopeConfirmed: false, exposureCurrency: "JPY"
  });
  assert.equal(result.expectedLoss, 220);
  assert.equal(result.financingRecommendation, "NO_DECISION");
});

test("PSI is near zero for unchanged distributions", () => {
  assert.ok(calculatePsi([0.5, 0.5], [0.5, 0.5]) < 1e-9);
});

test("drift monitor escalates material drift", () => {
  const result = assessDrift({
    referenceDistribution: [0.9, 0.1], currentDistribution: [0.4, 0.6],
    baselineMetric: 0.95, currentMetric: 0.80
  });
  assert.equal(result.qualityStatus, "CRITICAL");
  assert.equal(result.approvalRequired, true);
});

test("combined decision blocks when required evidence is missing", () => {
  const result = aggregateMaritimeDecision({
    satellite: { decision: "HIGH_CONFIDENCE" },
    engineering: { evidenceLevel: "NOT_ESTABLISHED" },
    finance: { financingRecommendation: "NO_DECISION" },
    drift: { qualityStatus: "STABLE" }
  });
  assert.equal(result.status, "REVIEW_REQUIRED");
  assert.ok(result.blockers.includes("ENGINEERING_EVIDENCE_INSUFFICIENT"));
});

test("unified decision gate blocks non-final vessel association review", () => {
  const result = aggregateMaritimeDecision({
    satellite: { decision: "REVIEW" },
    engineering: { evidenceLevel: "REFERENCE_CALIBRATED" },
    finance: { financingRecommendation: "ELIGIBLE_FOR_HUMAN_REVIEW" },
    drift: { qualityStatus: "STABLE" }
  });
  assert.equal(result.status, "REVIEW_REQUIRED");
  assert.ok(result.blockers.includes("VESSEL_IDENTITY_UNRESOLVED"));
});
