import test from "node:test";
import assert from "node:assert/strict";
import { evaluateSelfCare } from "../src/self-care-supervisor.mjs";

const now = Date.parse("2026-12-01T10:00:00Z");
const fresh = "2026-12-01T09:59:00Z";

function snapshot(overrides = {}) {
  return {
    sourceCommit: "a".repeat(40),
    runId: "self-care-test-001",
    components: [
      { id: "source", required: true, status: "HEALTHY", observedAtUtc: fresh },
      { id: "policy", required: true, status: "HEALTHY", observedAtUtc: fresh }
    ],
    dependencies: [{
      id: "node-runtime", required: true, status: "AVAILABLE",
      lastVerifiedAtUtc: fresh, vulnerabilityStatus: "NONE", updateAvailable: false
    }],
    learningProposals: [],
    ...overrides
  };
}

test("healthy current observations produce a healthy read-only care plan", () => {
  const report = evaluateSelfCare(snapshot(), { now });
  assert.equal(report.status, "HEALTHY");
  assert.equal(report.executionMode, "READ_ONLY_EVALUATION");
  assert.deepEqual(report.actionsExecuted, []);
  assert.equal(report.autoMutationEnabled, false);
  assert.equal(report.productionDeploymentAuthorized, false);
  assert.ok(report.recommendedActions.includes("GENERATE_EVIDENCE_REPORT"));
});

test("missing required component evidence fails closed", () => {
  const report = evaluateSelfCare(snapshot({
    components: [{ id: "source", required: true, status: "UNKNOWN" }]
  }), { now });
  assert.equal(report.status, "HOLD");
  assert.equal(report.components[0].status, "UNKNOWN");
  assert.ok(report.recommendedActions.includes("COLLECT_EVIDENCE"));
});

test("stale required observations hold and request read-only refresh", () => {
  const report = evaluateSelfCare(snapshot({
    components: [{ id: "source", required: true, status: "HEALTHY", observedAtUtc: "2026-11-29T00:00:00Z" }]
  }), { now, maxObservationAgeSeconds: 3600 });
  assert.equal(report.status, "HOLD");
  assert.equal(report.components[0].status, "STALE");
  assert.ok(report.recommendedActions.includes("REFRESH_READ_ONLY_OBSERVATION"));
});

test("critical dependency findings force a security hold", () => {
  const report = evaluateSelfCare(snapshot({
    dependencies: [{
      id: "runtime-dependency", required: true, status: "AVAILABLE",
      lastVerifiedAtUtc: fresh, vulnerabilityStatus: "CRITICAL"
    }]
  }), { now });
  assert.equal(report.status, "HOLD");
  assert.equal(report.dependencies[0].status, "SECURITY_HOLD");
  assert.ok(report.recommendedActions.includes("SECURITY_HOLD"));
});

test("optional disconnected integrations do not block local operation", () => {
  const report = evaluateSelfCare(snapshot({
    dependencies: [{
      id: "optional-telemetry", required: false, status: "NOT_CONNECTED",
      vulnerabilityStatus: "UNKNOWN"
    }]
  }), { now });
  assert.equal(report.status, "HEALTHY");
  assert.equal(report.dependencies[0].status, "NOT_CONNECTED");
});

test("available dependency updates produce a PR recommendation, never an in-place update", () => {
  const report = evaluateSelfCare(snapshot({
    dependencies: [{
      id: "github-actions", required: true, status: "AVAILABLE",
      lastVerifiedAtUtc: fresh, vulnerabilityStatus: "NONE", updateAvailable: true
    }]
  }), { now });
  assert.equal(report.status, "DEGRADED");
  assert.ok(report.recommendedActions.includes("PREPARE_DEPENDENCY_UPDATE_PR"));
  assert.ok(!report.actionsExecuted.includes("UPDATE_DEPENDENCY_IN_PLACE"));
  assert.ok(report.forbiddenActions.includes("UPDATE_DEPENDENCY_IN_PLACE"));
});

test("retry is recommended only for explicitly idempotent read-only checks", () => {
  const safe = evaluateSelfCare(snapshot({
    components: [{
      id: "read-only-check", required: true, status: "FAILED",
      observedAtUtc: fresh, retrySafe: true, retryCount: 0
    }]
  }), { now });
  assert.ok(safe.recommendedActions.includes("RETRY_IDEMPOTENT_READ_ONLY_CHECK"));

  const unsafe = evaluateSelfCare(snapshot({
    components: [{
      id: "mutating-check", required: true, status: "FAILED",
      observedAtUtc: fresh, retrySafe: false, retryCount: 0
    }]
  }), { now });
  assert.ok(!unsafe.recommendedActions.includes("RETRY_IDEMPOTENT_READ_ONLY_CHECK"));
  assert.ok(unsafe.recommendedActions.includes("ESCALATE_TO_OWNER"));
});

test("unknown vulnerability status is visible and requires review, not a false PASS", () => {
  const report = evaluateSelfCare(snapshot({
    dependencies: [{
      id: "runtime", required: true, status: "AVAILABLE",
      lastVerifiedAtUtc: fresh, vulnerabilityStatus: "UNKNOWN"
    }]
  }), { now });
  assert.equal(report.status, "DEGRADED");
  assert.equal(report.dependencies[0].status, "SECURITY_REVIEW_REQUIRED");
  assert.ok(report.recommendedActions.includes("REQUEST_SECURITY_REVIEW"));
});

test("learning proposals become review candidates only with evidence, sample and independent review", () => {
  const report = evaluateSelfCare(snapshot({
    learningProposals: [{
      id: "model-candidate-02", baselineValue: 0.80, observedValue: 0.86,
      direction: "HIGHER", sampleSize: 120, reproducible: true,
      independentReview: "PASS", evidenceReferences: ["benchmark:2026-12-01"],
      baselineVersion: "model-1.2.0", candidateVersion: "model-1.3.0"
    }]
  }), { now, minimumLearningSampleSize: 30, minimumLearningImprovement: 0.01 });
  assert.equal(report.learningProposals[0].status, "ELIGIBLE_FOR_REVIEW");
  assert.equal(report.learningProposals[0].modelPromotionAuthorized, false);
  assert.ok(report.recommendedActions.includes("REQUEST_INDEPENDENT_REVIEW"));
  assert.equal(report.status, "DEGRADED");
});

test("unreviewed learning or insufficient sample cannot become eligible", () => {
  const report = evaluateSelfCare(snapshot({
    learningProposals: [{
      id: "unreviewed", baselineValue: 10, observedValue: 15,
      direction: "HIGHER", sampleSize: 2, reproducible: true,
      independentReview: "PENDING", evidenceReferences: [],
      baselineVersion: "1.0.0", candidateVersion: "1.1.0"
    }]
  }), { now, minimumLearningSampleSize: 5 });
  assert.equal(report.learningProposals[0].status, "HOLD");
  assert.equal(report.learningProposals[0].eligibleForReview, false);
});

test("duplicate component and dependency identifiers are rejected", () => {
  assert.throws(() => evaluateSelfCare(snapshot({
    components: [
      { id: "same", status: "HEALTHY", observedAtUtc: fresh },
      { id: "same", status: "HEALTHY", observedAtUtc: fresh }
    ]
  }), { now }), /component IDs must be unique/);
});

test("future-dated observations beyond allowed clock skew are invalid", () => {
  const report = evaluateSelfCare(snapshot({
    components: [{
      id: "future", required: true, status: "HEALTHY",
      observedAtUtc: "2026-12-01T11:00:00Z"
    }]
  }), { now });
  assert.equal(report.status, "HOLD");
  assert.equal(report.components[0].status, "INVALID");
  assert.ok(report.recommendedActions.includes("QUARANTINE_OBSERVATION"));
});

test("invalid policy bounds are rejected", () => {
  assert.throws(() => evaluateSelfCare(snapshot(), { now, maxReadOnlyRetries: -1 }), /maxReadOnlyRetries/);
});
