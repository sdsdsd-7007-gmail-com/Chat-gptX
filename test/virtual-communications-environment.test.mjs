import test from "node:test";
import assert from "node:assert/strict";
import {
  VirtualCommunicationsEnvironment,
  evaluateThreatSignal,
  runDefensiveThreatAutopilot
} from "../src/virtual-communications-environment.mjs";

const fixedNow = () => new Date("2026-12-01T10:00:00.000Z");

function makeEnvironment(overrides = {}) {
  return new VirtualCommunicationsEnvironment({
    now: fixedNow,
    policy: {
      allowedPeers: ["audit-ledger", "security-monitor", "telemetry-relay", "operations-console"],
      allowedChannels: ["telemetry", "alerts", "audit", "sync"],
      ...overrides
    }
  });
}

test("dispatch produces a virtual-only envelope with a chained integrity digest", () => {
  const environment = makeEnvironment();
  const envelope = environment.dispatch({
    to: "audit-ledger",
    channel: "audit",
    payload: { action: "TEST_EVENT", count: 1 }
  });
  assert.equal(envelope.mode, "SIMULATION_ONLY");
  assert.equal(envelope.externalDelivery, false);
  assert.equal(envelope.sequence, 1);
  assert.equal(envelope.previousDigest, "GENESIS");
  assert.match(envelope.digest, /^[a-f0-9]{64}$/);
  assert.equal(environment.getEvidence().networkEgressAllowed, false);
});

test("unknown peers and channels are rejected before queue mutation", () => {
  const environment = makeEnvironment();
  assert.throws(() => environment.dispatch({
    to: "untrusted-peer",
    channel: "alerts",
    payload: {}
  }), { code: "PEER_NOT_ALLOWLISTED" });
  assert.throws(() => environment.dispatch({
    to: "security-monitor",
    channel: "unapproved",
    payload: {}
  }), { code: "CHANNEL_NOT_ALLOWLISTED" });
  assert.equal(environment.size, 0);
});

test("secret fields and bearer values are redacted before evidence recording", () => {
  const environment = makeEnvironment();
  const envelope = environment.dispatch({
    to: "audit-ledger",
    channel: "audit",
    payload: {
      accessToken: "do-not-store-this",
      note: "Authorization: Bearer abc.def.ghi",
      label: "password=hunter2"
    }
  });
  assert.equal(envelope.payload.accessToken, "[REDACTED]");
  assert.equal(envelope.payload.note, "Authorization: Bearer [REDACTED]");
  assert.equal(envelope.payload.label, "password=[REDACTED]");
  assert.doesNotMatch(JSON.stringify(envelope), /do-not-store-this|abc\.def\.ghi|hunter2/);
});

test("external network transport is always denied", () => {
  const environment = makeEnvironment();
  assert.throws(
    () => environment.sendExternal("https://example.invalid"),
    { code: "EXTERNAL_TRANSPORT_DISABLED" }
  );
  assert.equal(environment.size, 0);
});

test("parallel virtual fan-out is bounded and preserves caller result order", async () => {
  const environment = makeEnvironment({ maxParallelDispatch: 3 });
  const result = await environment.dispatchParallel([
    { to: "audit-ledger", channel: "audit", payload: { order: 1 } },
    { to: "security-monitor", channel: "alerts", payload: { order: 2 } },
    { to: "telemetry-relay", channel: "telemetry", payload: { order: 3 } }
  ]);
  assert.deepEqual(result.map((item) => item.payload.order), [1, 2, 3]);
  assert.deepEqual(result.map((item) => item.sequence), [1, 2, 3]);
  await assert.rejects(
    environment.dispatchParallel(Array.from({ length: 4 }, () => ({
      to: "audit-ledger", channel: "audit", payload: {}
    }))),
    { code: "PARALLEL_LIMIT_EXCEEDED" }
  );
});

test("synchronization sorts and commits a complete sequence atomically", () => {
  const environment = makeEnvironment();
  const result = environment.synchronize({
    groupId: "sync-cycle-01",
    messages: [
      { syncSequence: 2, to: "telemetry-relay", channel: "sync", payload: { value: "second" } },
      { syncSequence: 1, to: "audit-ledger", channel: "sync", payload: { value: "first" } }
    ]
  });
  assert.equal(result.ordered, true);
  assert.equal(result.committedAtomically, true);
  assert.deepEqual(result.envelopes.map((item) => item.payload.value), ["first", "second"]);
  assert.ok(result.envelopes.every((item) => item.correlationId === "sync-cycle-01"));
});

test("synchronization rejects sequence gaps without partial delivery", () => {
  const environment = makeEnvironment();
  assert.throws(() => environment.synchronize({
    groupId: "sync-cycle-02",
    messages: [
      { syncSequence: 1, to: "audit-ledger", channel: "sync", payload: {} },
      { syncSequence: 3, to: "telemetry-relay", channel: "sync", payload: {} }
    ]
  }), { code: "SYNC_SEQUENCE_GAP" });
  assert.equal(environment.size, 0);
});

test("parallel and sync batches preflight all recipients before committing any message", async () => {
  const environment = makeEnvironment();
  await assert.rejects(environment.dispatchParallel([
    { to: "audit-ledger", channel: "audit", payload: { valid: true } },
    { to: "not-approved", channel: "audit", payload: { valid: false } }
  ]), { code: "PEER_NOT_ALLOWLISTED" });
  assert.equal(environment.size, 0);
  assert.throws(() => environment.synchronize({
    groupId: "sync-cycle-03",
    messages: [
      { syncSequence: 1, to: "audit-ledger", channel: "sync", payload: {} },
      { syncSequence: 2, to: "not-approved", channel: "sync", payload: {} }
    ]
  }), { code: "PEER_NOT_ALLOWLISTED" });
  assert.equal(environment.size, 0);
});

test("queue bounds and idempotency protect the in-memory communication plane", () => {
  const environment = makeEnvironment({ maxQueueItems: 1 });
  environment.dispatch({
    to: "audit-ledger", channel: "audit",
    idempotencyKey: "once-only-001", payload: {}
  });
  assert.throws(() => environment.dispatch({
    to: "audit-ledger", channel: "audit",
    idempotencyKey: "once-only-001", payload: {}
  }), { code: "QUEUE_LIMIT_REACHED" });
  assert.equal(environment.size, 1);
  const secondEnvironment = makeEnvironment();
  secondEnvironment.dispatch({
    to: "audit-ledger", channel: "audit",
    idempotencyKey: "once-only-002", payload: {}
  });
  assert.throws(() => secondEnvironment.dispatch({
    to: "audit-ledger", channel: "audit",
    idempotencyKey: "once-only-002", payload: {}
  }), { code: "DUPLICATE_IDEMPOTENCY_KEY" });
});

test("critical threat signals trigger a defensive hold and virtual alert only", () => {
  const environment = makeEnvironment();
  const result = runDefensiveThreatAutopilot({
    eventId: "threat-1001",
    eventType: "SUSPICIOUS_AUTHENTICATION_PATTERN",
    severity: "CRITICAL",
    observedAtUtc: "2026-12-01T09:59:00Z"
  }, { environment });

  assert.equal(result.status, "SECURITY_HOLD");
  assert.equal(result.alertRoute, "VIRTUAL_ONLY");
  assert.equal(result.realSystemContainmentApplied, false);
  assert.equal(result.productionChangesAuthorized, false);
  assert.equal(result.offensiveActionsEnabled, false);
  assert.deepEqual(result.actionsExecuted, []);
  assert.deepEqual(result.externalTargetsContacted, []);
  const alert = environment.getEvidence().messages[0];
  assert.equal(alert.to, "security-monitor");
  assert.equal(alert.externalDelivery, false);
  assert.equal(alert.payload.severity, "CRITICAL");
});

test("medium, low and unknown severities are not falsely marked as confirmed attacks", () => {
  assert.equal(evaluateThreatSignal({
    eventId: "threat-1002", eventType: "ANOMALOUS_SIGNAL", severity: "MEDIUM"
  }).status, "REVIEW_REQUIRED");
  assert.equal(evaluateThreatSignal({
    eventId: "threat-1003", eventType: "ANOMALOUS_SIGNAL", severity: "LOW"
  }).status, "OBSERVE");
  assert.equal(evaluateThreatSignal({
    eventId: "threat-1004", eventType: "UNCLASSIFIED_SIGNAL", severity: "UNSET"
  }).status, "SECURITY_REVIEW_REQUIRED");
});

test("unsafe transport policy cannot be enabled by caller configuration", () => {
  assert.throws(() => makeEnvironment({ allowNetworkEgress: true }), {
    code: "UNSAFE_TRANSPORT_POLICY"
  });
  assert.throws(() => makeEnvironment({ externalTransportEnabled: true }), {
    code: "UNSAFE_TRANSPORT_POLICY"
  });
});
