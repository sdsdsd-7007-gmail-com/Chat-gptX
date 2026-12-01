import test from "node:test";
import assert from "node:assert/strict";
import {
  listCapabilities,
  routeTask,
  buildSubsystemBlueprint,
  createTaskAutopilotPlan
} from "../src/agentic-capability-factory.mjs";

test("capability catalog contains the shared implemented engines", () => {
  const catalog = listCapabilities();
  assert.ok(catalog.some((item) => item.id === "strategic-data-intelligence" && item.status === "IMPLEMENTED"));
  assert.ok(catalog.some((item) => item.id === "virtual-communications" && item.status === "IMPLEMENTED"));
});

test("task router selects implemented specialists with explicit tag matches", () => {
  const result = routeTask({
    taskId: "task-001",
    title: "Analyze data and KPIs",
    tags: ["data", "analytics", "kpi"]
  });
  assert.equal(result.status, "READY_FOR_GOVERNED_PLAN");
  assert.ok(result.matchedCapabilities.includes("strategic-data-intelligence"));
  assert.equal(result.executionAuthorized, false);
});

test("missing capabilities trigger a blueprint proposal", () => {
  const result = routeTask({
    taskId: "task-002",
    title: "Specialized geospatial forecasting",
    tags: ["geospatial", "forecasting"]
  });
  assert.equal(result.status, "NEW_CAPABILITY_REQUIRED");
  assert.ok(result.missingTags.includes("geospatial"));
  assert.equal(result.recommendedNextStep, "DRAFT_NEW_SUBSYSTEM_BLUEPRINT");
});

test("subsystem blueprint defines lifecycle, controls and acceptance without generating code", () => {
  const blueprint = buildSubsystemBlueprint({
    capabilityId: "geospatial-forecasting",
    title: "Geospatial Forecasting Specialist",
    mission: "Analyze governed geospatial datasets and propose forecast scenarios.",
    owner: "project-q-owner",
    tags: ["geospatial", "forecasting"],
    dependencies: ["strategic-data-intelligence"]
  });
  assert.equal(blueprint.status, "PROPOSED_FOR_REVIEW");
  assert.ok(blueprint.lifecycle.includes("INDEPENDENT_SECURITY_AND_QUALITY_REVIEW"));
  assert.equal(blueprint.sourceCodeGenerated, false);
  assert.equal(blueprint.executionAuthorized, false);
  assert.equal(blueprint.permissions.networkEgress, false);
  assert.equal(blueprint.productionDeploymentAuthorized, false);
});

test("existing capability cannot be duplicated under a new subsystem blueprint", () => {
  assert.throws(() => buildSubsystemBlueprint({
    capabilityId: "strategic-data-intelligence",
    title: "Duplicate data engine",
    mission: "Duplicate",
    owner: "project-q-owner",
    tags: ["data"]
  }), { code: "CAPABILITY_ALREADY_REGISTERED" });
});

test("forbidden capability classes fail closed", () => {
  assert.throws(() => buildSubsystemBlueprint({
    capabilityId: "new-automation",
    title: "Forbidden automation",
    mission: "Attempt to bypass controls.",
    owner: "project-q-owner",
    tags: ["unrestricted-network-egress"]
  }), { code: "CAPABILITY_FORBIDDEN" });
});

test("task autopilot creates an auditable plan, not executed actions", () => {
  const plan = createTaskAutopilotPlan({
    taskId: "task-003",
    title: "Review repository health",
    tags: ["self-care", "dependencies"]
  });
  assert.equal(plan.status, "PLAN_READY_FOR_REVIEW");
  assert.ok(plan.plan.length >= 7);
  assert.ok(plan.plan.every((step) => step.state === "NOT_RUN"));
  assert.equal(plan.executionAuthorized, false);
  assert.equal(plan.externalActionsAuthorized, false);
  assert.equal(plan.humanReviewRequired, true);
});

test("task autopilot stops at blueprint generation when a capability is missing", () => {
  const plan = createTaskAutopilotPlan({
    taskId: "task-004",
    title: "Build a novel specialist",
    tags: ["unknown-domain"]
  });
  assert.equal(plan.status, "BLUEPRINT_REQUIRED");
  assert.deepEqual(plan.plan, []);
  assert.equal(plan.executionAuthorized, false);
});
