const required = {
  identityProvider: ["getPrincipal"],
  keyManagement: ["getKeyMetadata", "sign", "verify"],
  trustedClock: ["now"],
  nonceStore: ["getCurrentWriterEpoch", "transactAcceptance", "getAcceptanceOutbox", "markLedgerCommitted", "listAcceptanceRecords", "fenceAndDrainWriter", "suspendTtlCleanup", "verifyRetentionConfiguration"],
  cloudTrail: ["verifyOrganizationCoverage"],
  immutableBackup: ["getObjectVersion", "readObject", "verifyRetention"],
  wormAudit: ["appendOrGet", "verifyRetention", "listAcceptanceEvents"],
  timestampAuthority: ["stamp", "verify"],
};

const HEALTH_CHECK_TIMEOUT_MS = 5000;
const EXPECTED_KEY_SPEC = "ECC_NIST_EDWARDS25519";
const EXPECTED_SIGNING_ALGORITHM = "ED25519_SHA_512";
const RETENTION_POLICY_FIELDS = [
  "nonceRetentionMs", "maxOutboxLifetimeMs", "maxClockSkewMs",
  "maxFailoverUncertaintyMs", "safetyMarginMs",
];

function validExpectedRetentionPolicy(policy) {
  if (policy?.approved !== true || !safeId(policy.policyId) ||
      RETENTION_POLICY_FIELDS.some(field =>
        !Number.isSafeInteger(policy[field]) || policy[field] < 0) ||
      policy.nonceRetentionMs < 1 || policy.maxOutboxLifetimeMs < 1) return false;
  const margin = policy.maxClockSkewMs + policy.maxFailoverUncertaintyMs + policy.safetyMarginMs;
  return Number.isSafeInteger(margin);
}


const safeId = value => typeof value === "string" && /^[A-Za-z0-9._:-]{3,160}$/.test(value);
const safeKeyArn = value => typeof value === "string" &&
  /^arn:aws:kms:[a-z0-9-]+:\d{12}:key\/[A-Za-z0-9-]+$/.test(value);
const safeDigest = value => typeof value === "string" && /^[a-f0-9]{64}$/i.test(value);

function withDeadline(operation) {
  let timer;
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error("PROVIDER_CALL_TIMEOUT")), HEALTH_CHECK_TIMEOUT_MS);
  });
  return Promise.race([Promise.resolve().then(operation), deadline]).finally(() => clearTimeout(timer));
}

function validateKeyMetadata(actual, expected) {
  const expectedValid = safeKeyArn(expected?.keyArn) &&
    safeId(expected?.keyVersion) &&
    expected?.keySpec === EXPECTED_KEY_SPEC &&
    expected?.keyUsage === "SIGN_VERIFY" &&
    expected?.signingAlgorithm === EXPECTED_SIGNING_ALGORITHM &&
    expected?.messageType === "RAW" &&
    safeDigest(expected?.keyPolicyDigest);
  if (!expectedValid) return false;
  return actual?.keyArn === expected.keyArn &&
    actual?.keyVersion === expected.keyVersion &&
    actual?.keySpec === EXPECTED_KEY_SPEC &&
    actual?.keyUsage === "SIGN_VERIFY" &&
    actual?.keyState === "Enabled" &&
    actual?.signingAlgorithm === EXPECTED_SIGNING_ALGORITHM &&
    actual?.messageType === "RAW" &&
    Array.isArray(actual?.signingAlgorithms) &&
    actual.signingAlgorithms.includes(EXPECTED_SIGNING_ALGORITHM) &&
    actual?.keyPolicyDigest === expected.keyPolicyDigest;
}

export async function preflightProductionAdapters(adapters = {}, expectedConfiguration = {}) {
  const checks = [];
  for (const [name, methods] of Object.entries(required)) {
    const adapter = adapters[name];
    const missing = methods.filter(method => typeof adapter?.[method] !== "function");
    const metadataOk = safeId(adapter?.providerId) && adapter?.environment === "staging" &&
      typeof adapter?.version === "string" && adapter.version.length > 0;
    const atomicityOk = name !== "nonceStore" || adapter?.atomicNonceOutbox === true;
    const immutabilityOk = name !== "immutableBackup" && name !== "wormAudit" ||
      adapter?.retentionLockEnforced === true;
    let health = { ok: false, reason: "HEALTH_CHECK_UNAVAILABLE" };
    if (missing.length === 0 && metadataOk && atomicityOk && immutabilityOk &&
        typeof adapter.healthCheck === "function") {
      try {
        const result = await withDeadline(() => adapter.healthCheck());
        health = result?.ok === true ? { ok: true } : { ok: false, reason: "HEALTH_CHECK_FAILED" };
      } catch (error) {
        health = {
          ok: false,
          reason: error?.message === "PROVIDER_CALL_TIMEOUT" ? "HEALTH_CHECK_TIMEOUT" : "HEALTH_CHECK_ERROR",
        };
      }
    }
    let keyMetadata = null;
    let keyMetadataOk = name !== "keyManagement";
    let nonceRetention = null;
    let nonceRetentionOk = name !== "nonceStore";
    if (name === "nonceStore") {
      nonceRetention = { ok: false, reason: "NONCE_RETENTION_CONFIGURATION_UNVERIFIED" };
      const expectedPolicyId = expectedConfiguration?.retentionPolicy?.policyId;
      if (missing.length === 0 && validExpectedRetentionPolicy(expectedConfiguration?.retentionPolicy) && safeId(expectedPolicyId)) {
        try {
          const actual = await withDeadline(() => adapter.verifyRetentionConfiguration());
          nonceRetentionOk = actual?.valid === true && actual.policyId === expectedPolicyId && actual.ttlDeletionDisabled === true;
          nonceRetention = { ok: nonceRetentionOk, policyId: actual?.policyId || null,
            ttlDeletionDisabled: actual?.ttlDeletionDisabled === true,
            reason: nonceRetentionOk ? null : "NONCE_RETENTION_CONFIGURATION_UNVERIFIED" };
        } catch (error) {
          nonceRetention = { ok: false, reason: error?.message === "PROVIDER_CALL_TIMEOUT" ? "NONCE_RETENTION_CHECK_TIMEOUT" : "NONCE_RETENTION_CHECK_ERROR" };
        }
      }
    }
    let cloudTrailCoverage = null;
    let cloudTrailCoverageOk = name !== "cloudTrail";
    if (name === "cloudTrail") {
      cloudTrailCoverage = { ok: false, reason: "CLOUDTRAIL_ORGANIZATION_COVERAGE_UNVERIFIED" };
      const expectedTrail = expectedConfiguration?.cloudTrail;
      if (missing.length === 0 && typeof expectedTrail?.trailArn === "string" &&
          typeof expectedTrail?.auditBucketName === "string" && safeId(expectedTrail?.homeRegion)) {
        try {
          const actual = await withDeadline(() => adapter.verifyOrganizationCoverage());
          cloudTrailCoverageOk = actual?.valid === true && actual.trailArn === expectedTrail.trailArn &&
            actual.auditBucketName === expectedTrail.auditBucketName && actual.homeRegion === expectedTrail.homeRegion &&
            actual.organizationTrail === true && actual.multiRegion === true && actual.logging === true &&
            typeof actual.coverageDigest === "string" && /^[a-f0-9]{64}$/.test(actual.coverageDigest);
          cloudTrailCoverage = { ok: cloudTrailCoverageOk, trailArn: actual?.trailArn || null,
            auditBucketName: actual?.auditBucketName || null,
            reason: cloudTrailCoverageOk ? null : "CLOUDTRAIL_ORGANIZATION_COVERAGE_UNVERIFIED" };
        } catch (error) {
          cloudTrailCoverage = { ok: false, reason: error?.message === "PROVIDER_CALL_TIMEOUT" ? "CLOUDTRAIL_CHECK_TIMEOUT" : "CLOUDTRAIL_CHECK_ERROR" };
        }
      }
    }
    if (name === "keyManagement") {
      keyMetadata = { ok: false, reason: "KEY_METADATA_UNAVAILABLE" };
      if (missing.length === 0 && metadataOk) {
        try {
          const actual = await withDeadline(() => adapter.getKeyMetadata());
          keyMetadataOk = validateKeyMetadata(actual, expectedConfiguration?.keyManagement);
          keyMetadata = {
            ok: keyMetadataOk,
            reason: keyMetadataOk ? null : "KEY_METADATA_MISMATCH",
          };
        } catch (error) {
          keyMetadata = {
            ok: false,
            reason: error?.message === "PROVIDER_CALL_TIMEOUT" ? "KEY_METADATA_TIMEOUT" : "KEY_METADATA_ERROR",
          };
        }
      }
    }
    checks.push({
      adapter: name,
      ready: missing.length === 0 && metadataOk && atomicityOk && immutabilityOk &&
        health.ok && keyMetadataOk && nonceRetentionOk && cloudTrailCoverageOk,
      missingMethods: missing,
      metadataValid: metadataOk,
      atomicityAttested: atomicityOk,
      retentionLockAttested: immutabilityOk,
      health,
      ...(name === "keyManagement" ? { keyMetadata } : {}),
      ...(name === "nonceStore" ? { nonceRetention } : {}),
      ...(name === "cloudTrail" ? { cloudTrailCoverage } : {}),
    });
  }
  const ready = checks.every(check => check.ready);
  return Object.freeze({
    contract: "SIN-PRODUCTION-ADAPTER-PREFLIGHT-v1",
    environment: "staging",
    ready,
    releaseAllowed: false,
    checks: Object.freeze(checks.map(check => Object.freeze({
      ...check,
      missingMethods: Object.freeze([...check.missingMethods]),
      health: Object.freeze({ ...check.health }),
      ...(check.keyMetadata ? { keyMetadata: Object.freeze({ ...check.keyMetadata }) } : {}),
      ...(check.nonceRetention ? { nonceRetention: Object.freeze({ ...check.nonceRetention }) } : {}),
      ...(check.cloudTrailCoverage ? { cloudTrailCoverage: Object.freeze({ ...check.cloudTrailCoverage }) } : {}),
    }))),
    reason: ready ? "ADAPTERS_HEALTHY_STAGING_DRILLS_STILL_REQUIRED" : "PRODUCTION_ADAPTER_PREFLIGHT_FAILED",
  });
}
