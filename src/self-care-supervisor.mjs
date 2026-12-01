/**
 * QQQ Self-Care Supervisor.
 * Pure policy evaluation; it recommends care actions but never mutates systems.
 */
const COMPONENT_STATES = new Set(["HEALTHY", "DEGRADED", "FAILED", "UNKNOWN"]);
const DEPENDENCY_STATES = new Set(["AVAILABLE", "UNAVAILABLE", "NOT_CONNECTED", "UNKNOWN"]);
const VULNERABILITY_STATES = new Set(["NONE", "LOW", "MEDIUM", "HIGH", "CRITICAL", "UNKNOWN"]);

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function parseUtc(value) {
  if (typeof value !== "string") return null;
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?Z$/);
  if (!match) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const parts = [date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate(),
    date.getUTCHours(), date.getUTCMinutes(), date.getUTCSeconds()];
  if (parts.some((part, index) => part !== Number(match[index + 1]))) return null;
  return date.getTime();
}

function assessTime(timestamp, nowMs, maxAge, futureSkew) {
  const value = parseUtc(timestamp);
  if (value === null) return { state: "UNKNOWN", ageSeconds: null };
  const ageSeconds = Math.floor((nowMs - value) / 1000);
  if (ageSeconds < -futureSkew) return { state: "INVALID_FUTURE_TIME", ageSeconds };
  if (ageSeconds > maxAge) return { state: "STALE", ageSeconds };
  return { state: "FRESH", ageSeconds: Math.max(0, ageSeconds) };
}

function assessComponent(component, policy, nowMs) {
  const id = typeof component?.id === "string" ? component.id : "unnamed-component";
  const required = component?.required !== false;
  const actions = [];
  const issues = [];
  if (!isRecord(component) || !COMPONENT_STATES.has(component.status)) {
    return { id, required, status: "UNKNOWN", reason: "Missing or invalid component status.",
      ageSeconds: null, actions: ["COLLECT_EVIDENCE"], issues: ["COMPONENT_STATUS_UNKNOWN"] };
  }
  const time = assessTime(component.observedAtUtc, nowMs, policy.maxObservationAgeSeconds, policy.futureClockSkewSeconds);
  if (time.state === "UNKNOWN") {
    return { id, required, status: "UNKNOWN", reason: "Valid observation timestamp is required.",
      ageSeconds: null, actions: ["COLLECT_EVIDENCE"], issues: ["OBSERVATION_TIMESTAMP_MISSING_OR_INVALID"] };
  }
  if (time.state === "INVALID_FUTURE_TIME") {
    return { id, required, status: "INVALID", reason: "Observation timestamp is too far in the future.",
      ageSeconds: time.ageSeconds, actions: ["QUARANTINE_OBSERVATION", "REQUEST_INDEPENDENT_REVIEW"],
      issues: ["OBSERVATION_TIMESTAMP_IN_FUTURE"] };
  }
  if (time.state === "STALE") {
    return { id, required, status: "STALE", reason: "Observation exceeded the freshness window.",
      ageSeconds: time.ageSeconds, actions: ["REFRESH_READ_ONLY_OBSERVATION"], issues: ["OBSERVATION_STALE"] };
  }
  if (component.status === "FAILED") {
    issues.push("COMPONENT_FAILED");
    if (component.retrySafe === true && Number.isInteger(component.retryCount ?? 0) &&
        (component.retryCount ?? 0) < policy.maxReadOnlyRetries) {
      actions.push("RETRY_IDEMPOTENT_READ_ONLY_CHECK");
    } else actions.push("ESCALATE_TO_OWNER");
    return { id, required, status: "FAILED", reason: "Component reports failure.",
      ageSeconds: time.ageSeconds, actions, issues };
  }
  if (component.status === "DEGRADED") {
    return { id, required, status: "DEGRADED", reason: "Component is available with reduced health.",
      ageSeconds: time.ageSeconds, actions: ["RUN_READ_ONLY_DIAGNOSTIC"], issues: ["COMPONENT_DEGRADED"] };
  }
  return { id, required, status: "HEALTHY", reason: "Fresh component observation reports healthy.",
    ageSeconds: time.ageSeconds, actions, issues };
}

function assessDependency(dependency, policy, nowMs) {
  const id = typeof dependency?.id === "string" ? dependency.id : "unnamed-dependency";
  const required = dependency?.required !== false;
  if (!isRecord(dependency) || !DEPENDENCY_STATES.has(dependency.status)) {
    return { id, required, status: "UNKNOWN", reason: "Missing or invalid dependency status.",
      actions: ["COLLECT_EVIDENCE"], issues: ["DEPENDENCY_STATUS_UNKNOWN"] };
  }
  if (dependency.status === "NOT_CONNECTED") {
    return {
      id, required, status: required ? "UNKNOWN" : "NOT_CONNECTED",
      reason: required ? "Required dependency is not connected." : "Optional dependency is intentionally not connected.",
      actions: required ? ["REVIEW_INTEGRATION_REQUIREMENT"] : [], issues: required ? ["REQUIRED_DEPENDENCY_NOT_CONNECTED"] : []
    };
  }
  const time = assessTime(dependency.lastVerifiedAtUtc, nowMs, policy.maxDependencyAgeSeconds, policy.futureClockSkewSeconds);
  if (time.state === "UNKNOWN") {
    return { id, required, status: "UNKNOWN", reason: "Dependency verification timestamp is missing or invalid.",
      ageSeconds: null, actions: ["REFRESH_READ_ONLY_OBSERVATION"], issues: ["DEPENDENCY_VERIFICATION_MISSING"] };
  }
  if (time.state === "INVALID_FUTURE_TIME") {
    return { id, required, status: "INVALID", reason: "Dependency verification timestamp is in the future.",
      ageSeconds: time.ageSeconds, actions: ["QUARANTINE_OBSERVATION", "REQUEST_INDEPENDENT_REVIEW"],
      issues: ["DEPENDENCY_TIMESTAMP_INVALID"] };
  }
  if (time.state === "STALE") {
    return { id, required, status: "STALE", reason: "Dependency verification is stale.",
      ageSeconds: time.ageSeconds, actions: ["REFRESH_READ_ONLY_OBSERVATION"], issues: ["DEPENDENCY_VERIFICATION_STALE"] };
  }
  const vulnerability = dependency.vulnerabilityStatus ?? "UNKNOWN";
  if (!VULNERABILITY_STATES.has(vulnerability)) {
    return { id, required, status: "INVALID", reason: "Invalid vulnerability status.",
      ageSeconds: time.ageSeconds, actions: ["REQUEST_SECURITY_REVIEW"], issues: ["VULNERABILITY_STATE_INVALID"] };
  }
  if (vulnerability === "HIGH" || vulnerability === "CRITICAL") {
    return { id, required, status: "SECURITY_HOLD", reason: "High or critical security finding requires review.",
      ageSeconds: time.ageSeconds, actions: ["SECURITY_HOLD", "REQUEST_SECURITY_REVIEW"], issues: ["DEPENDENCY_SECURITY_FINDING"] };
  }
  if (dependency.status === "UNAVAILABLE") {
    return { id, required, status: "UNAVAILABLE", reason: "Dependency is reported unavailable.",
      ageSeconds: time.ageSeconds, actions: ["RUN_READ_ONLY_DIAGNOSTIC", "ESCALATE_TO_OWNER"], issues: ["DEPENDENCY_UNAVAILABLE"] };
  }
  if (dependency.updateAvailable === true) {
    return { id, required, status: "UPDATE_AVAILABLE", reason: "Update is reported; prepare an isolated proposal and rerun exact-head tests.",
      ageSeconds: time.ageSeconds, actions: ["PREPARE_DEPENDENCY_UPDATE_PR"], issues: ["DEPENDENCY_UPDATE_AVAILABLE"] };
  }
  if (vulnerability === "UNKNOWN") {
    return { id, required, status: "SECURITY_REVIEW_REQUIRED", reason: "Availability is known but vulnerability status has not been verified.",
      ageSeconds: time.ageSeconds, actions: ["REQUEST_SECURITY_REVIEW"], issues: ["VULNERABILITY_STATUS_UNKNOWN"] };
  }
  return { id, required, status: "HEALTHY", reason: "Dependency is available with a fresh verification record.",
    ageSeconds: time.ageSeconds, actions: [], issues: [] };
}

function assessLearning(proposal, policy) {
  const id = typeof proposal?.id === "string" ? proposal.id : "unnamed-learning-proposal";
  if (!isRecord(proposal)) {
    return { id, status: "HOLD", eligibleForReview: false, modelPromotionAuthorized: false,
      issues: ["LEARNING_PROPOSAL_INVALID"] };
  }
  const issues = [];
  const evidence = Array.isArray(proposal.evidenceReferences)
    ? proposal.evidenceReferences.filter((item) => typeof item === "string" && item.trim()) : [];
  const validValues = Number.isFinite(proposal.baselineValue) &&
    Number.isFinite(proposal.observedValue) && ["HIGHER", "LOWER"].includes(proposal.direction);
  if (!validValues) issues.push("BASELINE_OR_OBSERVED_VALUE_INVALID");
  if (!Number.isInteger(proposal.sampleSize) || proposal.sampleSize < policy.minimumLearningSampleSize) {
    issues.push("LEARNING_SAMPLE_TOO_SMALL");
  }
  if (proposal.reproducible !== true) issues.push("REPRODUCIBILITY_NOT_VERIFIED");
  if (proposal.independentReview !== "PASS") issues.push("INDEPENDENT_REVIEW_NOT_PASSED");
  if (!evidence.length) issues.push("LEARNING_EVIDENCE_MISSING");
  if (typeof proposal.baselineVersion !== "string" || !proposal.baselineVersion.trim() ||
      typeof proposal.candidateVersion !== "string" || !proposal.candidateVersion.trim()) {
    issues.push("VERSION_LINEAGE_MISSING");
  }
  const improvement = validValues
    ? (proposal.direction === "HIGHER" ? proposal.observedValue - proposal.baselineValue
      : proposal.baselineValue - proposal.observedValue) : null;
  if (improvement !== null && improvement < policy.minimumLearningImprovement) {
    issues.push("MINIMUM_IMPROVEMENT_NOT_MET");
  }
  const eligible = issues.length === 0;
  return {
    id, status: eligible ? "ELIGIBLE_FOR_REVIEW" : "HOLD", eligibleForReview: eligible,
    improvement, baselineVersion: proposal.baselineVersion ?? null,
    candidateVersion: proposal.candidateVersion ?? null, evidenceReferences: evidence,
    modelPromotionAuthorized: false, issues
  };
}

/** Evaluate a snapshot and return a care plan. This function executes no actions. */
export function evaluateSelfCare(snapshot, options = {}) {
  if (!isRecord(snapshot)) throw new TypeError("snapshot must be an object");
  const policy = {
    maxObservationAgeSeconds: options.maxObservationAgeSeconds ?? 86400,
    maxDependencyAgeSeconds: options.maxDependencyAgeSeconds ?? 604800,
    futureClockSkewSeconds: options.futureClockSkewSeconds ?? 300,
    maxReadOnlyRetries: options.maxReadOnlyRetries ?? 1,
    minimumLearningSampleSize: options.minimumLearningSampleSize ?? 5,
    minimumLearningImprovement: options.minimumLearningImprovement ?? 0
  };
  for (const [key, value] of Object.entries(policy)) {
    if (!Number.isFinite(value) || value < 0) throw new RangeError(key + " must be non-negative and finite");
  }
  if (!Number.isInteger(policy.maxReadOnlyRetries) ||
      !Number.isInteger(policy.minimumLearningSampleSize) || policy.minimumLearningSampleSize < 1) {
    throw new RangeError("retry count and learning sample size must be valid integers");
  }
  const nowMs = options.now instanceof Date ? options.now.getTime()
    : (Number.isFinite(options.now) ? options.now : Date.now());
  if (!Number.isFinite(nowMs)) throw new TypeError("now must be a valid timestamp");
  if (!Array.isArray(snapshot.components) || !Array.isArray(snapshot.dependencies)) {
    throw new TypeError("snapshot.components and snapshot.dependencies must be arrays");
  }
  const componentIds = snapshot.components.map((item) => item?.id).filter((id) => typeof id === "string");
  const dependencyIds = snapshot.dependencies.map((item) => item?.id).filter((id) => typeof id === "string");
  if (new Set(componentIds).size !== componentIds.length) throw new Error("component IDs must be unique");
  if (new Set(dependencyIds).size !== dependencyIds.length) throw new Error("dependency IDs must be unique");

  const components = snapshot.components.map((item) => assessComponent(item, policy, nowMs));
  const dependencies = snapshot.dependencies.map((item) => assessDependency(item, policy, nowMs));
  const learning = (Array.isArray(snapshot.learningProposals) ? snapshot.learningProposals : [])
    .map((item) => assessLearning(item, policy));
  const requiredComponentProblems = components.filter((item) => item.required && item.status !== "HEALTHY");
  const requiredDependencyProblems = dependencies.filter((item) => item.required &&
    !["HEALTHY", "UPDATE_AVAILABLE", "SECURITY_REVIEW_REQUIRED"].includes(item.status));
  const criticalHold = [
    ...components.filter((item) => item.required && ["FAILED", "INVALID"].includes(item.status)),
    ...dependencies.filter((item) => item.required && ["SECURITY_HOLD", "UNAVAILABLE", "INVALID"].includes(item.status))
  ].length > 0;
  const optionalIssues = [
    ...components.filter((item) => !item.required && item.status !== "HEALTHY"),
    ...dependencies.filter((item) => !item.required && !["HEALTHY", "NOT_CONNECTED"].includes(item.status))
  ];
  const status = criticalHold || requiredComponentProblems.length > 0 || requiredDependencyProblems.length > 0
    ? "HOLD"
    : optionalIssues.length > 0 ||
      dependencies.some((item) => ["UPDATE_AVAILABLE", "SECURITY_REVIEW_REQUIRED"].includes(item.status)) ||
      learning.some((item) => item.status === "ELIGIBLE_FOR_REVIEW")
      ? "DEGRADED" : "HEALTHY";
  const recommendedActions = [...new Set([
    ...components.flatMap((item) => item.actions),
    ...dependencies.flatMap((item) => item.actions),
    ...learning.filter((item) => item.eligibleForReview).map(() => "REQUEST_INDEPENDENT_REVIEW"),
    "GENERATE_EVIDENCE_REPORT"
  ])];

  return {
    schemaVersion: "1.0",
    supervisor: "QQQ-SELF-CARE-SUPERVISOR",
    supervisorVersion: "1.0.0",
    evaluatedAtUtc: new Date(nowMs).toISOString(),
    sourceCommit: typeof snapshot.sourceCommit === "string" ? snapshot.sourceCommit : null,
    runId: typeof snapshot.runId === "string" ? snapshot.runId : null,
    status, executionMode: "READ_ONLY_EVALUATION", actionsExecuted: [],
    autoMutationEnabled: false, autoPromotionEnabled: false, productionDeploymentAuthorized: false,
    components, dependencies, learningProposals: learning,
    summary: {
      componentsChecked: components.length, dependenciesChecked: dependencies.length,
      learningProposalsChecked: learning.length,
      requiredComponentProblems: requiredComponentProblems.length,
      requiredDependencyProblems: requiredDependencyProblems.length,
      optionalIssues: optionalIssues.length
    },
    recommendedActions,
    forbiddenActions: [
      "CHANGE_PERMISSIONS", "MODIFY_POLICY", "MUTATE_SOURCE_IN_PLACE",
      "UPDATE_DEPENDENCY_IN_PLACE", "PROMOTE_MODEL", "MERGE_PULL_REQUEST",
      "PRODUCTION_DEPLOY", "DELETE_DATA", "DISABLE_SECURITY_CONTROL"
    ],
    governance: {
      missingOrStaleRequiredEvidenceFailsClosed: true,
      updatesRequireIsolatedBranchAndExactHeadTests: true,
      modelPromotionRequiresIndependentReview: true,
      highImpactChangesRequireHumanApproval: true
    }
  };
}
