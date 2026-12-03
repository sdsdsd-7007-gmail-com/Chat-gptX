import test from "node:test";
import assert from "node:assert/strict";
import { validateCommit, classifyOutcome } from "../tools/qqq-independent-verifier/verifier.mjs";
import { executionEngine, evidenceEngine, combineEngineDecisions } from "../tools/qqq-independent-verifier/engines.mjs";

const sha = "a".repeat(40);

test("accepts matching full commit SHA", () => {
  assert.deepEqual(validateCommit(sha, sha), { ok: true, reason: "EXACT_COMMIT_MATCH" });
});

test("blocks invalid or abbreviated SHA", () => {
  assert.equal(validateCommit("abc", sha).reason, "EXPECTED_SHA_INVALID");
});

test("blocks mismatched commit instead of running tests", () => {
  const check = validateCommit(sha, "b".repeat(40));
  assert.equal(check.ok, false);
  assert.equal(classifyOutcome(check, 0), "BLOCKED");
});

test("PASS requires exact commit and zero command exit", () => {
  assert.equal(classifyOutcome({ ok: true }, 0), "PASS");
});

test("non-zero test exit is FAIL, execution error is BLOCKED", () => {
  assert.equal(classifyOutcome({ ok: true }, 1), "FAIL");
  assert.equal(classifyOutcome({ ok: true }, null, "spawn failed"), "BLOCKED");
});

const validEvidence = {
  schemaVersion: 1,
  expectedCommit: sha,
  actualCommit: sha,
  command: ["node", "--test"],
  startedAtUtc: "2026-11-25T00:00:00.000Z",
  finishedAtUtc: "2026-11-25T00:00:01.000Z",
  commandExitCode: 0,
  provider: "github-actions",
  runtime: "v24.0.0"
};

test("dual engines agree on a valid exact-head execution", () => {
  const execution = executionEngine({ commitCheck: { ok: true }, command: ["node", "--test"], exitCode: 0 });
  const evidence = evidenceEngine(validEvidence);
  assert.equal(execution.decision, "PASS");
  assert.equal(evidence.decision, "PASS");
  assert.equal(combineEngineDecisions(execution, evidence), "PASS");
});

test("evidence engine blocks commit mismatch and invalid chronology", () => {
  assert.equal(evidenceEngine({ ...validEvidence, actualCommit: "b".repeat(40) }).decision, "BLOCKED");
  assert.equal(evidenceEngine({ ...validEvidence, finishedAtUtc: "2026-11-24T00:00:00.000Z" }).decision, "BLOCKED");
});

test("dual gate blocks disagreement and missing evidence", () => {
  const execution = executionEngine({ commitCheck: { ok: true }, command: ["node", "--test"], exitCode: 0 });
  const evidence = evidenceEngine({ ...validEvidence, command: [] });
  assert.equal(combineEngineDecisions(execution, evidence), "BLOCKED");
});

test("execution engine distinguishes failed tests from blocked execution", () => {
  assert.equal(executionEngine({ commitCheck: { ok: true }, command: ["node", "--test"], exitCode: 2 }).decision, "FAIL");
  assert.equal(executionEngine({ commitCheck: { ok: true }, command: ["node", "--test"], exitCode: null, error: "spawn failed" }).decision, "BLOCKED");
});
