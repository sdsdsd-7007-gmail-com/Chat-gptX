#!/usr/bin/env node
/**
 * Validate QQQ's proposed intelligence-governance policy and KPI registry.
 *
 * Scope: structural consistency and explicit policy guardrails only.
 * This does not measure KPI values, verify external evidence, approve policy,
 * or authorize deployment.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

const POLICY_PATH = "config/qqq-intelligence-governance-policy.json";
const KPI_PATH = "docs/QQQ-KPI-REGISTRY.csv";
const EXPECTED_HEADERS = [
  "kpi_id", "kpi_name", "category", "definition", "formula", "unit",
  "direction", "scale_min", "scale_max", "source_required", "owner_required",
  "review_cadence", "threshold_target", "denominator_policy",
  "missing_value_policy", "version", "status",
];

export function parseCsv(input) {
  const source = String(input).replace(/^\uFEFF/, "");
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];

    if (quoted) {
      if (char === '"') {
        if (source[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"' && field.length === 0) {
      quoted = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && source[i + 1] === "\n") i += 1;
      row.push(field);
      if (row.some((value) => value !== "")) rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }

  if (quoted) throw new Error("KPI CSV contains an unterminated quoted field.");
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.some((value) => value !== "")) rows.push(row);
  }
  return rows;
}

export function validateGovernance(policy, csvRows) {
  const checks = [];
  const add = (id, passed, detail) => checks.push({
    id,
    status: passed ? "PASS" : "FAIL",
    detail,
  });

  const headers = csvRows[0] || [];
  const data = csvRows.slice(1);
  const headerMatches = headers.length === EXPECTED_HEADERS.length &&
    EXPECTED_HEADERS.every((name, index) => headers[index] === name);
  add("CSV-001", headerMatches,
    headerMatches ? "KPI registry headers match the versioned 17-column contract."
      : "KPI registry headers do not match the expected 17-column contract.");

  const rowsHaveCorrectWidth = data.length > 0 &&
    data.every((row) => row.length === headers.length);
  add("CSV-002", rowsHaveCorrectWidth,
    rowsHaveCorrectWidth ? `${data.length} KPI rows have a consistent field count.`
      : "KPI registry is empty or contains rows with inconsistent field counts.");

  const requiredStates = ["VERIFIED", "REPORTED", "ESTIMATED", "STALE", "UNKNOWN", "NOT_CONNECTED"];
  add("POL-001", Array.isArray(policy?.evidence_states) &&
    requiredStates.every((state) => policy.evidence_states.includes(state)),
  "Policy preserves explicit evidence states, including UNKNOWN and NOT_CONNECTED.");

  const requiredActions = ["PROPOSED", "NOT_RUN", "PASS", "FAIL", "HOLD", "BLOCKED", "ADOPTED"];
  add("POL-002", Array.isArray(policy?.action_states) &&
    requiredActions.every((state) => policy.action_states.includes(state)),
  "Policy preserves action states, including HOLD and BLOCKED.");

  add("POL-003",
    policy?.default_missing_evidence_action === "HOLD" &&
    policy?.default_stale_evidence_action === "HOLD",
    "Missing and stale evidence default to HOLD.");

  add("POL-004",
    policy?.authority?.self_grant_permissions === false &&
    policy?.authority?.self_approve_production === false &&
    policy?.authority?.self_mark_evidence_verified === false &&
    policy?.authority?.high_impact_actions_require_human_approval === true,
    "Automation cannot grant itself authority, approve production, or self-verify evidence.");

  add("POL-005",
    policy?.verification?.independent_review_required_for_verified === true &&
    policy?.verification?.exact_version_required === true &&
    policy?.verification?.record_source_and_timestamp === true &&
    policy?.verification?.preserve_prior_evidence_versions === true,
    "Verification requires independent review, exact version, provenance and history.");

  const layers = Array.isArray(policy?.layers) ? policy.layers : [];
  const expectedLayerIds = Array.from({ length: 19 }, (_, index) => `L${index}`);
  const layerIds = layers.map((layer) => layer?.id);
  const layerSetCorrect = layers.length === 19 &&
    expectedLayerIds.every((id, index) => layerIds[index] === id) &&
    new Set(layerIds).size === layerIds.length &&
    layers.every((layer) => typeof layer.name === "string" && layer.name.trim() &&
      typeof layer.gate === "string" && layer.gate.trim());
  add("POL-006", layerSetCorrect,
    layerSetCorrect ? "All 19 ordered layers L0-L18 have names and acceptance gates."
      : "Layer set must contain unique, ordered L0-L18 records with names and gates.");

  const controls = policy?.cross_cutting_controls;
  add("POL-007", Array.isArray(controls) && controls.length >= 8 &&
    controls.every((control) => typeof control === "string" && control.trim()) &&
    new Set(controls).size === controls.length,
    "Cross-cutting controls are present, non-empty and unique.");

  add("POL-008",
    policy?.version && policy?.policy_id === "QQQ-INTELLIGENCE-GOVERNANCE" &&
    policy?.score_rules?.missing_component === "UNKNOWN" &&
    policy?.score_rules?.missing_denominator === "BLANK" &&
    policy?.score_rules?.weights_are_provisional_until_approved === true &&
    policy?.release_rule && /exact-head tests/i.test(policy.release_rule),
    "Policy identity/version, unknown-score handling, provisional weights and release safeguards are present.");

  const uniqueHeaders = new Set(headers).size === headers.length;
  add("CSV-003", uniqueHeaders,
    uniqueHeaders ? "KPI registry column names are unique."
      : "KPI registry contains duplicate column names.");

  const records = data.map((row) => Object.fromEntries(
    headers.map((header, index) => [header, row[index] ?? ""])
  ));
  const ids = records.map((record) => record.kpi_id);
  const uniqueIds = ids.every(Boolean) && new Set(ids).size === ids.length;
  add("KPI-001", uniqueIds,
    uniqueIds ? `${records.length} KPI identifiers are present and unique.`
      : "KPI identifiers are missing or duplicated.");

  const requiredFields = [
    "kpi_id", "kpi_name", "category", "definition", "formula", "unit",
    "direction", "source_required", "owner_required", "review_cadence",
    "threshold_target", "denominator_policy", "missing_value_policy",
    "version", "status",
  ];
  const requiredFieldsValid = records.every((record) =>
    requiredFields.every((field) => String(record[field] ?? "").trim() !== "")
  );
  add("KPI-002", requiredFieldsValid,
    "Every KPI defines its name, purpose, formula, unit, direction, source, owner, cadence and guardrails.");

  const enumFieldsValid = records.every((record) =>
    ["higher", "lower"].includes(record.direction) &&
    ["yes", "no"].includes(record.source_required) &&
    ["yes", "no"].includes(record.owner_required) &&
    ["PROPOSED", "APPROVED", "ACTIVE", "RETIRED"].includes(record.status)
  );
  add("KPI-003", enumFieldsValid,
    "KPI direction, source/owner requirements and lifecycle status use supported values.");

  const versionsValid = records.every((record) => record.version === policy.version);
  add("KPI-004", versionsValid,
    "Each KPI definition is tied to the policy version.");

  const scalesValid = records.every((record) => {
    const min = String(record.scale_min ?? "").trim();
    const max = String(record.scale_max ?? "").trim();
    if (!min && !max) return true;
    if (!min || !max) return false;
    const numericMin = Number(min);
    const numericMax = Number(max);
    if (!Number.isFinite(numericMin) || !Number.isFinite(numericMax) || numericMin >= numericMax) {
      return false;
    }
    return record.unit !== "percent" || (numericMin === 0 && numericMax === 100);
  });
  add("KPI-005", scalesValid,
    "Optional KPI scales are either both blank or valid ordered numeric bounds; percent scales use 0-100.");

  const unknownPolicyValid = records.every((record) => record.missing_value_policy === "UNKNOWN");
  add("KPI-006", unknownPolicyValid,
    "Missing KPI values remain UNKNOWN rather than being silently converted to zero.");

  const wisdom = records.find((record) => record.kpi_id === "WIS-001");
  const weights = wisdom?.formula?.match(/\b(\d+(?:\.\d+)?)\s*\*/g) || [];
  const weightTotal = weights.reduce((sum, token) =>
    sum + Number(token.match(/\d+(?:\.\d+)?/)[0]), 0);
  add("KPI-007", Boolean(wisdom) && weights.length === 4 &&
    Math.abs(weightTotal - 1) < 1e-9 &&
    wisdom.threshold_target.includes("provisional"),
    "Wisdom Index has four provisional component weights summing to 1.0.");

  const passed = checks.every((check) => check.status === "PASS");
  return {
    passed,
    policy_version: policy?.version ?? null,
    layers_defined: layers.length,
    kpis_defined: records.length,
    checks,
    failed_checks: checks.filter((check) => check.status === "FAIL").map((check) => check.id),
    scope_note: "Structural and policy-guardrail validation only; no KPI values, external evidence, independent review, approval or release are established.",
  };
}

function main() {
  let result;
  try {
    const policy = JSON.parse(readFileSync(POLICY_PATH, "utf8"));
    const csvRows = parseCsv(readFileSync(KPI_PATH, "utf8"));
    result = validateGovernance(policy, csvRows);
  } catch (error) {
    result = {
      passed: false,
      layers_defined: 0,
      kpis_defined: 0,
      checks: [{
        id: "INPUT-001",
        status: "FAIL",
        detail: String(error?.message || error),
      }],
      failed_checks: ["INPUT-001"],
      scope_note: "Structural validation did not complete; no operational or release status is implied.",
    };
  }

  const report = {
    schema_version: 1,
    validator: "QQQ-INTELLIGENCE-GOVERNANCE-VALIDATOR",
    generated_at_utc: new Date().toISOString(),
    status: result.passed ? "PASS" : "FAIL",
    release_authorization: false,
    ...result,
  };

  const artifactDir = resolve(process.env.ARTIFACT_DIR || "artifacts/autopilot-factory");
  const reportPath = resolve(artifactDir, "governance-validation.json");
  mkdirSync(dirname(reportPath), { recursive: true });
  writeFileSync(reportPath, JSON.stringify(report, null, 2) + "\n");
  process.stdout.write(JSON.stringify(report, null, 2) + "\n");
  if (!result.passed) process.exitCode = 1;
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname)) {
  main();
}
