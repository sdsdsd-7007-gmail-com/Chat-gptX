import test from "node:test";
import assert from "node:assert/strict";
import {
  profileDataset,
  assessDataCulture,
  evaluateDecision,
  createKnowledgeRecord
} from "../src/strategic-data-intelligence.mjs";

const time = "2026-12-01T09:59:00Z";
function sample(overrides = {}) {
  return {
    datasetId: "sales-dataset-01",
    capturedAtUtc: time,
    primaryKey: "id",
    schema: [
      { name: "id", type: "string", required: true },
      { name: "amount", type: "number", required: true, minimum: 0 },
      { name: "region", type: "string", required: true, allowedValues: ["NORTH", "SOUTH"] },
      { name: "active", type: "boolean", required: false }
    ],
    records: [
      { id: "a", amount: 10, region: "NORTH", active: true },
      { id: "b", amount: 20, region: "SOUTH", active: true },
      { id: "c", amount: 30, region: "NORTH", active: false },
      { id: "d", amount: 40, region: "SOUTH", active: true }
    ],
    lineage: {
      sourceId: "erp-sales",
      sourceVersion: "v2",
      sourceReference: "evidence:erp-export-001",
      extractedAtUtc: time
    },
    evidenceReferences: ["evidence:erp-export-001"],
    ...overrides
  };
}

test("dataset profiling produces transparent quality dimensions and numeric insights", () => {
  const report = profileDataset(sample(), { nowUtc: "2026-12-01T10:00:00Z" });
  assert.equal(report.status, "READY_FOR_REVIEW");
  assert.equal(report.recordCount, 4);
  assert.equal(report.qualityDimensions.completeness, 1);
  assert.equal(report.qualityDimensions.validity, 1);
  assert.equal(report.qualityDimensions.uniqueness, 1);
  assert.equal(report.qualityDimensions.timeliness, 1);
  assert.equal(report.qualityDimensions.lineageCoverage, 1);
  assert.equal(report.qualityScore, 100);
  assert.equal(report.numericProfiles.amount.mean, 25);
  assert.equal(report.numericProfiles.amount.median, 25);
  assert.equal(report.categoricalProfiles.region.length, 2);
  assert.equal(report.sourceMutationPerformed, false);
});

test("missing lineage and evidence keep the dataset on HOLD", () => {
  const report = profileDataset(sample({ lineage: {}, evidenceReferences: [] }), {
    nowUtc: "2026-12-01T10:00:00Z"
  });
  assert.equal(report.status, "HOLD");
  assert.ok(report.recommendations.includes("COMPLETE_DATA_SOURCE_LINEAGE"));
  assert.ok(report.recommendations.includes("ATTACH_SOURCE_EVIDENCE_REFERENCES"));
});

test("stale or missing-capture datasets are not labeled ready", () => {
  const stale = profileDataset(sample({ capturedAtUtc: "2026-11-20T10:00:00Z" }), {
    nowUtc: "2026-12-01T10:00:00Z", maxAgeSeconds: 3600
  });
  assert.equal(stale.status, "HOLD");
  assert.equal(stale.freshness.stale, true);
  assert.ok(stale.recommendations.includes("REFRESH_AND_VERIFY_DATA_FRESHNESS"));

  const missing = profileDataset(sample({ capturedAtUtc: null }), { nowUtc: "2026-12-01T10:00:00Z" });
  assert.equal(missing.status, "HOLD");
});

test("schema-invalid cells, duplicate keys and missing keys lower quality", () => {
  const report = profileDataset(sample({
    records: [
      { id: "same", amount: -10, region: "UNKNOWN" },
      { id: "same", amount: 20, region: "SOUTH" },
      { id: "third", amount: 30, region: "NORTH" },
      { amount: 40, region: "SOUTH" }
    ]
  }), { nowUtc: "2026-12-01T10:00:00Z" });
  assert.equal(report.duplicateKeyGroupCount, 1);
  assert.equal(report.missingPrimaryKeyRowCount, 1);
  assert.equal(report.qualityDimensions.uniqueness, 0.25);
  assert.ok(report.qualityScore < 100);
  assert.ok(report.recommendations.includes("REMEDIATE_SCHEMA_VALIDATION_FAILURES"));
  assert.ok(report.recommendations.includes("RECONCILE_PRIMARY_KEY_DUPLICATES_OR_GAPS"));
});

test("schema, primary key and dataset size are validated", () => {
  assert.throws(() => profileDataset(sample({ schema: [] })), { code: "SCHEMA_REQUIRED" });
  assert.throws(() => profileDataset(sample({ primaryKey: "missing" })), { code: "PRIMARY_KEY_REQUIRED" });
  assert.throws(() => profileDataset(sample({ records: [] })), { code: "RECORD_SET_INVALID" });
});

test("data culture maturity counts only owner-assigned evidence-backed practices", () => {
  const result = assessDataCulture({
    practices: [
      { id: "accountableOwnership", implemented: true, ownerId: "owner-01", evidenceReferences: ["policy:ownership"] },
      { id: "dataStewardship", implemented: true, ownerId: "steward-01", evidenceReferences: ["roster:stewards"] },
      { id: "sharedBusinessGlossary", implemented: true, ownerId: "owner-01", evidenceReferences: ["catalog:glossary"] }
    ]
  });
  assert.equal(result.evidencedPracticeCount, 3);
  assert.equal(result.score, 37.5);
  assert.equal(result.maturity, "DEVELOPING");
});

test("unverified culture claims are not counted as evidence", () => {
  const result = assessDataCulture({
    practices: [{ id: "qualityMonitoring", implemented: true, ownerId: "owner-01", evidenceReferences: [] }]
  });
  assert.equal(result.evidencedPracticeCount, 0);
  assert.equal(result.status, "EVIDENCE_GAPS");
});

test("weighted decision support ranks options but never authorizes a decision", () => {
  const result = evaluateDecision(
    [
      { id: "option-a", description: "Candidate A", scores: { impact: 90, cost: 50 }, evidenceReferences: ["evidence:a"] },
      { id: "option-b", description: "Candidate B", scores: { impact: 70, cost: 80 }, evidenceReferences: ["evidence:b"] }
    ],
    [
      { id: "impact", weight: 0.7, preference: "HIGHER" },
      { id: "cost", weight: 0.3, preference: "LOWER" }
    ],
    { decisionId: "decision-01", evidenceReferences: ["decision:brief"] }
  );
  assert.equal(result.status, "REVIEW_REQUIRED");
  assert.equal(result.frontRunnerId, "option-a");
  assert.equal(result.rankedOptions[0].weightedScore, 78);
  assert.equal(result.decisionAuthorized, false);
  assert.equal(result.autoChoiceEnabled, false);
  assert.equal(result.executionAuthorized, false);
});

test("missing option or context evidence produces HOLD", () => {
  const result = evaluateDecision(
    [
      { id: "option-a", scores: { impact: 90 }, evidenceReferences: ["evidence:a"] },
      { id: "option-b", scores: { impact: 70 }, evidenceReferences: [] }
    ],
    [{ id: "impact", weight: 1, preference: "HIGHER" }],
    { decisionId: "decision-02", evidenceReferences: [] }
  );
  assert.equal(result.status, "HOLD");
  assert.equal(result.frontRunnerId, null);
  assert.equal(result.confidenceLabel, "INSUFFICIENT_EVIDENCE");
});

test("decision weight errors and duplicate options are rejected", () => {
  assert.throws(() => evaluateDecision(
    [{ id: "a" }, { id: "b" }],
    [{ id: "x", weight: 0.8, preference: "HIGHER" }]
  ), { code: "WEIGHTS_MUST_SUM_TO_ONE" });
  assert.throws(() => evaluateDecision(
    [{ id: "a" }, { id: "a" }],
    [{ id: "x", weight: 1, preference: "HIGHER" }]
  ), { code: "DUPLICATE_OPTION" });
});

test("knowledge is not verified without independent review", () => {
  const proposal = createKnowledgeRecord({
    knowledgeId: "knowledge-01",
    claim: "A proposed knowledge assertion.",
    evidenceReferences: ["source:one"],
    verification: { status: "VERIFIED", reviewerId: "reviewer-01", independentReview: "PENDING" }
  });
  assert.equal(proposal.status, "PROPOSED");
  assert.equal(proposal.mayInformDecisionSupport, false);
});

test("verified knowledge requires evidence and independent review", () => {
  const record = createKnowledgeRecord({
    knowledgeId: "knowledge-02",
    claim: "A reviewed, source-backed statement.",
    domain: "operations",
    version: "1.0.0",
    evidenceReferences: ["source:one"],
    verification: {
      status: "VERIFIED",
      reviewerId: "reviewer-01",
      independentReview: "PASS",
      reviewedAtUtc: time
    }
  });
  assert.equal(record.status, "VERIFIED");
  assert.equal(record.mayInformDecisionSupport, true);
  assert.equal(record.autoPublicationAuthorized, false);
});
