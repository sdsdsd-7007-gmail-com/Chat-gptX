const required = {
  identityProvider: ["getPrincipal"],
  keyManagement: ["getKeyMetadata", "sign", "verify"],
  trustedClock: ["now"],
  nonceStore: ["consume"],
  immutableBackup: ["getObjectVersion", "readObject", "verifyRetention"],
  wormAudit: ["append", "verifyRetention"],
  timestampAuthority: ["stamp", "verify"],
};

const HEALTH_CHECK_TIMEOUT_MS = 5000;

const safeId = value => typeof value === "string" && /^[A-Za-z0-9._:-]{3,160}$/.test(value);

export async function preflightProductionAdapters(adapters = {}) {
  const checks = [];
  for (const [name, methods] of Object.entries(required)) {
    const adapter = adapters[name];
    const missing = methods.filter(method => typeof adapter?.[method] !== "function");
    const metadataOk = safeId(adapter?.providerId) && adapter?.environment === "staging" &&
      typeof adapter?.version === "string" && adapter.version.length > 0;
    const atomicityOk = name !== "nonceStore" || adapter?.atomicConsume === true;
    const immutabilityOk = name !== "immutableBackup" && name !== "wormAudit" ||
      adapter?.retentionLockEnforced === true;
    let health = { ok: false, reason: "HEALTH_CHECK_UNAVAILABLE" };
    if (missing.length === 0 && metadataOk && atomicityOk && immutabilityOk &&
        typeof adapter.healthCheck === "function") {
      let timer;
      try {
        const result = await Promise.race([
          Promise.resolve().then(() => adapter.healthCheck()),
          new Promise((_, reject) => {
            timer = setTimeout(() => reject(new Error("HEALTH_CHECK_TIMEOUT")), HEALTH_CHECK_TIMEOUT_MS);
          }),
        ]);
        health = result?.ok === true ? { ok: true } : { ok: false, reason: "HEALTH_CHECK_FAILED" };
      } catch (error) {
        health = {
          ok: false,
          reason: error?.message === "HEALTH_CHECK_TIMEOUT" ? "HEALTH_CHECK_TIMEOUT" : "HEALTH_CHECK_ERROR",
        };
      } finally {
        clearTimeout(timer);
      }
    }
    checks.push({
      adapter: name,
      ready: missing.length === 0 && metadataOk && atomicityOk && immutabilityOk && health.ok,
      missingMethods: missing,
      metadataValid: metadataOk,
      atomicityAttested: atomicityOk,
      retentionLockAttested: immutabilityOk,
      health,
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
    }))),
    reason: ready ? "ADAPTERS_HEALTHY_STAGING_DRILLS_STILL_REQUIRED" : "PRODUCTION_ADAPTER_PREFLIGHT_FAILED",
  });
}
