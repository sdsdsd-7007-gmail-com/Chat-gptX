#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { executionEngine, evidenceEngine, combineEngineDecisions } from "./engines.mjs";

export function validateCommit(expected, actual) {
  if (!/^[0-9a-f]{40}$/i.test(String(expected ?? ""))) {
    return { ok: false, reason: "EXPECTED_SHA_INVALID" };
  }
  if (!/^[0-9a-f]{40}$/i.test(String(actual ?? ""))) {
    return { ok: false, reason: "ACTUAL_SHA_INVALID" };
  }
  if (expected.toLowerCase() !== actual.toLowerCase()) {
    return { ok: false, reason: "COMMIT_MISMATCH" };
  }
  return { ok: true, reason: "EXACT_COMMIT_MATCH" };
}

export function classifyOutcome(commitCheck, commandExitCode, spawnError = null) {
  if (!commitCheck?.ok) return "BLOCKED";
  if (spawnError || !Number.isInteger(commandExitCode)) return "BLOCKED";
  return commandExitCode === 0 ? "PASS" : "FAIL";
}

function parseArgs(argv) {
  const split = argv.indexOf("--");
  const options = split < 0 ? argv : argv.slice(0, split);
  const command = split < 0 ? [] : argv.slice(split + 1);
  const result = { expectedSha: process.env.EXPECTED_SHA ?? "", artifactDir: "artifacts/qqq-independent-verifier", command };
  for (let i = 0; i < options.length; i += 1) {
    if (options[i] === "--expected-sha") result.expectedSha = options[++i] ?? "";
    else if (options[i] === "--artifact-dir") result.artifactDir = options[++i] ?? result.artifactDir;
    else throw new Error(`Unknown option: ${options[i]}`);
  }
  return result;
}

export function runVerification({ expectedSha, artifactDir, command }) {
  const actualResult = spawnSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" });
  const actualSha = actualResult.status === 0 ? actualResult.stdout.trim() : "";
  const commitCheck = validateCommit(expectedSha, actualSha);
  const startedAt = new Date().toISOString();
  let execution = { exitCode: null, stdout: "", stderr: "", error: null };

  if (commitCheck.ok && command.length) {
    const child = spawnSync(command[0], command.slice(1), {
      encoding: "utf8",
      env: process.env,
      shell: false,
      maxBuffer: 20 * 1024 * 1024
    });
    execution = {
      exitCode: Number.isInteger(child.status) ? child.status : null,
      stdout: child.stdout ?? "",
      stderr: child.stderr ?? "",
      error: child.error?.message ?? null
    };
  } else if (!command.length) {
    execution.error = "No test command supplied after --";
  } else {
    execution.error = commitCheck.reason;
  }

  const legacyStatus = classifyOutcome(commitCheck, execution.exitCode, execution.error);
  const evidence = {
    schemaVersion: 1,
    verifier: "QQQ-Independent-Verification-Unit",
    startedAtUtc: startedAt,
    finishedAtUtc: new Date().toISOString(),
    expectedCommit: expectedSha || null,
    actualCommit: actualSha || null,
    commitCheck,
    command: command,
    commandExitCode: execution.exitCode,
    status: legacyStatus,
    provider: process.env.CI_PROVIDER ?? "local",
    runtime: process.version,
    platform: process.platform,
    architecture: process.arch,
    error: execution.error
  };
  const executionDecision = executionEngine({ commitCheck, command, exitCode: execution.exitCode, error: execution.error });
  const evidenceDecision = evidenceEngine(evidence);
  const status = combineEngineDecisions(executionDecision, evidenceDecision);
  evidence.engines = { execution: executionDecision, evidence: evidenceDecision, combined: status };
  evidence.status = status;

  mkdirSync(artifactDir, { recursive: true });
  writeFileSync(resolve(artifactDir, "verification.json"), JSON.stringify(evidence, null, 2) + "\n");
  writeFileSync(resolve(artifactDir, "verification.log"),
    [`STATUS=${status}`, `COMMIT_CHECK=${commitCheck.reason}`, `EXECUTION_ENGINE=${executionDecision.decision}:${executionDecision.reason}`, `EVIDENCE_ENGINE=${evidenceDecision.decision}:${evidenceDecision.reason}`, `COMMAND=${command.join(" ")}`, execution.stdout, execution.stderr, execution.error ?? ""].join("\n"));
  return { evidence, execution };
}

if (import.meta.url === pathToFileURL(resolve(process.argv[1] ?? "")).href) {
  try {
    const options = parseArgs(process.argv.slice(2));
    const { evidence, execution } = runVerification(options);
    process.stdout.write(JSON.stringify(evidence, null, 2) + "\n");
    if (evidence.status !== "PASS") process.exitCode = evidence.status === "FAIL" ? 1 : 2;
    else process.exitCode = 0;
  } catch (error) {
    process.stderr.write(`Verifier configuration error: ${error.message}\n`);
    process.exitCode = 2;
  }
}
