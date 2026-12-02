import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  parseCsv,
  validateGovernance,
} from "../scripts/validate-intelligence-governance.mjs";

const policy = JSON.parse(readFileSync(
  "config/qqq-intelligence-governance-policy.json", "utf8"
));
const csvRows = parseCsv(readFileSync("docs/QQQ-KPI-REGISTRY.csv", "utf8"));

test("current governance policy and KPI registry satisfy the structural contract", () => {
  const result = validateGovernance(policy, csvRows);
  assert.equal(result.passed, true, JSON.stringify(result.failed_checks));
  assert.equal(result.layers_defined, 19);
  assert.equal(result.kpis_defined, 19);
  assert.ok(result.checks.every((check) => check.status === "PASS"));
  assert.match(result.scope_note, /no KPI values/);
});

test("CSV parser preserves quoted commas, escaped quotes and embedded newlines", () => {
  const parsed = parseCsv('name,detail\r\n"Alpha, Beta","says ""hello""\nworld"\r\n');
  assert.deepEqual(parsed, [
    ["name", "detail"],
    ["Alpha, Beta", 'says "hello"\nworld'],
  ]);
});

test("validator rejects a policy that treats missing evidence as a pass", () => {
  const unsafePolicy = structuredClone(policy);
  unsafePolicy.default_missing_evidence_action = "PASS";
  const result = validateGovernance(unsafePolicy, csvRows);
  assert.equal(result.passed, false);
  assert.ok(result.failed_checks.includes("POL-003"));
});

test("validator rejects duplicate KPI identifiers", () => {
  const duplicated = structuredClone(csvRows);
  duplicated[2][0] = duplicated[1][0];
  const result = validateGovernance(policy, duplicated);
  assert.equal(result.passed, false);
  assert.ok(result.failed_checks.includes("KPI-001"));
});

test("validator rejects partial scale bounds and inconsistent CSV row widths", () => {
  const partialScale = structuredClone(csvRows);
  const minIndex = partialScale[0].indexOf("scale_min");
  const maxIndex = partialScale[0].indexOf("scale_max");
  partialScale[1][minIndex] = "0";
  partialScale[1][maxIndex] = "";
  const scaleResult = validateGovernance(policy, partialScale);
  assert.equal(scaleResult.passed, false);
  assert.ok(scaleResult.failed_checks.includes("KPI-005"));

  const malformedWidth = structuredClone(csvRows);
  malformedWidth[1].pop();
  const widthResult = validateGovernance(policy, malformedWidth);
  assert.equal(widthResult.passed, false);
  assert.ok(widthResult.failed_checks.includes("CSV-002"));
});

test("CSV parser rejects an unterminated quoted field", () => {
  assert.throws(() => parseCsv('id,value\n1,"unfinished'), /unterminated quoted field/);
});
