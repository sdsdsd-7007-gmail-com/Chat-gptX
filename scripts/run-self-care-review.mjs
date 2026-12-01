#!/usr/bin/env node
/**
 * Run a read-only QQQ repository self-care review.
 * Generates a versioned JSON report; never changes tracked source or calls external APIs.
 */
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { evaluateSelfCare } from "../src/self-care-supervisor.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const POLICY_PATH = resolve(ROOT, "config/qqq-self-care-policy.json");

function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

function runReadOnly(command, args) {
  try {
    return execFileSync(command, args, {
      cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"]
    }).trim();
  } catch {
    return null;
  }
}

function csvHeaderCount(csv) {
  const first = String(csv).replace(/^\uFEFF/, "").split(/\r?\n/, 1)[0];
  return first.split(",").length;
}

function getOutputPath(args) {
  const index = args.indexOf("--output");
  if (index === -1) return null;
  const value = args[index + 1];
  if (!value || value.startsWith("--")) throw new TypeError("--output requires a file path");
  return isAbsolute(value) ? value : resolve(ROOT, value);
}

const nowUtc = new Date().toISOString();
const policy = readJson(POLICY_PATH);
const actualSha = runReadOnly("git", ["rev-parse", "HEAD"]);
const expectedSha = process.env.EXPECTED_SHA || process.env.GITHUB_SHA || actualSha;
const nodeMajor = Number(process.versions.node.split(".")[0]);
const testsOutcome = process.env.QQQ_TEST_OUTCOME || "NOT_RUN";
const testsStatus = testsOutcome === "success" ? "HEALTHY"
  : testsOutcome === "failure" || testsOutcome === "cancelled" ? "FAILED" : "UNKNOWN";

function component(id, passed, reason, required = true) {
  return { id, required, status: passed ? "HEALTHY" : "FAILED", observedAtUtc: nowUtc, reason };
}

const requiredFiles = Array.isArray(policy.requiredFiles) ? policy.requiredFiles : [];
const missingFiles = requiredFiles.filter((path) => !existsSync(resolve(ROOT, path)));
const components = [];

components.push(component(
  "required-source-inventory",
  missingFiles.length === 0,
  missingFiles.length ? "Missing required files: " + missingFiles.join(", ")
    : "All required source, governance and test files are present."
));

let governancePass = false;
try {
  const governance = readJson(resolve(ROOT, "config/qqq-intelligence-governance-policy.json"));
  governancePass =
    governance?.authority?.self_grant_permissions === false &&
    governance?.authority?.self_approve_production === false &&
    governance?.authority?.self_mark_evidence_verified === false &&
    governance?.default_missing_evidence_action === "HOLD" &&
    governance?.default_stale_evidence_action === "HOLD";
} catch {
  governancePass = false;
}
components.push(component(
  "governance-policy",
  governancePass,
  governancePass
    ? "Core self-authorization and missing-evidence guardrails are present."
    : "Governance policy is missing, invalid or does not satisfy required fail-closed rules."
));

let kpiPass = false;
try {
  const csv = readFileSync(resolve(ROOT, "docs/QQQ-KPI-REGISTRY.csv"), "utf8");
  kpiPass = csvHeaderCount(csv) === 17 && csv.trim().length > 0;
} catch {
  kpiPass = false;
}
components.push(component(
  "kpi-registry",
  kpiPass,
  kpiPass ? "Versioned 17-column KPI registry is readable."
    : "KPI registry is missing or does not match the 17-column contract."
));

let workflowPass = false;
try {
  const workflow = readFileSync(resolve(ROOT, ".github/workflows/qqq-autopilot-node24.yml"), "utf8");
  workflowPass = workflow.includes("node-version: 24") &&
    workflow.includes("EXPECTED_SHA:") && workflow.includes("contents: read");
} catch {
  workflowPass = false;
}
components.push(component(
  "exact-head-ci-workflow",
  workflowPass,
  workflowPass ? "Node 24, exact-head input and read-only workflow permissions are declared."
    : "QQQ verification workflow is missing or its core contract is incomplete."
));

components.push(component(
  "node-runtime",
  nodeMajor === 24,
  nodeMajor === 24 ? "Node.js 24 runtime is active."
    : "Node.js 24 is required for the repository CI baseline."
));

const gitVersion = runReadOnly("git", ["--version"]);
components.push(component(
  "git-runtime",
  Boolean(actualSha && gitVersion),
  actualSha && gitVersion ? gitVersion : "Git executable or repository commit metadata is unavailable."
));

const exactHeadPass = Boolean(actualSha && expectedSha && actualSha === expectedSha);
components.push(component(
  "exact-source-head",
  exactHeadPass,
  exactHeadPass ? "Checked-out commit exactly matches the expected source SHA."
    : "Expected and actual source commits do not match."
));

components.push({
  id: "repository-test-suite",
  required: true,
  status: testsStatus,
  observedAtUtc: nowUtc,
  reason: testsOutcome === "success"
    ? "The preceding exact-workflow test step completed successfully."
    : testsOutcome === "failure" || testsOutcome === "cancelled"
      ? "The preceding test step failed or was cancelled."
      : "No test outcome was supplied; tests are not assumed to have run."
});

const dependabotConfigured = existsSync(resolve(ROOT, ".github/dependabot.yml"));
const dependencies = [
  {
    id: "node-runtime",
    required: true,
    status: nodeMajor === 24 ? "AVAILABLE" : "UNAVAILABLE",
    lastVerifiedAtUtc: nowUtc,
    vulnerabilityStatus: "UNKNOWN",
    updateAvailable: false,
    version: process.versions.node
  },
  {
    id: "dependabot-actions",
    required: false,
    status: dependabotConfigured ? "AVAILABLE" : "NOT_CONNECTED",
    lastVerifiedAtUtc: nowUtc,
    vulnerabilityStatus: "UNKNOWN",
    updateAvailable: false,
    version: dependabotConfigured ? "CONFIGURED" : "NOT_CONFIGURED"
  },
  { id: "opentelemetry-collector", required: false, status: "NOT_CONNECTED", version: null },
  { id: "mlflow-registry", required: false, status: "NOT_CONNECTED", version: null }
];

const report = evaluateSelfCare({
  sourceCommit: actualSha,
  runId: process.env.GITHUB_RUN_ID || "local-self-care",
  components,
  dependencies,
  learningProposals: []
}, {
  maxObservationAgeSeconds: policy.freshness.maxObservationAgeSeconds,
  maxDependencyAgeSeconds: policy.freshness.maxDependencyAgeSeconds,
  futureClockSkewSeconds: policy.freshness.futureClockSkewSeconds,
  maxReadOnlyRetries: policy.retry.maxReadOnlyRetries,
  minimumLearningSampleSize: policy.learning.minimumSampleSize,
  minimumLearningImprovement: policy.learning.minimumImprovement
});

const reportCore = {
  ...report,
  expectedSourceCommit: expectedSha,
  nodeVersion: process.versions.node,
  platform: process.platform,
  architecture: process.arch,
  policyId: policy.policyId,
  policyVersion: policy.policyVersion,
  testOutcome: testsOutcome,
  missingRequiredFiles: missingFiles,
  sourceMode: "LOCAL_READ_ONLY_INSPECTION",
  externalApiCalls: 0,
  reportIntegrity: "SHA256_DIGEST_ONLY_NOT_A_SIGNATURE"
};
const reportDigestSha256 = createHash("sha256").update(JSON.stringify(reportCore)).digest("hex");
const finalReport = { ...reportCore, reportDigestSha256 };

const outputPath = getOutputPath(process.argv.slice(2));
if (outputPath) {
  mkdirSync(dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, JSON.stringify(finalReport, null, 2) + "\n", "utf8");
}

process.stdout.write(JSON.stringify(finalReport, null, 2) + "\n");
if (finalReport.status === "HOLD") process.exitCode = 2;
