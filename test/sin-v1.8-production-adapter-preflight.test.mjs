import test from "node:test";
import assert from "node:assert/strict";
import { preflightProductionAdapters } from "../src/sin/production-adapter-preflight.mjs";

const expectedRetentionPolicy = { approved: true, policyId: "SIN-STAGING-RETENTION-2026-01", nonceRetentionMs: 31536000000, maxOutboxLifetimeMs: 2592000000, maxClockSkewMs: 300000, maxFailoverUncertaintyMs: 172800000, safetyMarginMs: 86400000 };
const expectedCloudTrail = {
  trailArn: "arn:aws:cloudtrail:ap-south-1:111122223333:trail/SIN-ORG-STAGING",
  auditBucketName: "sin-audit-staging",
  homeRegion: "ap-south-1",
};

const expectedKeyPin = {
  keyArn: "arn:aws:kms:ap-south-1:111122223333:key/12345678-1234-1234-1234-123456789012",
  keyVersion: "sin-signing-v1",
  keySpec: "ECC_NIST_EDWARDS25519",
  keyUsage: "SIGN_VERIFY",
  signingAlgorithm: "ED25519_SHA_512",
  messageType: "RAW",
  keyPolicyDigest: "a".repeat(64),
};

async function runPreflight(adapters) {
  return preflightProductionAdapters(adapters, {
    keyManagement: expectedKeyPin,
    retentionPolicy: expectedRetentionPolicy,
    cloudTrail: expectedCloudTrail,
  });
}

const methods = {
  identityProvider: ["getPrincipal"],
  keyManagement: ["getKeyMetadata", "sign", "verify"],
  trustedClock: ["now"],
  nonceStore: ["getCurrentWriterEpoch", "transactAcceptance", "getAcceptanceOutbox", "markLedgerCommitted", "listAcceptanceRecords", "fenceAndDrainWriter", "suspendTtlCleanup", "verifyRetentionConfiguration"],
  cloudTrail: ["verifyOrganizationCoverage"],
  immutableBackup: ["getObjectVersion", "readObject", "verifyRetention"],
  wormAudit: ["appendOrGet", "verifyRetention", "listAcceptanceEvents"],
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
      ...(name === "keyManagement" ? {
        getKeyMetadata: async () => ({
          keyArn: "arn:aws:kms:ap-south-1:111122223333:key/12345678-1234-1234-1234-123456789012",
          keyVersion: "sin-signing-v1",
          keySpec: "ECC_NIST_EDWARDS25519",
          keyUsage: "SIGN_VERIFY",
          keyState: "Enabled",
          signingAlgorithm: "ED25519_SHA_512",
          messageType: "RAW",
          signingAlgorithms: ["ED25519_SHA_512"],
          keyPolicyDigest: "a".repeat(64),
        }),
      } : {}),
      ...(name === "nonceStore" ? {
        atomicConsume: true,
        atomicNonceOutbox: true,
        verifyRetentionConfiguration: async () => ({ valid: true, policyId: expectedRetentionPolicy.policyId, ttlDeletionDisabled: true }),
      } : {}),
      ...(name === "cloudTrail" ? {
        verifyOrganizationCoverage: async () => ({
          valid: true,
          trailArn: expectedCloudTrail.trailArn,
          homeRegion: expectedCloudTrail.homeRegion,
          auditBucketName: expectedCloudTrail.auditBucketName,
          organizationTrail: true,
          multiRegion: true,
          logging: true,
          coverageDigest: "b".repeat(64),
        }),
      } : {}),
      ...(["immutableBackup", "wormAudit"].includes(name) ? { retentionLockEnforced: true } : {}),
    };
  }
  return { ...adapters, ...overrides };
}

test("all explicitly attested staging adapters pass preflight without granting release", async () => {
  const result = await runPreflight(fixture());
  assert.equal(result.ready, true);
  assert.equal(result.releaseAllowed, false);
  assert.equal(result.reason, "ADAPTERS_HEALTHY_STAGING_DRILLS_STILL_REQUIRED");
});

test("missing identity, HSM, clock, replay, backup, WORM or timestamp methods fail closed", async () => {
  for (const name of Object.keys(methods)) {
    const broken = fixture();
    broken[name] = undefined;
    const result = await runPreflight(broken);
    assert.equal(result.ready, false, name);
    assert.equal(result.releaseAllowed, false, name);
  }
});

test("each required method is checked independently on otherwise valid adapters", async () => {
  for (const [name, requiredMethods] of Object.entries(methods)) {
    for (const method of requiredMethods) {
      const adapters = fixture();
      delete adapters[name][method];
      const result = await runPreflight(adapters);
      assert.equal(result.ready, false, `${name}.${method}`);
      assert.equal(result.releaseAllowed, false, `${name}.${method}`);
      assert.ok(result.checks.find(check => check.adapter === name).missingMethods.includes(method));
    }
  }
});

test("a provider health check that never settles fails closed at its deadline", async () => {
  const adapters = fixture();
  adapters.identityProvider.healthCheck = () => new Promise(() => {});
  const result = await runPreflight(adapters);
  assert.equal(result.ready, false);
  assert.equal(result.releaseAllowed, false);
  assert.equal(result.checks.find(check => check.adapter === "identityProvider").health.reason, "HEALTH_CHECK_TIMEOUT");
});

test("key-management metadata lookup that never settles fails closed", async () => {
  const adapters = fixture();
  adapters.keyManagement.getKeyMetadata = () => new Promise(() => {});
  const result = await runPreflight(adapters);
  assert.equal(result.ready, false);
  assert.equal(result.releaseAllowed, false);
  assert.equal(result.checks.find(check => check.adapter === "keyManagement").keyMetadata.reason, "KEY_METADATA_TIMEOUT");
});

test("key-management metadata must match the pinned Ed25519 signing key", async () => {
  const invalidMetadata = [
    { keyArn: "arn:aws:kms:ap-south-1:111122223333:key/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa" },
    { keyVersion: "sin-signing-v2" },
    { keySpec: "ECC_NIST_EDWARDS25519_OTHER" },
    { keyUsage: "ENCRYPT_DECRYPT" },
    { keyState: "Disabled" },
    { signingAlgorithm: "ED25519_PH_SHA_512" },
    { messageType: "DIGEST" },
    { signingAlgorithms: [] },
    { keyPolicyDigest: "b".repeat(64) },
  ];
  for (const override of invalidMetadata) {
    const adapters = fixture();
    const valid = await adapters.keyManagement.getKeyMetadata();
    adapters.keyManagement.getKeyMetadata = async () => ({ ...valid, ...override });
    const result = await runPreflight(adapters);
    assert.equal(result.ready, false);
    assert.equal(result.releaseAllowed, false);
    assert.equal(result.checks.find(check => check.adapter === "keyManagement").keyMetadata.reason, "KEY_METADATA_MISMATCH");
  }
});

test("key-management preflight requires an explicit expected key pin", async () => {
  const adapters = fixture();
  const result = await preflightProductionAdapters(adapters);
  assert.equal(result.ready, false);
  assert.equal(result.releaseAllowed, false);
});

test("adapter-supplied key pins cannot replace independently trusted configuration", async () => {
  const adapters = fixture();
  adapters.keyManagement.expectedKeyMetadata = { ...expectedKeyPin };
  const untrustedOnly = await preflightProductionAdapters(adapters);
  assert.equal(untrustedOnly.ready, false);
  assert.equal(untrustedOnly.releaseAllowed, false);

  const trustedConfig = await runPreflight(adapters);
  assert.equal(trustedConfig.ready, true);
  assert.equal(trustedConfig.releaseAllowed, false);
});

test("nonce store must explicitly attest atomic nonce plus outbox semantics", async () => {
  const adapters = fixture();
  delete adapters.nonceStore.atomicNonceOutbox;
  const result = await runPreflight(adapters);
  assert.equal(result.ready, false);
  assert.equal(result.checks.find(x => x.adapter === "nonceStore").atomicityAttested, false);
});

test("backup and WORM stores must attest enforced retention lock", async () => {
  const adapters = fixture();
  adapters.immutableBackup.retentionLockEnforced = false;
  const result = await runPreflight(adapters);
  assert.equal(result.ready, false);
});

test("health-check exceptions and unhealthy responses fail closed", async () => {
  const adapters = fixture();
  adapters.keyManagement.healthCheck = async () => { throw new Error("offline"); };
  const result = await runPreflight(adapters);
  assert.equal(result.ready, false);
  assert.equal(result.checks.find(x => x.adapter === "keyManagement").health.reason, "HEALTH_CHECK_ERROR");
});

test("production metadata is rejected by the staging-only preflight", async () => {
  const adapters = fixture();
  adapters.identityProvider.environment = "production";
  const result = await runPreflight(adapters);
  assert.equal(result.ready, false);
});


test("preflight rejects incomplete, unapproved, negative and overflowing expected retention policies", async () => {
  const invalidPolicies = [
    { ...expectedRetentionPolicy, approved: false },
    { ...expectedRetentionPolicy, nonceRetentionMs: undefined },
    { ...expectedRetentionPolicy, maxOutboxLifetimeMs: 0 },
    { ...expectedRetentionPolicy, maxClockSkewMs: -1 },
    { ...expectedRetentionPolicy, maxClockSkewMs: Number.MAX_SAFE_INTEGER, maxFailoverUncertaintyMs: Number.MAX_SAFE_INTEGER },
  ];
  for (const retentionPolicy of invalidPolicies) {
    const result = await preflightProductionAdapters(fixture(), {
      keyManagement: expectedKeyPin, retentionPolicy, cloudTrail: expectedCloudTrail,
    });
    assert.equal(result.ready, false);
    assert.equal(result.releaseAllowed, false);
    assert.equal(result.checks.find(check => check.adapter === "nonceStore").nonceRetention.ok, false);
  }
});

test("preflight rejects nonce cleanup that is not disabled during retention", async () => {
  const adapters = fixture();
  adapters.nonceStore.verifyRetentionConfiguration = async () => ({
    valid: true, policyId: expectedRetentionPolicy.policyId, ttlDeletionDisabled: false
  });
  const result = await runPreflight(adapters);
  assert.equal(result.ready, false);
  assert.equal(result.checks.find(check => check.adapter === "nonceStore").nonceRetention.ok, false);
});

test("preflight rejects missing organization-wide CloudTrail data-event coverage", async () => {
  const adapters = fixture();
  adapters.cloudTrail.verifyOrganizationCoverage = async () => ({
    valid: false, reason: "CLOUDTRAIL_S3_OBJECT_DATA_COVERAGE_MISSING"
  });
  const result = await runPreflight(adapters);
  assert.equal(result.ready, false);
  assert.equal(result.checks.find(check => check.adapter === "cloudTrail").cloudTrailCoverage.ok, false);
});
