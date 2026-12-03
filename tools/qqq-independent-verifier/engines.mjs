// Two independent, deterministic gates. Neither engine can approve a release.
export function executionEngine({ commitCheck, command, exitCode, error }) {
  if (!commitCheck?.ok) return { engine: "EXECUTION", decision: "BLOCKED", reason: commitCheck?.reason ?? "COMMIT_CHECK_MISSING" };
  if (!Array.isArray(command) || command.length === 0) return { engine: "EXECUTION", decision: "BLOCKED", reason: "COMMAND_MISSING" };
  if (error || !Number.isInteger(exitCode)) return { engine: "EXECUTION", decision: "BLOCKED", reason: "EXECUTION_UNAVAILABLE" };
  return { engine: "EXECUTION", decision: exitCode === 0 ? "PASS" : "FAIL", reason: exitCode === 0 ? "COMMAND_EXIT_ZERO" : "COMMAND_NONZERO" };
}

export function evidenceEngine(record) {
  if (!record || record.schemaVersion !== 1) return { engine: "EVIDENCE", decision: "BLOCKED", reason: "SCHEMA_INVALID" };
  if (!/^[0-9a-f]{40}$/i.test(record.expectedCommit ?? "") ||
      record.expectedCommit.toLowerCase() !== (record.actualCommit ?? "").toLowerCase()) {
    return { engine: "EVIDENCE", decision: "BLOCKED", reason: "COMMIT_EVIDENCE_MISMATCH" };
  }
  if (!Array.isArray(record.command) || record.command.length === 0) {
    return { engine: "EVIDENCE", decision: "BLOCKED", reason: "COMMAND_EVIDENCE_MISSING" };
  }
  const start = Date.parse(record.startedAtUtc);
  const finish = Date.parse(record.finishedAtUtc);
  if (!Number.isFinite(start) || !Number.isFinite(finish) || finish < start) {
    return { engine: "EVIDENCE", decision: "BLOCKED", reason: "TIMESTAMP_INVALID" };
  }
  if (!Number.isInteger(record.commandExitCode) || typeof record.provider !== "string" ||
      typeof record.runtime !== "string" || !record.provider || !record.runtime) {
    return { engine: "EVIDENCE", decision: "BLOCKED", reason: "EXECUTION_METADATA_INCOMPLETE" };
  }
  return { engine: "EVIDENCE", decision: "PASS", reason: "EVIDENCE_STRUCTURE_VALID" };
}

export function combineEngineDecisions(execution, evidence) {
  if (execution?.decision === "BLOCKED" || evidence?.decision !== "PASS") return "BLOCKED";
  if (execution?.decision === "FAIL") return "FAIL";
  if (execution?.decision === "PASS" && evidence?.decision === "PASS") return "PASS";
  return "BLOCKED";
}
