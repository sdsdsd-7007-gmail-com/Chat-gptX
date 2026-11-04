import test from "node:test";
import assert from "node:assert/strict";
import { preflightProductionAdapters } from "../src/sin/production-adapter-preflight.mjs";

const methods = {
  identityProvider: ["getPrincipal"],
  keyManagement: ["getKeyMetadata", "sign", "verify"],
  trustedClock: ["now"],
  nonceStore: ["consume"],
  immutableBackup: ["getObjectVersion", "readObject", "verifyRetention"],
  wormAudit: ["append", "verifyRetention"],
  timestampAuthority: ["stamp", "verify"],
};

function fixture(overrides = {}) {
  const adapters = {};
  for (const [name, names] of Object.entries(methods)) {
    adapters[name] = {
      providerId: name + ".staging",
      environment: "staging",
      version: "test-1",
      healthCheck: async () => ({ ok: true }),
      ...Object.fromEntries(names.map(method => [method, async () => ({ ok: true })])),
      ...(name === "nonceStore" ? { atomicConsume: true } : {}),
      ...(["immutableBackup", "wormAudit"].includes(name) ? { retentionLockEnforced: true } : {}),
    };
  }
  return { ...adapters, ...overrides };
}

test("all explicitly attested staging adapters pass preflight without granting release", async () => {
  const result = await preflightProductionAdapters(fixture());
  assert.equal(result.ready, true);
  assert.equal(result.releaseAllowed, false);
  assert.equal(result.reason, "ADAPTERS_HEALTHY_STAGING_DRILLS_STILL_REQUIRED");
});

test("missing identity, HSM, clock, replay, backup, WORM or timestamp methods fail closed", async () => {
  for (const name of Object.keys(methods)) {
    const broken = fixture();
    broken[name] = undefined;
    const result = await preflightProductionAdapters(broken);
    assert.equal(result.ready, false, name);
    assert.equal(result.releaseAllowed, false, name);
  }
});

test("each required method is checked independently on otherwise valid adapters", async () => {
  for (const [name, requiredMethods] of Object.entries(methods)) {
    for (const method of requiredMethods) {
      const adapters = fixture();
      delete adapters[name][method];
      const result = await preflightProductionAdapters(adapters);
      assert.equal(result.ready, false, `${name}.${method}`);
      assert.equal(result.releaseAllowed, false, `${name}.${method}`);
      assert.ok(result.checks.find(check => check.adapter === name).missingMethods.includes(method));
    }
  }
});

test("a provider health check that never settles fails closed at its deadline", async () => {
  const adapters = fixture();
  adapters.identityProvider.healthCheck = () => new Promise(() => {});
  const result = await preflightProductionAdapters(adapters);
  assert.equal(result.ready, false);
  assert.equal(result.releaseAllowed, false);
  assert.equal(result.checks.find(check => check.adapter === "identityProvider").health.reason, "HEALTH_CHECK_TIMEOUT");
});

test("nonce store must explicitly attest atomic consume semantics", async () => {
  const adapters = fixture();
  delete adapters.nonceStore.atomicConsume;
  const result = await preflightProductionAdapters(adapters);
  assert.equal(result.ready, false);
  assert.equal(result.checks.find(x => x.adapter === "nonceStore").atomicityAttested, false);
});

test("backup and WORM stores must attest enforced retention lock", async () => {
  const adapters = fixture();
  adapters.immutableBackup.retentionLockEnforced = false;
  const result = await preflightProductionAdapters(adapters);
  assert.equal(result.ready, false);
});

test("health-check exceptions and unhealthy responses fail closed", async () => {
  const adapters = fixture();
  adapters.keyManagement.healthCheck = async () => { throw new Error("offline"); };
  const result = await preflightProductionAdapters(adapters);
  assert.equal(result.ready, false);
  assert.equal(result.checks.find(x => x.adapter === "keyManagement").health.reason, "HEALTH_CHECK_ERROR");
});

test("production metadata is rejected by the staging-only preflight", async () => {
  const adapters = fixture();
  adapters.identityProvider.environment = "production";
  const result = await preflightProductionAdapters(adapters);
  assert.equal(result.ready, false);
});
