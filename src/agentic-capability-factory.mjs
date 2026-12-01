const ID_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,95}$/;
const CAPABILITY_CATALOG = Object.freeze([
  { id: "virtual-communications", status: "IMPLEMENTED", module: "src/virtual-communications-environment.mjs", tags: ["messages", "communications", "parallel", "sync"] },
  { id: "defensive-threat-triage", status: "IMPLEMENTED", module: "src/virtual-communications-environment.mjs", tags: ["defense", "threat", "security-alert", "incident-triage"] },
  { id: "repository-self-care", status: "IMPLEMENTED", module: "src/self-care-supervisor.mjs", tags: ["self-care", "dependencies", "repository-health", "drift"] },
  { id: "strategic-data-intelligence", status: "IMPLEMENTED", module: "src/strategic-data-intelligence.mjs", tags: ["data", "analytics", "kpi", "data-quality", "data-culture"] },
  { id: "expert-decision-support", status: "IMPLEMENTED", module: "src/strategic-data-intelligence.mjs", tags: ["decision", "scenario", "prioritization", "recommendation"] },
  { id: "knowledge-evidence-records", status: "IMPLEMENTED", module: "src/strategic-data-intelligence.mjs", tags: ["knowledge", "evidence", "learning", "provenance"] }
]);
const FORBIDDEN_CAPABILITIES = new Set([
  "arbitrary-code-execution",
  "credential-acquisition",
  "unrestricted-network-egress",
  "production-self-deployment",
  "autonomous-permission-escalation",
  "offensive-security",
  "unreviewed-model-promotion",
  "unbounded-recursion"
]);

function fail(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

function safeId(value, field) {
  if (typeof value !== "string" || !ID_PATTERN.test(value)) {
    throw fail("INVALID_IDENTIFIER", field + " must be a bounded safe identifier.");
  }
  return value;
}

function cleanText(value, field, maximum = 2000) {
  if (typeof value !== "string" || !value.trim() || value.length > maximum) {
    throw fail("INVALID_TEXT", field + " must be a bounded non-empty string.");
  }
  return value.trim();
}

function normalizeTags(tags) {
  if (!Array.isArray(tags) || tags.length === 0 || tags.length > 32) {
    throw fail("TASK_TAGS_REQUIRED", "Provide 1 to 32 capability tags.");
  }
  return [...new Set(tags.map((tag) => cleanText(tag, "tag", 48).toLowerCase()))];
}

export function listCapabilities() {
  return CAPABILITY_CATALOG.map((item) => Object.freeze({ ...item, tags: Object.freeze([...item.tags]) }));
}

/** Deterministic task router. It plans only; it never executes handlers or opens connectors. */
export function routeTask(task, options = {}) {
  if (!task || typeof task !== "object" || Array.isArray(task)) throw new TypeError("task must be an object.");
  const taskId = safeId(task.taskId, "taskId");
  const title = cleanText(task.title, "title", 200);
  const tags = normalizeTags(task.tags);
  const catalog = options.catalog ?? CAPABILITY_CATALOG;
  const matched = catalog.filter((capability) =>
    capability.tags.some((tag) => tags.includes(tag))
  );
  const missingTags = tags.filter((tag) =>
    !matched.some((capability) => capability.tags.includes(tag))
  );
  const allImplemented = matched.length > 0 &&
    matched.every((capability) => capability.status === "IMPLEMENTED");
  return Object.freeze({
    taskId,
    title,
    status: allImplemented && missingTags.length === 0 ? "READY_FOR_GOVERNED_PLAN" : "NEW_CAPABILITY_REQUIRED",
    matchedCapabilities: Object.freeze(matched.map((capability) => capability.id)),
    missingTags: Object.freeze(missingTags),
    recommendedNextStep: allImplemented && missingTags.length === 0
      ? "CREATE_BOUNDED_TASK_PLAN"
      : "DRAFT_NEW_SUBSYSTEM_BLUEPRINT",
    executionAuthorized: false,
    externalActionsAuthorized: false
  });
}

/**
 * Creates a versioned design blueprint for a missing capability.
 * It does not generate executable source code, create files, run tests or deploy anything.
 */
export function buildSubsystemBlueprint(request) {
  if (!request || typeof request !== "object" || Array.isArray(request)) {
    throw new TypeError("request must be an object.");
  }
  const capabilityId = safeId(request.capabilityId, "capabilityId");
  const title = cleanText(request.title, "title", 200);
  const mission = cleanText(request.mission, "mission", 4000);
  const owner = safeId(request.owner, "owner");
  const tags = normalizeTags(request.tags);
  if (FORBIDDEN_CAPABILITIES.has(capabilityId) || tags.some((tag) => FORBIDDEN_CAPABILITIES.has(tag))) {
    throw fail("CAPABILITY_FORBIDDEN", "The requested subsystem includes a forbidden capability.");
  }
  if (CAPABILITY_CATALOG.some((capability) => capability.id === capabilityId)) {
    throw fail("CAPABILITY_ALREADY_REGISTERED", "This capability is already represented in the catalog; extend it through a reviewed change.");
  }
  const declaredDependencies = Array.isArray(request.dependencies)
    ? request.dependencies.map((item) => safeId(item, "dependency"))
    : [];
  return Object.freeze({
    blueprintId: "blueprint-" + capabilityId,
    version: "0.1.0-proposed",
    status: "PROPOSED_FOR_REVIEW",
    title,
    capabilityId,
    mission,
    owner,
    tags: Object.freeze(tags),
    dependencies: Object.freeze(declaredDependencies),
    architecture: Object.freeze([
      "INTAKE_AND_REQUIREMENTS",
      "DATA_AND_EVIDENCE_CONTRACT",
      "POLICY_AND_THREAT_BOUNDARY",
      "SPECIALIST_LOGIC",
      "OBSERVABILITY_AND_KPI",
      "REGRESSION_AND_EVALUATION_SUITE",
      "INDEPENDENT_REVIEW_ADAPTER"
    ]),
    lifecycle: Object.freeze([
      "DISCOVER_REQUIREMENTS",
      "DEFINE_VERSIONED_CONTRACTS",
      "MODEL_DATA_PRIVACY_AND_THREATS",
      "BUILD_IN_ISOLATED_BRANCH",
      "RUN_UNIT_AND_REGRESSION_TESTS",
      "RUN_INTEGRATION_AND_FAILURE_TESTS",
      "INDEPENDENT_SECURITY_AND_QUALITY_REVIEW",
      "STAGING_ACCEPTANCE",
      "HUMAN_RELEASE_APPROVAL"
    ]),
    acceptanceRequirements: Object.freeze([
      "OWNER_AND_REVIEWER_IDENTIFIED",
      "INPUT_OUTPUT_SCHEMAS_VERSIONED",
      "EVIDENCE_PROVENANCE_AND_RETENTION_DEFINED",
      "LEAST_PRIVILEGE_AND_NETWORK_POLICY_DEFINED",
      "KPI_BASELINE_AND_TARGET_DEFINED",
      "POSITIVE_NEGATIVE_AND_ABUSE_CASES_TESTED",
      "ROLLBACK_AND_RECOVERY_DOCUMENTED"
    ]),
    permissions: Object.freeze({
      sourceMutation: false,
      networkEgress: false,
      productionAccess: false,
      secretsAccess: false,
      merge: false,
      deployment: false
    }),
    sourceCodeGenerated: false,
    testsExecuted: false,
    externalActionsAuthorized: false,
    executionAuthorized: false,
    productionDeploymentAuthorized: false
  });
}

/** Creates a bounded execution proposal for implemented capabilities; still no actions are run. */
export function createTaskAutopilotPlan(task, options = {}) {
  const routing = routeTask(task, options);
  if (routing.status !== "READY_FOR_GOVERNED_PLAN") {
    return Object.freeze({
      ...routing,
      plan: Object.freeze([]),
      status: "BLUEPRINT_REQUIRED",
      executionAuthorized: false
    });
  }
  const stages = [
    "VALIDATE_TASK_AND_SCOPE",
    "COLLECT_AND_VERIFY_REQUIRED_EVIDENCE",
    "CHECK_POLICY_IDENTITY_AND_PERMISSIONS",
    "DELEGATE_TO_MATCHED_SPECIALISTS",
    "EVALUATE_OUTPUTS_AND_COUNTEREVIDENCE",
    "GENERATE_DECISION_AND_KPI_REPORT",
    "REQUEST_OWNER_REVIEW"
  ];
  const maxSteps = options.maxSteps ?? 12;
  if (!Number.isInteger(maxSteps) || maxSteps < stages.length || maxSteps > 32) {
    throw fail("INVALID_PLAN_BOUND", "maxSteps must be between 7 and 32.");
  }
  return Object.freeze({
    taskId: routing.taskId,
    status: "PLAN_READY_FOR_REVIEW",
    matchedCapabilities: routing.matchedCapabilities,
    plan: Object.freeze(stages.map((stage, index) => Object.freeze({
      sequence: index + 1,
      stage,
      state: "NOT_RUN"
    }))),
    maxSteps,
    maxRetries: 1,
    retriesAllowedOnlyForExplicitlyIdempotentReadOnlyChecks: true,
    sourceCodeGenerationAuthorized: false,
    executionAuthorized: false,
    externalActionsAuthorized: false,
    productionDeploymentAuthorized: false,
    humanReviewRequired: true
  });
}
