import { createHash, randomUUID } from 'node:crypto';

const MAX_CHILDREN = 5;
const MAX_CONCURRENCY = 3;
const MAX_TIMEOUT_MS = 300_000;
const MAX_RETRIES = 1;
const ALLOWED_CAPABILITIES = new Set([
  'evidence.read', 'evidence.compare', 'analysis.summarize', 'recommendation.draft', 'kpi.evaluate',
  'process.map', 'data.contract_review', 'data.provenance_review',
  'security.policy_review', 'security.audit_review',
  'software.change_review', 'software.test_evidence_review',
  'strategy.map_objectives', 'strategy.compare_options',
  'service.journey_review', 'service.kpi_review',
  'resource.flow_review', 'resource.lifecycle_review'
]);
const REPORT_STATUSES = new Set(['PASS', 'PARTIAL', 'BLOCKED']);
const FINDING_CLASSES = new Set(['VERIFIED', 'INTERPRETATION', 'HYPOTHESIS', 'UNKNOWN']);
const REQUIRED_FORBIDDEN = [
  'credential.read',
  'secret.export',
  'policy.modify',
  'permission.grant',
  'production.write',
  'production.deploy',
  'data.delete',
  'external.publish',
  'financial.execute',
  'self.modify',
  'child.create'
];

const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

function uniqueStrings(value) {
  return Array.isArray(value)
    ? [...new Set(value.filter((item) => typeof item === 'string').map((item) => item.trim()).filter(Boolean))]
    : [];
}

function hash(value) {
  return createHash('sha256').update(value).digest('hex');
}

function addState(history, state, details = '') {
  history.push({
    state,
    atUtc: new Date().toISOString(),
    details
  });
}

function validateBlueprint(blueprint) {
  if (!isRecord(blueprint)) throw new TypeError('blueprint must be an object');
  const { blueprintFingerprint, ...blueprintCore } = blueprint;
  if (typeof blueprintFingerprint !== 'string' || hash(JSON.stringify(blueprintCore)) !== blueprintFingerprint) {
    throw new Error('blueprint fingerprint mismatch; refuse mutated or inconsistent input');
  }
  if (!['PROPOSED', 'PARTIAL'].includes(blueprint.status)) {
    throw new Error('only PROPOSED or PARTIAL blueprints may be orchestrated');
  }
  if (!isRecord(blueprint.governance) ||
      blueprint.governance.executionMode !== 'PLAN_ONLY' ||
      blueprint.governance.autoExecutionEnabled !== false ||
      blueprint.governance.autoPromotionEnabled !== false ||
      blueprint.governance.recursiveChildCreationEnabled !== false ||
      blueprint.governance.policySelfModificationEnabled !== false ||
      blueprint.governance.maxDepth !== 1) {
    throw new Error('blueprint governance does not satisfy the read-only factory policy');
  }
  if (!Array.isArray(blueprint.children) || blueprint.children.length < 1 || blueprint.children.length > MAX_CHILDREN) {
    throw new Error('blueprint must contain between 1 and ' + MAX_CHILDREN + ' specialist children');
  }
  if (!isRecord(blueprint.issue) || !Array.isArray(blueprint.issue.evidenceReferences) ||
      blueprint.issue.evidenceReferences.length === 0) {
    throw new Error('blueprint issue must contain registered evidence references');
  }
  const rootReferences = uniqueStrings(blueprint.issue.evidenceReferences);
  if (rootReferences.length !== blueprint.issue.evidenceReferences.length) {
    throw new Error('blueprint evidence references must be non-empty unique strings');
  }
  if (blueprint.specialistCount !== blueprint.children.length) {
    throw new Error('specialistCount must match the generated child count');
  }

  const rootReferenceSet = new Set(rootReferences);
  const ids = new Set();
  for (const child of blueprint.children) {
    if (!isRecord(child) || typeof child.autopilotId !== 'string' || ids.has(child.autopilotId)) {
      throw new Error('each specialist must have a unique autopilotId');
    }
    ids.add(child.autopilotId);
    const { specFingerprint, ...specCore } = child;
    if (typeof specFingerprint !== 'string' || hash(JSON.stringify(specCore)) !== specFingerprint) {
      throw new Error('specialist fingerprint mismatch for ' + child.autopilotId);
    }
    if (!Array.isArray(child.capabilities) || child.capabilities.some((capability) => !ALLOWED_CAPABILITIES.has(capability))) {
      throw new Error('specialist contains a capability outside the built-in allowlist');
    }
    if (!Number.isInteger(child.runtime?.maxToolCalls) || child.runtime.maxToolCalls < 0 || child.runtime.maxToolCalls > 20 ||
        !Number.isInteger(child.runtime?.maxIterations) || child.runtime.maxIterations < 1 || child.runtime.maxIterations > 5 ||
        !Number.isInteger(child.runtime?.timeoutSeconds) || child.runtime.timeoutSeconds < 1 || child.runtime.timeoutSeconds > 300) {
      throw new Error('specialist runtime limits are invalid');
    }
    if (child.status !== 'PROPOSED' || child.runtime?.mode !== 'ANALYSIS_ONLY' ||
        child.runtime?.maxChildAutopilots !== 0 || child.runtime?.maxDepth !== 1) {
      throw new Error('specialist runtime is outside the analysis-only policy');
    }
    if (child.permissions?.readOnly !== true ||
        child.permissions?.externalWritesAllowed !== false ||
        child.permissions?.productionAccessAllowed !== false ||
        child.permissions?.credentialAccessAllowed !== false ||
        child.permissions?.policyChangesAllowed !== false ||
        child.permissions?.selfModificationAllowed !== false) {
      throw new Error('specialist permissions are not read-only');
    }
    const forbidden = new Set(uniqueStrings(child.forbiddenCapabilities));
    if (REQUIRED_FORBIDDEN.some((capability) => !forbidden.has(capability))) {
      throw new Error('specialist is missing mandatory forbidden capabilities');
    }
    if (!Array.isArray(child.evidenceReferences) || child.evidenceReferences.length === 0 ||
        child.evidenceReferences.some((reference) => !rootReferenceSet.has(reference))) {
      throw new Error('specialist evidence references must be a non-empty subset of registered issue evidence');
    }
  }
}

function normalizeVerification(result, expectedReferences) {
  if (!isRecord(result) || result.status !== 'PASS') {
    return { ok: false, reason: 'trusted evidence verification did not return PASS' };
  }
  const verifiedReferences = uniqueStrings(result.verifiedReferences);
  const digests = isRecord(result.sourceDigests) ? result.sourceDigests : {};
  const verifiedSet = new Set(verifiedReferences);
  const missing = expectedReferences.filter((reference) => !verifiedSet.has(reference));
  const invalidDigests = expectedReferences.filter((reference) =>
    typeof digests[reference] !== 'string' || !/^[a-f0-9]{64}$/i.test(digests[reference])
  );
  const extra = verifiedReferences.filter((reference) => !expectedReferences.includes(reference));
  if (missing.length || invalidDigests.length || extra.length) {
    return {
      ok: false,
      reason: 'evidence verifier output is incomplete or inconsistent',
      missingReferences: missing,
      invalidDigestReferences: invalidDigests,
      unexpectedReferences: extra
    };
  }
  return {
    ok: true,
    verifiedReferences,
    sourceDigests: Object.fromEntries(expectedReferences.map((reference) => [reference, digests[reference].toLowerCase()]))
  };
}

function validateReport(report, specialist, verifiedSet) {
  if (!isRecord(report) || !REPORT_STATUSES.has(report.status) ||
      typeof report.summary !== 'string' || report.summary.trim() === '' ||
      !Array.isArray(report.findings)) {
    return { ok: false, reason: 'specialist report does not satisfy the required output contract' };
  }
  const findings = [];
  for (const [index, finding] of report.findings.entries()) {
    if (!isRecord(finding) || typeof finding.claim !== 'string' || finding.claim.trim() === '' ||
        !FINDING_CLASSES.has(finding.classification)) {
      return { ok: false, reason: 'finding ' + index + ' has invalid claim or classification fields' };
    }
    const references = uniqueStrings(finding.evidenceReferences);
    const unknownReferences = references.filter((reference) => !verifiedSet.has(reference));
    if (unknownReferences.length) {
      return {
        ok: false,
        reason: 'finding ' + index + ' cites evidence outside the verified source set',
        unknownReferences
      };
    }
    if (finding.classification === 'VERIFIED' && references.length === 0) {
      return { ok: false, reason: 'verified finding ' + index + ' must cite at least one verified evidence reference' };
    }
    findings.push({
      claim: finding.claim.trim().slice(0, 4000),
      classification: finding.classification,
      evidenceReferences: references
    });
  }
  return {
    ok: true,
    report: {
      autopilotId: specialist.autopilotId,
      templateId: specialist.templateId,
      status: report.status,
      summary: report.summary.trim().slice(0, 4000),
      findings
    }
  };
}

function withTimeout(task, timeoutMs, parentSignal) {
  return new Promise((resolve, reject) => {
    if (parentSignal?.aborted) {
      reject(new Error('operation cancelled'));
      return;
    }
    const controller = new AbortController();
    let settled = false;
    let timer;

    const cleanup = () => {
      if (timer) clearTimeout(timer);
      parentSignal?.removeEventListener('abort', abortFromParent);
    };
    const finish = (callback, value) => {
      if (settled) return;
      settled = true;
      cleanup();
      callback(value);
    };
    const abortFromParent = () => {
      controller.abort(parentSignal.reason);
      finish(reject, new Error('operation cancelled'));
    };

    parentSignal?.addEventListener('abort', abortFromParent, { once: true });
    timer = setTimeout(() => {
      controller.abort(new Error('operation timed out'));
      finish(reject, new Error('operation timed out'));
    }, timeoutMs);

    Promise.resolve()
      .then(() => task(controller.signal))
      .then(
        (value) => finish(resolve, value),
        (error) => finish(reject, error)
      );
  });
}

/**
 * Executes a bounded specialist family through caller-supplied adapters.
 *
 * verifyEvidence must resolve each registered reference and return its SHA-256
 * content digest. executeSpecialist must run in a trusted, read-only environment,
 * enforce the specialist's allowlist at every tool boundary, and honor AbortSignal.
 * This module does not provide authentication, durable storage, or a sandbox.
 */
export async function runAutopilotFamily(blueprint, adapters, options = {}) {
  if (!isRecord(options)) throw new TypeError('options must be an object');
  validateBlueprint(blueprint);
  if (!isRecord(adapters) || typeof adapters.verifyEvidence !== 'function' ||
      typeof adapters.executeSpecialist !== 'function') {
    throw new TypeError('trusted verifyEvidence and executeSpecialist adapters are required');
  }

  const maxConcurrency = options.maxConcurrency ?? 2;
  const timeoutMs = options.timeoutMs ?? 60_000;
  const maxRetries = options.maxRetries ?? 1;
  if (!Number.isInteger(maxConcurrency) || maxConcurrency < 1 || maxConcurrency > MAX_CONCURRENCY) {
    throw new RangeError('maxConcurrency must be an integer from 1 to ' + MAX_CONCURRENCY);
  }
  if (!Number.isInteger(timeoutMs) || timeoutMs < 100 || timeoutMs > MAX_TIMEOUT_MS) {
    throw new RangeError('timeoutMs must be an integer from 100 to ' + MAX_TIMEOUT_MS);
  }
  if (!Number.isInteger(maxRetries) || maxRetries < 0 || maxRetries > MAX_RETRIES) {
    throw new RangeError('maxRetries must be 0 or 1');
  }

  const runId = options.runId || randomUUID();
  if (typeof runId !== 'string' || runId.trim() === '') throw new TypeError('runId must be a non-empty string');
  const history = [];
  const issues = [];
  const reports = [];
  const createdAtUtc = new Date().toISOString();
  const references = uniqueStrings(blueprint.issue.evidenceReferences);
  const externalSignal = options.signal;
  if (externalSignal !== undefined &&
      (!externalSignal || typeof externalSignal.addEventListener !== 'function' ||
       typeof externalSignal.removeEventListener !== 'function' || typeof externalSignal.aborted !== 'boolean')) {
    throw new TypeError('signal must be an AbortSignal');
  }
  const controller = new AbortController();
  const abortFromExternal = () => controller.abort(externalSignal.reason);
  externalSignal?.addEventListener('abort', abortFromExternal, { once: true });

  addState(history, 'RECEIVED', 'Validated bounded blueprint.');
  try {
    if (externalSignal?.aborted) {
      addState(history, 'CANCELLED', 'Cancelled before evidence verification.');
      return {
        runId, factoryId: blueprint.factoryId, blueprintFingerprint: blueprint.blueprintFingerprint,
        status: 'CANCELLED', createdAtUtc, completedAtUtc: new Date().toISOString(),
        evidenceVerification: null, reports, issues: ['run cancelled before start'], stateHistory: history
      };
    }

    addState(history, 'VERIFYING_EVIDENCE', 'Resolve and digest every registered source before model execution.');
    let rawVerification;
    try {
      rawVerification = await withTimeout(
        (signal) => adapters.verifyEvidence({
          issue: blueprint.issue,
          evidenceReferences: references
        }, { signal, runId }),
        timeoutMs,
        controller.signal
      );
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'evidence verifier failed';
      issues.push(reason);
      addState(history, controller.signal.aborted ? 'CANCELLED' : 'BLOCKED', reason);
      return {
        runId, factoryId: blueprint.factoryId, blueprintFingerprint: blueprint.blueprintFingerprint,
        status: controller.signal.aborted ? 'CANCELLED' : 'BLOCKED',
        createdAtUtc, completedAtUtc: new Date().toISOString(),
        evidenceVerification: null, reports, issues, stateHistory: history
      };
    }

    const verification = normalizeVerification(rawVerification, references);
    if (!verification.ok) {
      issues.push(verification.reason);
      addState(history, 'BLOCKED', verification.reason);
      return {
        runId, factoryId: blueprint.factoryId, blueprintFingerprint: blueprint.blueprintFingerprint,
        status: 'BLOCKED', createdAtUtc, completedAtUtc: new Date().toISOString(),
        evidenceVerification: verification, reports, issues, stateHistory: history
      };
    }

    addState(history, 'EXECUTING_SPECIALISTS', 'Evidence verified; run read-only specialists with bounded concurrency.');
    const verifiedSet = new Set(verification.verifiedReferences);
    const children = blueprint.children;
    const outcomes = new Array(children.length);
    let nextIndex = 0;

    const executeOne = async (specialist) => {
      const idempotencyKey = hash(runId + ':' + blueprint.blueprintFingerprint + ':' + specialist.autopilotId);
      let lastError = null;
      for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
        try {
          const rawReport = await withTimeout(
            (signal) => adapters.executeSpecialist(specialist, {
              issue: blueprint.issue,
              verifiedEvidence: verification.verifiedReferences,
              sourceDigests: verification.sourceDigests
            }, {
              signal,
              runId,
              idempotencyKey,
              attempt,
              maxToolCalls: specialist.runtime.maxToolCalls,
              allowedCapabilities: specialist.capabilities,
              forbiddenCapabilities: specialist.forbiddenCapabilities
            }),
            Math.min(timeoutMs, specialist.runtime.timeoutSeconds * 1000),
            controller.signal
          );
          const checked = validateReport(rawReport, specialist, verifiedSet);
          if (!checked.ok) {
            return {
              autopilotId: specialist.autopilotId,
              status: 'BLOCKED',
              issues: [checked.reason],
              report: null
            };
          }
          return {
            autopilotId: specialist.autopilotId,
            status: checked.report.status,
            issues: [],
            report: checked.report
          };
        } catch (error) {
          lastError = error instanceof Error ? error.message : 'specialist execution failed';
          if (controller.signal.aborted || /timed out|cancelled/i.test(lastError) || attempt >= maxRetries) break;
        }
      }
      return {
        autopilotId: specialist.autopilotId,
        status: 'BLOCKED',
        issues: [lastError || 'specialist execution failed'],
        report: null
      };
    };

    const worker = async () => {
      while (!controller.signal.aborted) {
        const index = nextIndex;
        nextIndex += 1;
        if (index >= children.length) return;
        outcomes[index] = await executeOne(children[index]);
      }
    };

    const workers = Array.from({ length: Math.min(maxConcurrency, children.length) }, () => worker());
    await Promise.all(workers);

    for (let index = 0; index < children.length; index += 1) {
      outcomes[index] ||= {
        autopilotId: children[index].autopilotId,
        status: 'BLOCKED',
        issues: ['specialist not executed because the run was cancelled'],
        report: null
      };
    }
    reports.push(...outcomes);
    for (const outcome of outcomes) issues.push(...outcome.issues);

    const status = controller.signal.aborted
      ? 'CANCELLED'
      : outcomes.some((item) => item.status === 'BLOCKED')
        ? 'BLOCKED'
        : outcomes.some((item) => item.status === 'PARTIAL')
          ? 'PARTIAL'
          : 'COMPLETE';
    addState(history, status, 'Specialist reporting completed; this coordinator did not approve or initiate external side effects. Adapter enforcement is not independently verified.');
    return {
      runId,
      factoryId: blueprint.factoryId,
      blueprintFingerprint: blueprint.blueprintFingerprint,
      status,
      createdAtUtc,
      completedAtUtc: new Date().toISOString(),
      evidenceVerification: {
        status: 'PASS',
        verifiedReferences: verification.verifiedReferences,
        sourceDigests: verification.sourceDigests
      },
      reports,
      issues,
      stateHistory: history,
      declaredExecutionPolicy: {
        requestedMode: 'ANALYSIS_ONLY',
        externalWritesAllowed: false,
        productionAccessAllowed: false,
        credentialAccessAllowed: false,
        promotionAllowed: false,
        independentEnforcementVerified: false,
        enforcementBoundary: 'trusted executor adapter and tool server; outside this in-memory orchestrator'
      }
    };
  } finally {
    externalSignal?.removeEventListener('abort', abortFromExternal);
  }
}
