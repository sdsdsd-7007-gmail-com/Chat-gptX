import { createHash, randomUUID } from 'node:crypto';

export const AUTOPILOT_ORCHESTRATOR_VERSION = '0.4.0';

const MAX_CHILDREN = 5;
const MAX_CONCURRENCY = 3;
const MAX_TIMEOUT_MS = 300_000;
const MAX_RETRIES = 1;
const MAX_EVIDENCE_ITEM_CHARS = 20_000;
const MAX_EVIDENCE_TOTAL_CHARS = 80_000;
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
const SUPPORTED_FACTORY_VERSION = '1.0.1';
const SUPPORTED_TEMPLATES = new Set([
  'evidence-integrity', 'historical-review', 'current-triage', 'future-foresight',
  'operations-optimization', 'data-integrity', 'security-governance',
  'software-reliability', 'strategy-alignment', 'service-quality', 'resource-sustainability'
]);
const SUPPORTED_HORIZONS = new Set(['past', 'now', 'future', 'cross-temporal']);
const SUPPORTED_DOMAINS = new Set(['operations', 'data', 'security', 'software', 'strategy', 'service', 'sustainability', 'unknown']);
const SUPPORTED_SEVERITIES = new Set(['low', 'medium', 'high', 'critical']);

const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

function uniqueStrings(value) {
  return Array.isArray(value)
    ? [...new Set(value.filter((item) => typeof item === 'string').map((item) => item.trim()).filter(Boolean))]
    : [];
}

function validUtc(value) {
  if (typeof value !== 'string' || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(?:\.[0-9]+)?Z$/.test(value)) return false;
  const match = value.match(/^([0-9]{4})-([0-9]{2})-([0-9]{2})T([0-9]{2}):([0-9]{2}):([0-9]{2})/);
  const instant = new Date(value);
  return !Number.isNaN(instant.getTime()) &&
    instant.getUTCFullYear() === Number(match[1]) &&
    instant.getUTCMonth() + 1 === Number(match[2]) &&
    instant.getUTCDate() === Number(match[3]) &&
    instant.getUTCHours() === Number(match[4]) &&
    instant.getUTCMinutes() === Number(match[5]) &&
    instant.getUTCSeconds() === Number(match[6]);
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
  if (blueprint.schemaVersion !== '1.0' || blueprint.factoryVersion !== SUPPORTED_FACTORY_VERSION) {
    throw new Error('unsupported factory or blueprint schema version');
  }
  if (!validUtc(blueprint.createdAtUtc)) throw new Error('blueprint createdAtUtc must be a valid UTC timestamp');
  if (!['PROPOSED', 'PARTIAL'].includes(blueprint.status)) {
    throw new Error('only PROPOSED or PARTIAL blueprints may be orchestrated');
  }
  if (!isRecord(blueprint.governance) ||
      blueprint.governance.executionMode !== 'PLAN_ONLY' ||
      blueprint.governance.autoExecutionEnabled !== false ||
      blueprint.governance.autoPromotionEnabled !== false ||
      blueprint.governance.recursiveChildCreationEnabled !== false ||
      blueprint.governance.policySelfModificationEnabled !== false ||
      blueprint.governance.maxDepth !== 1 ||
      blueprint.governance.evidenceRequired !== true ||
      blueprint.governance.independentReviewRequired !== true ||
      blueprint.governance.immutableAuditReferenceRequired !== true ||
      blueprint.governance.unknownOrConflictingEvidenceFailsClosed !== true) {
    throw new Error('blueprint governance does not satisfy the read-only factory policy');
  }
  if (!Array.isArray(blueprint.children) || blueprint.children.length < 1 || blueprint.children.length > MAX_CHILDREN) {
    throw new Error('blueprint must contain between 1 and ' + MAX_CHILDREN + ' specialist children');
  }
  const evidenceSpecialists = blueprint.children.filter((child) => child?.templateId === 'evidence-integrity');
  if (evidenceSpecialists.length !== 1 || blueprint.children[0]?.templateId !== 'evidence-integrity') {
    throw new Error('exactly one Evidence Integrity specialist must be first in the family');
  }
  if (!isRecord(blueprint.issue) || !Array.isArray(blueprint.issue.evidenceReferences) ||
      blueprint.issue.evidenceReferences.length === 0) {
    throw new Error('blueprint issue must contain registered evidence references');
  }
  if (typeof blueprint.issue.issueId !== 'string' || !blueprint.issue.issueId.trim() || blueprint.issue.issueId.length > 128 ||
      typeof blueprint.issue.title !== 'string' || !blueprint.issue.title.trim() || blueprint.issue.title.length > 160 ||
      typeof blueprint.issue.description !== 'string' || !blueprint.issue.description.trim() || blueprint.issue.description.length > 4000 ||
      typeof blueprint.issue.requestedBy !== 'string' || !blueprint.issue.requestedBy.trim() || blueprint.issue.requestedBy.length > 128 ||
      !validUtc(blueprint.issue.createdAtUtc) || blueprint.issue.createdAtUtc !== blueprint.createdAtUtc ||
      !SUPPORTED_HORIZONS.has(blueprint.issue.timeHorizon) ||
      !SUPPORTED_DOMAINS.has(blueprint.issue.domain) ||
      !SUPPORTED_SEVERITIES.has(blueprint.issue.severity)) {
    throw new Error('blueprint issue metadata is invalid or inconsistent');
  }
  if ((blueprint.issue.timeHorizon === 'future' || blueprint.issue.timeHorizon === 'cross-temporal') &&
      (!Number.isInteger(blueprint.issue.futurePlanningHorizonDays) ||
       blueprint.issue.futurePlanningHorizonDays < 1 || blueprint.issue.futurePlanningHorizonDays > 3650)) {
    throw new Error('future-oriented blueprint requires a bounded future planning horizon');
  }
  if (!isRecord(blueprint.limits) ||
      !Number.isInteger(blueprint.limits.maxChildren) || blueprint.limits.maxChildren < 1 || blueprint.limits.maxChildren > MAX_CHILDREN ||
      !Number.isInteger(blueprint.limits.maxIterations) || blueprint.limits.maxIterations < 1 || blueprint.limits.maxIterations > 5 ||
      !Number.isInteger(blueprint.limits.maxToolCalls) || blueprint.limits.maxToolCalls < 0 || blueprint.limits.maxToolCalls > 20 ||
      !Number.isInteger(blueprint.limits.maxEvidenceReferences) || blueprint.limits.maxEvidenceReferences < 1 || blueprint.limits.maxEvidenceReferences > 20) {
    throw new Error('blueprint runtime limits are invalid');
  }
  const rootReferences = uniqueStrings(blueprint.issue.evidenceReferences);
  if (rootReferences.length !== blueprint.issue.evidenceReferences.length ||
      rootReferences.length > blueprint.limits.maxEvidenceReferences || rootReferences.length > 20) {
    throw new Error('blueprint evidence references must be unique and within the declared limit');
  }
  if (blueprint.specialistCount !== blueprint.children.length) {
    throw new Error('specialistCount must match the generated child count');
  }

  if (rootReferences.some((reference) => reference.length > 2048 || reference.trim() !== reference)) {
    throw new Error('blueprint evidence references must be trimmed and no longer than 2048 characters');
  }
  const rootReferenceSet = new Set(rootReferences);
  const expectedTemplates = ['evidence-integrity'];
  if (blueprint.issue.timeHorizon === 'past' || blueprint.issue.timeHorizon === 'cross-temporal') expectedTemplates.push('historical-review');
  if (blueprint.issue.timeHorizon === 'now' || blueprint.issue.timeHorizon === 'cross-temporal') expectedTemplates.push('current-triage');
  if (blueprint.issue.timeHorizon === 'future' || blueprint.issue.timeHorizon === 'cross-temporal') expectedTemplates.push('future-foresight');
  const domainTemplate = {
    operations: 'operations-optimization',
    data: 'data-integrity',
    security: 'security-governance',
    software: 'software-reliability',
    strategy: 'strategy-alignment',
    service: 'service-quality',
    sustainability: 'resource-sustainability'
  }[blueprint.issue.domain];
  if (domainTemplate) expectedTemplates.push(domainTemplate);

  const actualTemplates = blueprint.children.map((child) => child?.templateId);
  if (actualTemplates.length > expectedTemplates.length ||
      actualTemplates.some((templateId, index) => templateId !== expectedTemplates[index]) ||
      (actualTemplates.length < expectedTemplates.length && blueprint.status !== 'PARTIAL') ||
      (actualTemplates.length === expectedTemplates.length && blueprint.status !== 'PROPOSED') ||
      blueprint.limits.maxChildren < actualTemplates.length) {
    throw new Error('specialist template family does not match the declared issue scope and completeness status');
  }

  const ids = new Set();
  for (const child of blueprint.children) {
    if (!isRecord(child) || typeof child.autopilotId !== 'string' || ids.has(child.autopilotId)) {
      throw new Error('each specialist must have a unique autopilotId');
    }
    ids.add(child.autopilotId);
    const expectedChildHorizon = {
      'evidence-integrity': 'all',
      'historical-review': 'past',
      'current-triage': 'now',
      'future-foresight': 'future'
    }[child.templateId] || blueprint.issue.timeHorizon;
    if (!/^ap-[a-f0-9]{16}$/.test(child.autopilotId) ||
        !SUPPORTED_TEMPLATES.has(child.templateId) ||
        child.schemaVersion !== '1.0' || child.version !== 1 ||
        child.parentFactoryId !== blueprint.factoryId ||
        typeof child.name !== 'string' || !child.name.trim() ||
        typeof child.mandate !== 'string' || !child.mandate.trim() ||
        typeof child.issueId !== 'string' || child.issueId !== blueprint.issue.issueId ||
        child.domain !== blueprint.issue.domain ||
        child.timeHorizon !== expectedChildHorizon ||
        !Array.isArray(child.workPlan) || child.workPlan.length === 0 ||
        !Array.isArray(child.deliverables) || child.deliverables.length === 0 ||
        !Array.isArray(child.evaluationMetrics) || child.evaluationMetrics.length === 0) {
      throw new Error('specialist identity or template metadata is invalid');
    }
    const { specFingerprint, ...specCore } = child;
    if (typeof specFingerprint !== 'string' || hash(JSON.stringify(specCore)) !== specFingerprint) {
      throw new Error('specialist fingerprint mismatch for ' + child.autopilotId);
    }
    if (!Array.isArray(child.capabilities) ||
        uniqueStrings(child.capabilities).length !== child.capabilities.length ||
        child.capabilities.some((capability) => !ALLOWED_CAPABILITIES.has(capability))) {
      throw new Error('specialist contains duplicate or out-of-allowlist capabilities');
    }
    if (!Number.isInteger(child.runtime?.maxToolCalls) || child.runtime.maxToolCalls < 0 ||
        child.runtime.maxToolCalls > blueprint.limits.maxToolCalls || child.runtime.maxToolCalls > 20 ||
        !Number.isInteger(child.runtime?.maxIterations) || child.runtime.maxIterations < 1 ||
        child.runtime.maxIterations > blueprint.limits.maxIterations || child.runtime.maxIterations > 5 ||
        !Number.isInteger(child.runtime?.timeoutSeconds) || child.runtime.timeoutSeconds < 1 ||
        child.runtime.timeoutSeconds > 300 || child.runtime.idempotencyRequired !== true ||
        child.runtime.cancellationSupported !== true) {
      throw new Error('specialist runtime limits are invalid');
    }
    if (child.status !== 'PROPOSED' || child.runtime?.mode !== 'ANALYSIS_ONLY' ||
        child.runtime?.maxChildAutopilots !== 0 || child.runtime?.maxDepth !== 1) {
      throw new Error('specialist runtime is outside the analysis-only policy');
    }
    if (!isRecord(child.permissions) ||
        child.permissions.readOnly !== true ||
        child.permissions.externalWritesAllowed !== false ||
        child.permissions.productionAccessAllowed !== false ||
        child.permissions.credentialAccessAllowed !== false ||
        child.permissions.policyChangesAllowed !== false ||
        child.permissions.selfModificationAllowed !== false) {
      throw new Error('specialist permissions are not read-only');
    }
    const approvalPolicy = child.approvalPolicy;
    if (!isRecord(approvalPolicy) ||
        approvalPolicy.approvalRequiredBeforeAnySideEffect !== true ||
        approvalPolicy.approvalRequiredBeforeHighOrCriticalRecommendationsAreActioned !== true ||
        approvalPolicy.reviewerMustBeIndependentFromRequester !== true ||
        approvalPolicy.approvalMustBindExactProposalFingerprint !== true ||
        approvalPolicy.approvalMustBeAuthenticatedByTrustedService !== true ||
        approvalPolicy.failClosedOnMissingOrExpiredApproval !== true) {
      throw new Error('specialist approval policy must require trusted independent authorization');
    }
    const forbidden = new Set(uniqueStrings(child.forbiddenCapabilities));
    if (REQUIRED_FORBIDDEN.some((capability) => !forbidden.has(capability))) {
      throw new Error('specialist is missing mandatory forbidden capabilities');
    }
    const childReferences = uniqueStrings(child.evidenceReferences);
    if (!Array.isArray(child.evidenceReferences) || child.evidenceReferences.length === 0 ||
        childReferences.length !== child.evidenceReferences.length ||
        childReferences.length > blueprint.limits.maxEvidenceReferences ||
        childReferences.some((reference) => !rootReferenceSet.has(reference))) {
      throw new Error('specialist evidence references must be unique and a bounded subset of registered issue evidence');
    }
  }
}

function normalizeVerification(result, expectedReferences, policy = {}) {
  if (!isRecord(result) || result.status !== 'PASS') {
    return { ok: false, reason: 'trusted evidence verification did not return PASS' };
  }
  const nowUtc = policy.nowUtc ?? new Date().toISOString();
  const maxRetrievalAgeSeconds = policy.maxRetrievalAgeSeconds ?? 172800;
  const maxFutureSkewSeconds = policy.maxFutureSkewSeconds ?? 300;
  const maxSourceAgeSeconds = policy.maxSourceAgeSeconds ?? null;
  if (!validUtc(nowUtc)) return { ok: false, reason: 'evidence policy nowUtc must be a valid UTC timestamp' };
  if (!Number.isInteger(maxRetrievalAgeSeconds) || maxRetrievalAgeSeconds < 1 || maxRetrievalAgeSeconds > 31_536_000) {
    return { ok: false, reason: 'maxRetrievalAgeSeconds must be an integer from 1 to 31536000' };
  }
  if (!Number.isInteger(maxFutureSkewSeconds) || maxFutureSkewSeconds < 0 || maxFutureSkewSeconds > 3600) {
    return { ok: false, reason: 'maxFutureSkewSeconds must be an integer from 0 to 3600' };
  }
  if (maxSourceAgeSeconds !== null && (!Number.isInteger(maxSourceAgeSeconds) || maxSourceAgeSeconds < 1 || maxSourceAgeSeconds > 31_536_000)) {
    return { ok: false, reason: 'maxSourceAgeSeconds must be null or an integer from 1 to 31536000' };
  }
  const nowMillis = Date.parse(nowUtc);
  const evidenceItems = Array.isArray(result.evidenceItems) ? result.evidenceItems : [];
  const itemsByReference = new Map();
  let totalCharacters = 0;

  for (const item of evidenceItems) {
    if (!isRecord(item) || typeof item.reference !== 'string' || itemsByReference.has(item.reference)) {
      return { ok: false, reason: 'evidence verifier returned an invalid or duplicate evidence item' };
    }
    const title = typeof item.title === 'string' ? item.title.trim() : '';
    const publisher = typeof item.publisher === 'string' ? item.publisher.trim() : '';
    const content = typeof item.content === 'string' ? item.content : '';
    const retrievedAtUtc = item.retrievedAtUtc;
    if (!title || title.length > 512 || !publisher || publisher.length > 256) {
      return { ok: false, reason: 'each evidence item requires a bounded title and publisher' };
    }
    if (!validUtc(retrievedAtUtc)) {
      return { ok: false, reason: 'each evidence item requires a valid UTC retrieval timestamp' };
    }
    const retrievedMillis = Date.parse(retrievedAtUtc);
    const retrievalAgeSeconds = (nowMillis - retrievedMillis) / 1000;
    if (retrievalAgeSeconds > maxRetrievalAgeSeconds) {
      return { ok: false, reason: 'evidence retrieval timestamp exceeds the configured maximum age' };
    }
    if (retrievalAgeSeconds < -maxFutureSkewSeconds) {
      return { ok: false, reason: 'evidence retrieval timestamp exceeds the permitted future clock skew' };
    }
    if (!content.trim() || content.length > MAX_EVIDENCE_ITEM_CHARS) {
      return { ok: false, reason: 'evidence content is empty or exceeds the per-source limit' };
    }
    totalCharacters += content.length;
    if (totalCharacters > MAX_EVIDENCE_TOTAL_CHARS) {
      return { ok: false, reason: 'combined evidence content exceeds the run input limit' };
    }
    const contentDigest = hash(content);
    if (typeof item.contentDigest !== 'string' || item.contentDigest.toLowerCase() !== contentDigest) {
      return { ok: false, reason: 'evidence content digest does not match its content' };
    }
    if (item.sourceDate !== null && item.sourceDate !== undefined) {
      if (typeof item.sourceDate !== 'string' || item.sourceDate.length > 128) {
        return { ok: false, reason: 'evidence sourceDate must be a bounded string or null' };
      }
      const sourceDate = item.sourceDate.trim();
      const sourceDateMillis = /^\d{4}-\d{2}-\d{2}$/.test(sourceDate)
        ? Date.parse(sourceDate + 'T00:00:00Z')
        : (validUtc(sourceDate) ? Date.parse(sourceDate) : Number.NaN);
      if (!Number.isFinite(sourceDateMillis) ||
          (sourceDate.length === 10 && new Date(sourceDateMillis).toISOString().slice(0, 10) !== sourceDate)) {
        return { ok: false, reason: 'evidence sourceDate must be a real YYYY-MM-DD date or UTC timestamp' };
      }
      if (sourceDateMillis > nowMillis + maxFutureSkewSeconds * 1000) {
        return { ok: false, reason: 'evidence sourceDate is later than the allowed current-time clock skew' };
      }
      if (sourceDateMillis > retrievedMillis + maxFutureSkewSeconds * 1000) {
        return { ok: false, reason: 'evidence sourceDate is later than its retrieval timestamp' };
      }
      if (maxSourceAgeSeconds !== null && (nowMillis - sourceDateMillis) / 1000 > maxSourceAgeSeconds) {
        return { ok: false, reason: 'evidence sourceDate exceeds the configured maximum source age' };
      }
    }
    if (item.url !== null && item.url !== undefined) {
      if (typeof item.url !== 'string' || item.url.length > 2048) {
        return { ok: false, reason: 'evidence url must be a bounded string or null' };
      }
      try {
        const parsedUrl = new URL(item.url);
        if (!['https:', 'http:'].includes(parsedUrl.protocol) || parsedUrl.username || parsedUrl.password) {
          return { ok: false, reason: 'evidence url must use http(s) and contain no embedded credentials' };
        }
      } catch {
        return { ok: false, reason: 'evidence url must be a valid absolute URL' };
      }
    }
    const sourceDate = typeof item.sourceDate === 'string' && item.sourceDate.trim() ? item.sourceDate.trim() : null;
    const url = typeof item.url === 'string' ? item.url : null;
    itemsByReference.set(item.reference, {
      reference: item.reference,
      title,
      publisher,
      sourceDate,
      retrievedAtUtc,
      url,
      content,
      contentDigest
    });
  }

  const receivedReferences = [...itemsByReference.keys()];
  const missing = expectedReferences.filter((reference) => !itemsByReference.has(reference));
  const extra = receivedReferences.filter((reference) => !expectedReferences.includes(reference));
  if (missing.length || extra.length || evidenceItems.length !== expectedReferences.length) {
    return {
      ok: false,
      reason: 'evidence verifier output does not exactly match the registered source set',
      missingReferences: missing,
      unexpectedReferences: extra
    };
  }

  const evidence = expectedReferences.map((reference) => itemsByReference.get(reference));
  const digests = Object.fromEntries(evidence.map((item) => [item.reference, item.contentDigest]));
  if (!isRecord(result.sourceDigests)) {
    return { ok: false, reason: 'evidence verifier must return a sourceDigests map' };
  }
  const digestKeys = Object.keys(result.sourceDigests);
  if (digestKeys.length !== expectedReferences.length ||
      expectedReferences.some((reference) => result.sourceDigests[reference] !== digests[reference])) {
    return { ok: false, reason: 'evidence verifier digest map does not exactly match the fetched content' };
  }

  const conflictAssessment = result.conflictAssessment;
  if (!isRecord(conflictAssessment) ||
      !['CLEAR', 'RESOLVED', 'UNRESOLVED', 'UNASSESSED'].includes(conflictAssessment.status) ||
      !Array.isArray(conflictAssessment.conflicts)) {
    return { ok: false, reason: 'trusted evidence verifier must provide an explicit conflictAssessment' };
  }
  if (conflictAssessment.status === 'UNASSESSED') {
    return { ok: false, reason: 'evidence conflict assessment is unavailable; fail closed' };
  }
  if (conflictAssessment.status === 'UNRESOLVED') {
    return { ok: false, reason: 'evidence contains unresolved contradictions; fail closed' };
  }
  if (conflictAssessment.status === 'CLEAR' && conflictAssessment.conflicts.length !== 0) {
    return { ok: false, reason: 'CLEAR conflictAssessment must contain an empty conflicts array' };
  }
  if (conflictAssessment.status === 'RESOLVED') {
    const conflictIds = conflictAssessment.conflicts.map((conflict) => isRecord(conflict) ? conflict.id : null);
    if (conflictAssessment.conflicts.length === 0 || conflictAssessment.conflicts.length > 50 ||
        new Set(conflictIds).size !== conflictIds.length ||
        conflictAssessment.conflicts.some((conflict) =>
          !isRecord(conflict) ||
          typeof conflict.id !== 'string' || !conflict.id.trim() || conflict.id.length > 128 ||
          !Array.isArray(conflict.references) || conflict.references.length < 2 || conflict.references.length > expectedReferences.length ||
          new Set(conflict.references).size !== conflict.references.length ||
          conflict.references.some((reference) => !expectedReferences.includes(reference)) ||
          typeof conflict.resolution !== 'string' || !conflict.resolution.trim() || conflict.resolution.length > 2000
        )) {
      return { ok: false, reason: 'RESOLVED conflictAssessment requires bounded conflicts with registered references and documented resolutions' };
    }
  }
  return {
    ok: true,
    verifiedReferences: expectedReferences,
    sourceDigests: digests,
    evidenceItems: evidence,
    conflictAssessment: {
      status: conflictAssessment.status,
      conflicts: conflictAssessment.conflicts.map((conflict) => ({
        id: conflict.id,
        references: [...conflict.references],
        resolution: conflict.resolution
      }))
    },
    freshnessPolicy: { nowUtc, maxRetrievalAgeSeconds, maxFutureSkewSeconds, maxSourceAgeSeconds }
  };
}

function validateReport(report, specialist, verifiedSet) {
  if (!isRecord(report) ||
      Object.keys(report).some((key) => !['status', 'summary', 'findings'].includes(key)) ||
      !REPORT_STATUSES.has(report.status) ||
      typeof report.summary !== 'string' || report.summary.trim() === '' || report.summary.length > 4000 ||
      !Array.isArray(report.findings) || report.findings.length > 50) {
    return { ok: false, reason: 'specialist report does not satisfy the required output contract' };
  }
  const findings = [];
  for (const [index, finding] of report.findings.entries()) {
    if (!isRecord(finding) ||
        Object.keys(finding).some((key) => !['claim', 'classification', 'evidenceReferences'].includes(key)) ||
        typeof finding.claim !== 'string' || finding.claim.trim() === '' ||
        !FINDING_CLASSES.has(finding.classification)) {
      return { ok: false, reason: 'finding ' + index + ' has invalid claim or classification fields' };
    }
    const references = uniqueStrings(finding.evidenceReferences);
    if (finding.claim.length > 4000 ||
        !Array.isArray(finding.evidenceReferences) ||
        finding.evidenceReferences.length > 20 ||
        references.length !== finding.evidenceReferences.length) {
      return { ok: false, reason: 'finding ' + index + ' exceeds text/reference bounds or contains duplicate references' };
    }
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
  const evidencePolicy = options.evidencePolicy ?? {};
  if (!isRecord(evidencePolicy)) throw new TypeError('evidencePolicy must be an object');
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
        runId, orchestratorVersion: AUTOPILOT_ORCHESTRATOR_VERSION, factoryId: blueprint.factoryId, blueprintFingerprint: blueprint.blueprintFingerprint,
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
        runId, orchestratorVersion: AUTOPILOT_ORCHESTRATOR_VERSION, factoryId: blueprint.factoryId, blueprintFingerprint: blueprint.blueprintFingerprint,
        status: controller.signal.aborted ? 'CANCELLED' : 'BLOCKED',
        createdAtUtc, completedAtUtc: new Date().toISOString(),
        evidenceVerification: null, reports, issues, stateHistory: history
      };
    }

    const verification = normalizeVerification(rawVerification, references, {
      ...evidencePolicy,
      ...(options.nowUtc ? { nowUtc: options.nowUtc } : {})
    });
    if (!verification.ok) {
      issues.push(verification.reason);
      addState(history, 'BLOCKED', verification.reason);
      return {
        runId, orchestratorVersion: AUTOPILOT_ORCHESTRATOR_VERSION, factoryId: blueprint.factoryId, blueprintFingerprint: blueprint.blueprintFingerprint,
        status: 'BLOCKED', createdAtUtc, completedAtUtc: new Date().toISOString(),
        evidenceVerification: verification, reports, issues, stateHistory: history
      };
    }

    addState(history, 'EVIDENCE_REVIEW', 'All registered source content and digests passed the pre-model integrity gate. The Evidence Integrity specialist is the first model reviewer.');
    const verifiedSet = new Set(verification.verifiedReferences);
    const children = blueprint.children;

    const executeOne = async (specialist) => {
      const idempotencyKey = hash(runId + ':' + blueprint.blueprintFingerprint + ':' + specialist.autopilotId);
      let lastError = null;
      for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
        try {
          const rawReport = await withTimeout(
            (signal) => adapters.executeSpecialist(specialist, {
              issue: blueprint.issue,
              verifiedEvidence: verification.verifiedReferences,
              evidenceItems: verification.evidenceItems,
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
              templateId: specialist.templateId,
              status: 'BLOCKED',
              issues: [checked.reason],
              report: null
            };
          }
          return {
            autopilotId: specialist.autopilotId,
            templateId: specialist.templateId,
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
        templateId: specialist.templateId,
        status: 'BLOCKED',
        issues: [lastError || 'specialist execution failed'],
        report: null
      };
    };

    const evidenceGate = await executeOne(children[0]);
    if (evidenceGate.status === 'PASS') {
      const citedReferences = new Set(
        (evidenceGate.report?.findings || []).flatMap((finding) => finding.evidenceReferences)
      );
      const uncoveredReferences = verification.verifiedReferences.filter((reference) => !citedReferences.has(reference));
      if (!evidenceGate.report || evidenceGate.report.findings.length === 0 || uncoveredReferences.length > 0) {
        evidenceGate.status = 'BLOCKED';
        evidenceGate.issues.push(
          uncoveredReferences.length
            ? 'Evidence Integrity report did not cite every registered source: ' + uncoveredReferences.join(', ')
            : 'Evidence Integrity report must contain at least one evidence-linked finding.'
        );
        evidenceGate.report = null;
      }
    }
    reports.push(evidenceGate);
    issues.push(...evidenceGate.issues);

    if (controller.signal.aborted) {
      addState(history, 'CANCELLED', 'Run cancelled during the Evidence Integrity specialist review; downstream specialists were not started.');
      return {
        runId,
        orchestratorVersion: AUTOPILOT_ORCHESTRATOR_VERSION, factoryId: blueprint.factoryId,
        blueprintFingerprint: blueprint.blueprintFingerprint,
        status: 'CANCELLED',
        createdAtUtc,
        completedAtUtc: new Date().toISOString(),
        evidenceVerification: {
          status: 'PASS',
          verifiedReferences: verification.verifiedReferences,
          sourceDigests: verification.sourceDigests,
          conflictAssessment: verification.conflictAssessment,
          freshnessPolicy: verification.freshnessPolicy,
          evidenceMetadata: verification.evidenceItems.map(({ reference, title, publisher, sourceDate, retrievedAtUtc, url, contentDigest }) => ({
            reference, title, publisher, sourceDate, retrievedAtUtc, url, contentDigest
          }))
        },
        evidenceIntegrityGate: evidenceGate,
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
    }

    if (evidenceGate.status !== 'PASS') {
      if (evidenceGate.issues.length === 0) issues.push('Evidence Integrity specialist returned ' + evidenceGate.status + '; downstream specialists are blocked.');
      addState(history, 'BLOCKED', 'Evidence Integrity specialist did not return PASS; no downstream specialist was executed.');
      return {
        runId,
        orchestratorVersion: AUTOPILOT_ORCHESTRATOR_VERSION, factoryId: blueprint.factoryId,
        blueprintFingerprint: blueprint.blueprintFingerprint,
        status: 'BLOCKED',
        createdAtUtc,
        completedAtUtc: new Date().toISOString(),
        evidenceVerification: {
          status: 'PASS',
          verifiedReferences: verification.verifiedReferences,
          sourceDigests: verification.sourceDigests,
          evidenceMetadata: verification.evidenceItems.map(({ reference, title, publisher, sourceDate, retrievedAtUtc, url, contentDigest }) => ({
            reference, title, publisher, sourceDate, retrievedAtUtc, url, contentDigest
          }))
        },
        evidenceIntegrityGate: evidenceGate,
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
    }

    addState(history, 'EVIDENCE_INTEGRITY_PASSED', 'Evidence Integrity specialist returned a schema-valid PASS report. Downstream analysis may begin.');
    addState(history, 'EXECUTING_SPECIALISTS', 'Run temporal and domain specialists with bounded concurrency.');
    const remainingChildren = children.slice(1);
    const outcomes = new Array(remainingChildren.length);
    let nextIndex = 0;

    const worker = async () => {
      while (!controller.signal.aborted) {
        const index = nextIndex;
        nextIndex += 1;
        if (index >= remainingChildren.length) return;
        outcomes[index] = await executeOne(remainingChildren[index]);
      }
    };

    const workers = Array.from({ length: Math.min(maxConcurrency, remainingChildren.length) }, () => worker());
    await Promise.all(workers);

    for (let index = 0; index < remainingChildren.length; index += 1) {
      outcomes[index] ||= {
        autopilotId: remainingChildren[index].autopilotId,
        templateId: remainingChildren[index].templateId,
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
        : (blueprint.status === 'PARTIAL' || outcomes.some((item) => item.status === 'PARTIAL'))
          ? 'PARTIAL'
          : 'COMPLETE';
    addState(history, status, 'Specialist reporting completed; this coordinator did not approve or initiate external side effects. Adapter enforcement is not independently verified.');
    return {
      runId,
      orchestratorVersion: AUTOPILOT_ORCHESTRATOR_VERSION, factoryId: blueprint.factoryId,
      blueprintFingerprint: blueprint.blueprintFingerprint,
      status,
      createdAtUtc,
      completedAtUtc: new Date().toISOString(),
      evidenceVerification: {
        status: 'PASS',
        verifiedReferences: verification.verifiedReferences,
        sourceDigests: verification.sourceDigests,
        conflictAssessment: verification.conflictAssessment,
        freshnessPolicy: verification.freshnessPolicy,
        evidenceMetadata: verification.evidenceItems.map(({ reference, title, publisher, sourceDate, retrievedAtUtc, url, contentDigest }) => ({
          reference, title, publisher, sourceDate, retrievedAtUtc, url, contentDigest
        }))
      },
      evidenceIntegrityGate: evidenceGate,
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
