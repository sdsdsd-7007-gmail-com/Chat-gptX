import test from "node:test";
import assert from "node:assert/strict";
import { validateCommit, classifyOutcome } from "../tools/qqq-independent-verifier/verifier.mjs";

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
