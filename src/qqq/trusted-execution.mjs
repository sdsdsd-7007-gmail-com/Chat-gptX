import { createHash } from 'node:crypto';
import { canonicalize } from '../sin/evidence-integrity.mjs';
import { verifyDistinctApprovalSet } from '../sin/signed-authorization.mjs';

const strictly = pattern => Object.freeze({
  test: value => typeof value === 'string' && pattern.test(value)
});
const DIGEST = strictly(/^[a-f0-9]{64}$/);
const COMMIT = strictly(/^[a-f0-9]{40,64}$/);
const ID = strictly(/^[A-Za-z0-9._:-]{1,200}$/);
const isId = value => ID.test(value);
// Amazon S3 VersionId is an opaque UTF-8 value (up to 1,024 bytes), not a QQQ identifier.
// Preserve it byte-for-byte: do not trim, normalize Unicode, or restrict URL-safe punctuation.
const isOpaqueS3VersionId = value => {
  if (typeof value !== 'string' || value.length === 0) return false;
  const bytes = Buffer.from(value, 'utf8');
  return bytes.length <= 1024 && bytes.toString('utf8') === value;
};
const verifiedBindings = new WeakMap();

const sha256 = value => createHash('sha256').update(value).digest('hex');
const iso = value => typeof value === 'string' &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value;
const plainObject = value => value !== null && typeof value === 'object' &&
  (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);

function deny(reason) {
  return Object.freeze({ valid: false, reason });
}

function safeAuditReason(value, fallback = 'RECONCILIATION_REQUIRED') {
  const source = typeof value === 'string' ? value : fallback;
  const normalized = source.replace(/[^A-Za-z0-9._:-]/g, '_').slice(0, 200);
  return normalized || fallback;
}

function requestShape(request) {
  const allowed = new Set([
    'action', 'targetId', 'environment', 'repositoryId', 'sourceCommitSha',
    'buildArtifactSha256', 'configVersion', 'policyVersion', 'proposalContent',
    'evidenceManifest'
  ]);
  if (!plainObject(request) || Object.keys(request).some(key => !allowed.has(key)) ||
      [...allowed].some(key => !Object.prototype.hasOwnProperty.call(request, key))) {
    throw new TypeError('INVALID_QQQ_REQUEST_SHAPE');
  }
  return {
    action: request.action,
    targetId: request.targetId,
    environment: request.environment,
    repositoryId: request.repositoryId,
    sourceCommitSha: request.sourceCommitSha,
    buildArtifactSha256: request.buildArtifactSha256,
    configVersion: request.configVersion,
    policyVersion: request.policyVersion,
    proposalContent: request.proposalContent,
    evidenceManifest: request.evidenceManifest
  };
}

function normalizeEvidenceManifest(manifest, trustedNow) {
  if (!Array.isArray(manifest) || manifest.length < 1 || manifest.length > 1000) {
    throw new TypeError('EVIDENCE_MANIFEST_REQUIRED');
  }
  const allowed = new Set([
    'evidenceId', 'contentSha256', 'immutableVersionId',
    'provenanceSha256', 'observedAt', 'expiresAt'
  ]);
  const normalized = manifest.map(item => {
    if (!plainObject(item) || Object.keys(item).some(key => !allowed.has(key)) ||
        [...allowed].some(key => !Object.prototype.hasOwnProperty.call(item, key))) {
      throw new TypeError('EVIDENCE_MUST_BE_CONTENT_ADDRESSED_AND_IMMUTABLE');
    }
    if (!isId(item.evidenceId) || !DIGEST.test(item.contentSha256) ||
        !isOpaqueS3VersionId(item.immutableVersionId) || !DIGEST.test(item.provenanceSha256) ||
        !iso(item.observedAt) || !iso(item.expiresAt) ||
        Date.parse(item.observedAt) > Date.parse(trustedNow) ||
        Date.parse(item.expiresAt) <= Date.parse(trustedNow) ||
        Date.parse(item.expiresAt) <= Date.parse(item.observedAt)) {
      throw new TypeError('EVIDENCE_BINDING_INVALID_OR_STALE');
    }
    return Object.freeze({
      evidenceId: item.evidenceId,
      contentSha256: item.contentSha256,
      immutableVersionId: item.immutableVersionId,
      provenanceSha256: item.provenanceSha256,
      observedAt: item.observedAt,
      expiresAt: item.expiresAt
    });
  }).sort((a, b) => a.evidenceId < b.evidenceId ? -1 : a.evidenceId > b.evidenceId ? 1 : 0);
  if (new Set(normalized.map(item => item.evidenceId)).size !== normalized.length) {
    throw new TypeError('DUPLICATE_EVIDENCE_ID');
  }
  return Object.freeze(normalized);
}

function buildBinding({ request, target, policy, requester, trustedNow }) {
  const r = requestShape(request);
  if (!isId(r.action) || !isId(r.targetId) || r.environment !== 'staging' ||
      !isId(r.repositoryId) || !COMMIT.test(r.sourceCommitSha) ||
      !DIGEST.test(r.buildArtifactSha256) || !isId(r.configVersion) ||
      !isId(r.policyVersion) || !plainObject(r.proposalContent)) {
    throw new TypeError('INVALID_QQQ_PROPOSAL_BINDING');
  }
  if (!policy || policy.status !== 'ACTIVE' || policy.environment !== 'staging' ||
      !isId(policy.version) || policy.version !== r.policyVersion ||
      !isId(policy.audience) || !Array.isArray(policy.allowedRepositoryIds) ||
      !policy.allowedRepositoryIds.includes(r.repositoryId)) {
    throw new TypeError('TRUSTED_POLICY_MISMATCH');
  }
  const actionRule = policy.actions?.[r.action];
  if (!actionRule || !isId(actionRule.role) || !isId(actionRule.scope) ||
      !Number.isSafeInteger(actionRule.minimumApprovals) || actionRule.minimumApprovals < 2) {
    throw new TypeError('ACTION_POLICY_REQUIRES_TWO_DISTINCT_APPROVERS');
  }
  if (!target || target.status !== 'ACTIVE' || target.targetId !== r.targetId ||
      target.tenantId !== requester.tenantId || target.environment !== r.environment ||
      target.repositoryId !== r.repositoryId || target.configVersion !== r.configVersion) {
    throw new TypeError('TARGET_TENANT_ENVIRONMENT_OR_CONFIG_VERSION_MISMATCH');
  }
  if (typeof requester?.issuerId !== 'string' || !isId(requester.issuerId) ||
      typeof requester?.subjectId !== 'string' || !isId(requester.subjectId) ||
      requester.status !== 'ACTIVE' || typeof requester.tenantId !== 'string' ||
      !isId(requester.tenantId)) {
    throw new TypeError('AUTHENTICATED_REQUESTER_INVALID');
  }
  const evidenceManifest = normalizeEvidenceManifest(r.evidenceManifest, trustedNow);
  const evidenceManifestDigest = sha256(canonicalize(evidenceManifest));
  let proposalContentCanonical;
  try { proposalContentCanonical = canonicalize(r.proposalContent); }
  catch { throw new TypeError('PROPOSAL_CONTENT_NOT_CANONICAL_JSON'); }
  if (Buffer.byteLength(proposalContentCanonical, 'utf8') > 64 * 1024) {
    throw new TypeError('PROPOSAL_CONTENT_TOO_LARGE');
  }
  const proposalContent = JSON.parse(proposalContentCanonical);
  const proposalContentDigest = sha256(proposalContentCanonical);
  const proposalBinding = {
    contract: 'QQQ-PROPOSAL-BINDING-v1',
    action: r.action,
    targetId: r.targetId,
    tenantId: requester.tenantId,
    environment: r.environment,
    repositoryId: r.repositoryId,
    sourceCommitSha: r.sourceCommitSha,
    buildArtifactSha256: r.buildArtifactSha256,
    configVersion: r.configVersion,
    policyVersion: r.policyVersion,
    audience: policy.audience,
    proposalContentDigest,
    evidenceManifestDigest
  };
  const proposalDigest = sha256(canonicalize(proposalBinding));
  const requestDigest = sha256(canonicalize({
    ...proposalBinding,
    evidenceManifest,
    proposalContent: r.proposalContent
  }));
  return Object.freeze({
    ...proposalBinding,
    proposalDigest,
    requestDigest,
    evidenceManifest,
    evidenceManifestDigest,
    proposalContent,
    minimumApprovals: actionRule.minimumApprovals,
    requiredRole: actionRule.role,
    requiredScope: actionRule.scope,
    requesterIssuerId: requester.issuerId,
    requesterSubjectId: requester.subjectId,
    minEvidenceExpiry: evidenceManifest.reduce(
      (minimum, item) => Math.min(minimum, Date.parse(item.expiresAt)), Number.POSITIVE_INFINITY
    )
  });
}

function claimsMatch(payload, binding) {
  return payload && payload.requesterIssuerId === binding.requesterIssuerId &&
    payload.requesterSubjectId === binding.requesterSubjectId &&
    payload.proposalDigest === binding.proposalDigest &&
    payload.evidenceManifestDigest === binding.evidenceManifestDigest &&
    payload.repositoryId === binding.repositoryId &&
    payload.sourceCommitSha === binding.sourceCommitSha &&
    payload.buildArtifactSha256 === binding.buildArtifactSha256 &&
    payload.configVersion === binding.configVersion &&
    payload.policyVersion === binding.policyVersion &&
    payload.environment === binding.environment &&
    payload.tenantId === binding.tenantId &&
    payload.audience === binding.audience &&
    payload.action === binding.action &&
    payload.resourceId === binding.targetId;
}

/**
 * Verify a QQQ proposal against server-authenticated identity, current target
 * state, protected policy, Ed25519 approver attestations and the shared
 * acceptance/WORM coordinator. This function never executes the proposal.
 */
export function computeQqqProposalBinding(input = {}) {
  return buildBinding(input);
}

export async function verifyQqqApprovalSet({ request, attestations, trust } = {}) {
  try {
    if (!trust?.authenticatedPrincipal ||
        typeof trust.authenticatedPrincipal.issuerId !== 'string' ||
        typeof trust.authenticatedPrincipal.subjectId !== 'string' ||
        typeof trust.identityProvider?.getPrincipal !== 'function' ||
        typeof trust.targetRegistry?.getTarget !== 'function' ||
        typeof trust.policyProvider?.getPolicyForAction !== 'function' ||
        typeof trust.keyDirectory?.getKey !== 'function' ||
        typeof trust.evidenceVerifier?.verifyManifest !== 'function' ||
        typeof trust.trustedClock?.now !== 'function' ||
        typeof trust.acceptanceCoordinator?.acceptApproval !== 'function' ||
        typeof trust.approvalAudience !== 'string' || !trust.approvalAudience) {
      return deny('QQQ_TRUST_BOUNDARY_ADAPTERS_REQUIRED');
    }
    const authenticated = trust.authenticatedPrincipal;
    const [trustedNow, requester] = await Promise.all([
      trust.trustedClock.now(),
      trust.identityProvider.getPrincipal(authenticated.subjectId)
    ]);
    if (!iso(trustedNow)) return deny('TRUSTED_CLOCK_UNAVAILABLE');
    if (!requester || requester.subjectId !== authenticated.subjectId ||
        requester.issuerId !== authenticated.issuerId ||
        requester.tenantId !== authenticated.tenantId ||
        requester.status !== 'ACTIVE') {
      return deny('AUTHENTICATED_REQUESTER_IDENTITY_MISMATCH');
    }
    const [target, policy] = await Promise.all([
      trust.targetRegistry.getTarget(request?.targetId),
      trust.policyProvider.getPolicyForAction(request?.action)
    ]);
    if (!policy) return deny('TRUSTED_POLICY_MISMATCH');
    if (policy.audience !== trust.approvalAudience) return deny('TRUSTED_AUDIENCE_MISMATCH');
    const binding = buildBinding({ request, target, policy, requester, trustedNow });
    const evidence = await trust.evidenceVerifier.verifyManifest({
      manifest: binding.evidenceManifest,
      manifestDigest: binding.evidenceManifestDigest,
      expectedTenantId: binding.tenantId,
      expectedEnvironment: binding.environment,
      trustedNow
    });
    if (evidence?.valid !== true || evidence.manifestDigest !== binding.evidenceManifestDigest ||
        evidence.verifiedItemCount !== binding.evidenceManifest.length) {
      return deny('EVIDENCE_PROVENANCE_NOT_VERIFIED');
    }

    if (!Array.isArray(attestations) || attestations.length !== binding.minimumApprovals) {
      return deny('INSUFFICIENT_DISTINCT_APPROVALS');
    }
    const seen = new Set();
    for (const attestation of attestations) {
      const payload = attestation?.payload;
      if (!claimsMatch(payload, binding) || typeof payload.approverId !== 'string' ||
          payload.subjectId !== payload.approverId || typeof payload.approverIssuerId !== 'string') {
        return deny('APPROVAL_PROPOSAL_BINDING_MISMATCH');
      }
      const pair = payload.approverIssuerId + '\u0000' + payload.approverId;
      if (pair === binding.requesterIssuerId + '\u0000' + binding.requesterSubjectId ||
          seen.has(pair)) return deny('REQUESTER_OR_DUPLICATE_APPROVER');
      seen.add(pair);
      const approver = await trust.identityProvider.getPrincipal(payload.approverId);
      if (!approver || approver.subjectId !== payload.approverId ||
          approver.issuerId !== payload.approverIssuerId ||
          approver.tenantId !== binding.tenantId || approver.status !== 'ACTIVE') {
        return deny('APPROVER_ISSUER_SUBJECT_OR_TENANT_MISMATCH');
      }
    }

    // The shared verifier currently exposes a single authenticatedIssuerId
    // field. Correct it at this boundary using the authoritative principal
    // lookup, rather than accepting the caller-provided subject as an issuer.
    const acceptanceCoordinator = Object.freeze({
      async acceptApproval(input) {
        const principal = await trust.identityProvider.getPrincipal(input.subjectId);
        if (!principal || principal.subjectId !== input.subjectId ||
            principal.status !== 'ACTIVE' || typeof principal.issuerId !== 'string') {
          return deny('APPROVER_ISSUER_LOOKUP_FAILED');
        }
        return trust.acceptanceCoordinator.acceptApproval({
          ...input,
          authenticatedIssuerId: principal.issuerId
        });
      }
    });

    const verified = await verifyDistinctApprovalSet({
      attestations,
      minimum: binding.minimumApprovals,
      requesterId: binding.requesterSubjectId,
      expectedAction: binding.action,
      expectedResourceId: binding.targetId,
      requiredRole: binding.requiredRole,
      requiredScope: binding.requiredScope,
      expectedTenantId: binding.tenantId,
      expectedAudience: binding.audience,
      keyDirectory: trust.keyDirectory,
      identityProvider: trust.identityProvider,
      acceptanceCoordinator,
      trustedClock: trust.trustedClock
    });
    if (!verified.valid) return deny(verified.reason || 'QQQ_APPROVAL_VERIFICATION_FAILED');
    const acceptanceIds = verified.approvals.map(item => item.acceptanceId).sort();
    if (acceptanceIds.length !== binding.minimumApprovals ||
        acceptanceIds.some(id => typeof id !== 'string' || !isId(id))) {
      return deny('APPROVAL_ACCEPTANCE_LEDGER_NOT_FINAL');
    }
    verifiedBindings.set(verified.approvals, Object.freeze({
      binding,
      acceptanceIds: Object.freeze(acceptanceIds),
      requestFingerprint: sha256(canonicalize(requestShape(request)))
    }));
    return Object.freeze({
      valid: true,
      reason: 'QQQ_APPROVALS_VERIFIED_AND_ACCEPTANCE_LEDGER_FINAL',
      approvals: verified.approvals,
      proposalDigest: binding.proposalDigest,
      evidenceManifestDigest: binding.evidenceManifestDigest,
      acceptanceIds: Object.freeze(acceptanceIds),
      environment: 'staging'
    });
  } catch (error) {
    return deny(error?.message && /^[A-Z0-9_:-]+$/.test(error.message)
      ? error.message : 'QQQ_APPROVAL_VERIFICATION_FAILED_CLOSED');
  }
}

/**
 * Atomically create the QQQ execution record and action outbox only after
 * verifyQqqApprovalSet has returned its unforgeable in-process approval set.
 * The store must compare writer epoch and target config version in one
 * DynamoDB transaction and enforce uniqueness on executionId.
 */
export async function acceptQqqExecution({ request, verifiedApprovals, trust } = {}) {
  const provenance = verifiedBindings.get(verifiedApprovals);
  if (!provenance) return deny('VERIFIED_QQQ_APPROVAL_SET_REQUIRED');
  try {
    if (sha256(canonicalize(requestShape(request))) !== provenance.requestFingerprint) {
      return deny('QQQ_PROPOSAL_CHANGED_AFTER_APPROVAL');
    }
    if (typeof trust?.trustedClock?.now !== 'function' ||
        typeof trust?.executionStore?.getCurrentWriterEpoch !== 'function' ||
        typeof trust?.executionStore?.transactAcceptAndEnqueue !== 'function' ||
        typeof trust?.executionStore?.getExecution !== 'function' ||
        typeof trust?.executionStore?.markAcceptanceAuditPublished !== 'function' ||
        typeof trust?.executionAudit?.append !== 'function') {
      return deny('QQQ_DURABLE_EXECUTION_ADAPTERS_REQUIRED');
    }
    const trustedNow = await trust.trustedClock.now();
    if (!iso(trustedNow) || Date.parse(trustedNow) >= provenance.binding.minEvidenceExpiry) {
      return deny('TRUSTED_TIME_OR_EVIDENCE_FRESHNESS_FAILED');
    }
    const writer = await trust.executionStore.getCurrentWriterEpoch({ consistent: true });
    if (writer?.trusted !== true || writer.state !== 'ACTIVE' ||
        !Number.isSafeInteger(writer.writerEpoch) || writer.writerEpoch < 1) {
      return deny('TRUSTED_WRITER_EPOCH_UNAVAILABLE');
    }
    const b = provenance.binding;
    const executionId = sha256(canonicalize({
      contract: 'QQQ-EXECUTION-v1',
      proposalDigest: b.proposalDigest,
      acceptanceIds: provenance.acceptanceIds,
      requesterIssuerId: b.requesterIssuerId,
      requesterSubjectId: b.requesterSubjectId
    }));
    const record = Object.freeze({
      contract: 'QQQ-EXECUTION-v1',
      executionId,
      requestDigest: b.requestDigest,
      proposalDigest: b.proposalDigest,
      evidenceManifestDigest: b.evidenceManifestDigest,
      proposalContentDigest: b.proposalContentDigest,
      proposalContent: b.proposalContent,
      acceptanceIds: provenance.acceptanceIds,
      requesterIssuerId: b.requesterIssuerId,
      requesterSubjectId: b.requesterSubjectId,
      tenantId: b.tenantId,
      action: b.action,
      targetId: b.targetId,
      environment: b.environment,
      repositoryId: b.repositoryId,
      sourceCommitSha: b.sourceCommitSha,
      buildArtifactSha256: b.buildArtifactSha256,
      configVersion: b.configVersion,
      policyVersion: b.policyVersion,
      audience: b.audience,
      writerEpoch: writer.writerEpoch,
      acceptedAt: trustedNow,
      state: 'ACCEPTED'
    });
    const result = await trust.executionStore.transactAcceptAndEnqueue(record, {
      atomic: true,
      writerEpoch: writer.writerEpoch,
      expectedTarget: {
        targetId: b.targetId,
        tenantId: b.tenantId,
        environment: b.environment,
        repositoryId: b.repositoryId,
        configVersion: b.configVersion
      }
    });
    if (result?.accepted !== true || result.atomic !== true ||
        result.executionId !== executionId || result.requestDigest !== b.requestDigest ||
        result.writerEpoch !== writer.writerEpoch ||
        !['ACCEPTED', 'INVOCATION_PENDING', 'COMPLETED', 'RECONCILIATION_REQUIRED'].includes(result.state)) {
      return deny('ATOMIC_EXECUTION_ACCEPTANCE_NOT_CONFIRMED');
    }
    const auditedExecution = result.replay === true
      ? await trust.executionStore.getExecution({ executionId })
      : record;
    if (!auditedExecution || auditedExecution.contract !== 'QQQ-EXECUTION-v1' ||
        auditedExecution.executionId !== executionId ||
        auditedExecution.requestDigest !== b.requestDigest ||
        !iso(auditedExecution.acceptedAt)) {
      return deny('ATOMIC_EXECUTION_ACCEPTANCE_NOT_CONFIRMED');
    }
    const audit = await trust.executionAudit.append({
      execution: auditedExecution,
      eventType: 'ACCEPTED',
      actorId: b.requesterSubjectId,
      occurredAt: auditedExecution.acceptedAt
    });
    if (audit?.valid !== true || audit.published !== true ||
        typeof audit.eventId !== 'string' || !DIGEST.test(audit.eventDigest) ||
        typeof audit.objectVersionId !== 'string') {
      return deny('QQQ_ACCEPTANCE_WORM_AUDIT_PENDING');
    }
    const auditMarker = await trust.executionStore.markAcceptanceAuditPublished({
      executionId,
      eventId: audit.eventId,
      eventDigest: audit.eventDigest,
      objectVersionId: audit.objectVersionId,
      writerEpoch: writer.writerEpoch
    });
    if (auditMarker?.committed !== true ||
        auditMarker.eventId !== audit.eventId ||
        auditMarker.objectVersionId !== audit.objectVersionId) {
      return deny('QQQ_ACCEPTANCE_AUDIT_MARKER_NOT_CONFIRMED');
    }
    return Object.freeze({
      valid: true,
      accepted: true,
      executionId,
      requestDigest: b.requestDigest,
      writerEpoch: writer.writerEpoch,
      state: result.state,
      replay: result.replay === true,
      actionOutboxId: executionId,
      acceptanceAuditEventId: audit.eventId,
      acceptanceAuditObjectVersionId: audit.objectVersionId
    });
  } catch {
    return deny('QQQ_EXECUTION_ACCEPTANCE_FAILED_CLOSED');
  }
}

/**
 * Reconcile the independently enumerated QQQ WORM stream against the current
 * durable execution record. A ledger-only pass is insufficient: the active
 * execution state must have its matching lifecycle evidence.
 */
export async function reconcileQqqExecutionAudit({ executionId, trust } = {}) {
  if (!isId(executionId) ||
      typeof trust?.executionStore?.getExecution !== 'function' ||
      typeof trust?.executionAudit?.reconcile !== 'function') {
    return deny('QQQ_EXECUTION_AUDIT_RECONCILIATION_ADAPTERS_REQUIRED');
  }
  try {
    const execution = await trust.executionStore.getExecution({ executionId });
    if (!execution || execution.executionId !== executionId) {
      return deny('QQQ_EXECUTION_RECORD_NOT_FOUND');
    }
    return await trust.executionAudit.reconcile({
      expectedExecutionId: executionId,
      expectedExecutionRecord: execution
    });
  } catch {
    return deny('QQQ_EXECUTION_AUDIT_RECONCILIATION_FAILED_CLOSED');
  }
}

/**
 * Retry the durable acceptance event when the execution transaction committed
 * but the WORM publication or its DynamoDB commit marker was unavailable.
 * This recovery path reads the accepted record; it does not recreate approval
 * decisions or consume another nonce.
 */
export async function retryQqqAcceptanceAudit({ executionId, trust } = {}) {
  const store = trust?.executionStore;
  if (!isId(executionId) || typeof store?.getExecution !== 'function' ||
      typeof store?.getExecutionOutbox !== 'function' ||
      typeof store?.getCurrentWriterEpoch !== 'function' ||
      typeof store?.markAcceptanceAuditPublished !== 'function' ||
      typeof trust?.executionAudit?.append !== 'function') {
    return deny('QQQ_ACCEPTANCE_AUDIT_RETRY_ADAPTERS_REQUIRED');
  }
  try {
    const [execution, outbox, writer] = await Promise.all([
      store.getExecution({ executionId }),
      store.getExecutionOutbox({ executionId }),
      store.getCurrentWriterEpoch({ consistent: true })
    ]);
    if (!execution || execution.contract !== 'QQQ-EXECUTION-v1' ||
        execution.executionId !== executionId || !outbox ||
        outbox.executionId !== executionId ||
        outbox.writerEpoch !== execution.writerEpoch ||
        writer?.trusted !== true || writer.state !== 'ACTIVE' ||
        writer.writerEpoch !== execution.writerEpoch) {
      return deny('QQQ_ACCEPTANCE_AUDIT_RETRY_BINDING_INVALID');
    }
    const published = await trust.executionAudit.append({
      execution,
      eventType: 'ACCEPTED',
      actorId: execution.requesterSubjectId,
      occurredAt: execution.acceptedAt
    });
    if (published?.valid !== true || published.published !== true) {
      return deny('QQQ_ACCEPTANCE_WORM_AUDIT_PENDING');
    }
    const marker = await store.markAcceptanceAuditPublished({
      executionId,
      eventId: published.eventId,
      eventDigest: published.eventDigest,
      objectVersionId: published.objectVersionId,
      writerEpoch: writer.writerEpoch
    });
    if (marker?.committed !== true ||
        marker.eventId !== published.eventId ||
        marker.objectVersionId !== published.objectVersionId) {
      return deny('QQQ_ACCEPTANCE_AUDIT_MARKER_NOT_CONFIRMED');
    }
    return Object.freeze({
      valid: true, published: true, executionId,
      eventId: published.eventId, objectVersionId: published.objectVersionId,
      replay: true
    });
  } catch {
    return deny('QQQ_ACCEPTANCE_AUDIT_RETRY_FAILED_CLOSED');
  }
}

/**
 * Publish a lifecycle event only from its transactionally persisted DynamoDB
 * audit-outbox intent. WORM append is idempotent; its exact object-version
 * receipt is then committed back to the durable event row.
 */
async function publishQqqAuditIntent({ executionId, eventSequence, trust } = {}) {
  const store = trust?.executionStore;
  const audit = trust?.executionAudit;
  if (!isId(executionId) || !Number.isSafeInteger(eventSequence) || eventSequence < 1 ||
      typeof store?.getAuditEvent !== 'function' ||
      typeof store?.getExecution !== 'function' ||
      typeof store?.getCurrentWriterEpoch !== 'function' ||
      typeof store?.markAuditEventPublished !== 'function' ||
      typeof audit?.append !== 'function') return { valid: false, reason: 'AUDIT_OUTBOX_ADAPTER_REQUIRED' };
  try {
    const intent = await store.getAuditEvent({ executionId, eventSequence });
    if (!intent || intent.entityType !== 'QQQ_EXECUTION_AUDIT_OUTBOX' ||
        intent.executionId !== executionId || intent.eventSequence !== eventSequence) {
      return { valid: false, reason: 'AUDIT_INTENT_NOT_FOUND_OR_MISMATCHED' };
    }
    if (intent.state === 'PUBLISHED') {
      return {
        valid: true, published: true, eventId: intent.eventId,
        eventDigest: intent.eventDigest, objectVersionId: intent.objectVersionId,
        eventSequence, eventType: intent.eventType, replay: true
      };
    }
    if (intent.state !== 'READY') {
      return { valid: false, reason: safeAuditReason('AUDIT_INTENT_STATE_INVALID:' + String(intent.state)) };
    }
    const [execution, writer] = await Promise.all([
      store.getExecution({ executionId }),
      store.getCurrentWriterEpoch({ consistent: true })
    ]);
    if (!execution || execution.executionId !== executionId ||
        execution.contract !== 'QQQ-EXECUTION-v1' ||
        execution.writerEpoch !== intent.writerEpoch ||
        writer?.trusted !== true || writer.state !== 'ACTIVE' ||
        !Number.isSafeInteger(writer.writerEpoch) || writer.writerEpoch < 1) {
      return { valid: false, reason: 'AUDIT_EXECUTION_OR_ACTIVE_WRITER_BINDING_INVALID' };
    }

    const appendInput = {
      execution,
      eventType: intent.eventType,
      actorId: intent.actorId,
      outcomeDigest: intent.outcomeDigest ?? null,
      occurredAt: intent.occurredAt
    };
    if (intent.workerId !== null && intent.workerId !== undefined) {
      appendInput.workerId = intent.workerId;
    }
    if (intent.fencingToken !== null && intent.fencingToken !== undefined) {
      appendInput.fencingToken = intent.fencingToken;
    }
    if (intent.reason !== null && intent.reason !== undefined) {
      appendInput.reason = intent.reason;
    }
    const published = await audit.append(appendInput);
    if (published?.valid !== true || published.published !== true ||
        published.eventSequence !== eventSequence ||
        typeof published.eventId !== 'string' || !DIGEST.test(published.eventDigest) ||
        typeof published.objectVersionId !== 'string' || !published.objectVersionId) {
      return { valid: false, reason: published?.reason || 'AUDIT_WORM_PUBLICATION_OR_SEQUENCE_INVALID' };
    }

    const marker = await store.markAuditEventPublished({
      executionId, eventSequence,
      eventId: published.eventId,
      eventDigest: published.eventDigest,
      objectVersionId: published.objectVersionId,
      writerEpoch: writer.writerEpoch
    });
    if (marker?.published !== true || marker.eventId !== published.eventId ||
        marker.objectVersionId !== published.objectVersionId) {
      return { valid: false, reason: 'AUDIT_WORM_RECEIPT_NOT_COMMITTED' };
    }
    return { ...published, valid: true, published: true };
  } catch (error) {
    const errorName = safeAuditReason(String(error?.name || 'UNKNOWN'), 'UNKNOWN');
    return { valid: false, reason: 'AUDIT_PUBLISH_EXCEPTION:' + errorName };
  }
}

async function drainQqqAuditOutbox({ executionId, trust, limit = 100 } = {}) {
  const store = trust?.executionStore;
  if (!isId(executionId) || typeof store?.listPendingAuditEvents !== 'function') {
    return { valid: false, published: [] };
  }
  try {
    const listed = await store.listPendingAuditEvents({ executionId, limit });
    if (!Array.isArray(listed?.events)) return { valid: false, published: [] };
    const pending = [...listed.events].sort((a, b) => a.eventSequence - b.eventSequence);
    const published = [];
    for (const intent of pending) {
      const result = await publishQqqAuditIntent({
        executionId, eventSequence: intent.eventSequence, trust
      });
      if (result?.valid !== true) {
        return {
          valid: false, published, pendingEventSequence: intent.eventSequence,
          failureReason: result?.reason || 'AUDIT_PUBLISH_FAILED'
        };
      }
      published.push(result);
    }
    return { valid: true, published };
  } catch {
    return { valid: false, published: [] };
  }
}

/**
 * Recovery entry point for a scheduled staging audit publisher. It can safely
 * replay pending WORM writes after a process crash because event intent,
 * sequence, time, digest and event identity were committed with the state
 * transition itself.
 */
export async function retryQqqLifecycleAudit({ executionId, trust, limit = 100 } = {}) {
  const store = trust?.executionStore;
  if (!isId(executionId) ||
      typeof store?.getExecution !== 'function' ||
      typeof store?.listPendingAuditEvents !== 'function') {
    return deny('QQQ_LIFECYCLE_AUDIT_RETRY_ADAPTERS_REQUIRED');
  }
  try {
    const execution = await store.getExecution({ executionId });
    if (!execution || execution.contract !== 'QQQ-EXECUTION-v1' ||
        execution.executionId !== executionId || execution.environment !== 'staging') {
      return deny('QQQ_LIFECYCLE_AUDIT_RETRY_BINDING_INVALID');
    }
    const drained = await drainQqqAuditOutbox({ executionId, trust, limit });
    return Object.freeze({
      valid: drained.valid,
      published: drained.published.length,
      eventIds: Object.freeze(drained.published.map(event => event.eventId)),
      pendingEventSequence: drained.pendingEventSequence ?? null,
      reason: drained.valid ? 'QQQ_LIFECYCLE_AUDIT_OUTBOX_DRAINED' : 'QQQ_LIFECYCLE_AUDIT_PENDING'
    });
  } catch {
    return deny('QQQ_LIFECYCLE_AUDIT_RETRY_FAILED_CLOSED');
  }
}

/**
 * Dispatch one already accepted execution. The target adapter MUST provide
 * idempotency by executionId and enforce the supplied writer fencing token.
 * Unknown external outcomes are quarantined; they are never blindly retried.
 */
export async function dispatchQqqExecution({
  executionId, workerId, trust, targetAdapter, leaseMs = 30_000
} = {}) {
  const store = trust?.executionStore;
  const audit = trust?.executionAudit;
  if (!isId(executionId) || !isId(workerId) || !Number.isSafeInteger(leaseMs) ||
      leaseMs < 1 || typeof trust?.trustedClock?.now !== 'function' ||
      typeof store?.getCurrentWriterEpoch !== 'function' ||
      typeof store?.getExecution !== 'function' ||
      typeof store?.claimExecution !== 'function' ||
      typeof store?.completeExecution !== 'function' ||
      typeof store?.recordTargetApplied !== 'function' ||
      typeof store?.markReconciliationRequired !== 'function' ||
      typeof store?.getAuditEvent !== 'function' ||
      typeof store?.listPendingAuditEvents !== 'function' ||
      typeof store?.markAuditEventPublished !== 'function' ||
      typeof audit?.append !== 'function' ||
      typeof audit?.reconcile !== 'function' ||
      typeof targetAdapter?.lookupByIdempotencyKey !== 'function' ||
      typeof targetAdapter?.applyOnce !== 'function') {
    return deny('QQQ_EXECUTION_DISPATCH_ADAPTERS_REQUIRED');
  }

  async function holdForReconciliation({
    execution, reason, fencingToken, actorId, at, worker
  }) {
    const held = await store.markReconciliationRequired({
      executionId,
      workerId: worker,
      writerEpoch: execution.writerEpoch,
      fencingToken,
      reason: safeAuditReason(reason),
      at
    });
    if (held?.marked !== true) return deny('RECONCILIATION_HOLD_NOT_CONFIRMED');
    const drained = await drainQqqAuditOutbox({ executionId, trust });
    const intent = held.auditEventSequence
      ? await store.getAuditEvent({ executionId, eventSequence: held.auditEventSequence })
      : null;
    const event = drained.valid && intent?.state === 'PUBLISHED' ? intent : null;
    return Object.freeze({
      valid: false,
      reason: event?.state === 'PUBLISHED' ? 'RECONCILIATION_REQUIRED' : 'RECONCILIATION_AUDIT_PENDING',
      auditFailureReason: drained.failureReason || null,
      executionId,
      auditEventId: event?.eventId || null,
      auditObjectVersionId: event?.objectVersionId || null
    });
  }

  let claim;
  try {
    const existing = await store.getExecution({ executionId });
    if (!existing || existing.contract !== 'QQQ-EXECUTION-v1') {
      return deny('QQQ_EXECUTION_RECORD_NOT_FOUND');
    }

    // A completed mutation is never re-dispatched. Retry only its immutable
    // terminal event until the WORM ledger can confirm it.
    if (existing.state === 'COMPLETED') {
      const drained = await drainQqqAuditOutbox({ executionId, trust });
      const completedSequence = Number.isSafeInteger(existing.fencingToken)
        ? existing.fencingToken * 3 : null;
      const completedIntent = completedSequence
        ? await store.getAuditEvent({ executionId, eventSequence: completedSequence })
        : null;
      return drained.valid && completedIntent?.state === 'PUBLISHED'
        ? Object.freeze({ valid: true, completed: true, executionId,
            auditEventId: completedIntent.eventId,
            auditObjectVersionId: completedIntent.objectVersionId,
            replayedAudit: true })
        : deny('QQQ_COMPLETION_AUDIT_PENDING');
    }

    // Unknown outcomes are quarantined. This path retries the immutable hold
    // event only; an operator-led reconciliation remains a separate decision.
    if (existing.state === 'RECONCILIATION_REQUIRED') {
      await drainQqqAuditOutbox({ executionId, trust });
      const reconciliationSequence = Number.isSafeInteger(existing.fencingToken)
        ? existing.fencingToken * 3 : null;
      const reconciliationIntent = reconciliationSequence
        ? await store.getAuditEvent({ executionId, eventSequence: reconciliationSequence })
        : null;
      return Object.freeze({
        valid: false,
        reason: 'RECONCILIATION_REQUIRED',
        executionId,
        auditEventId: reconciliationIntent?.eventId || null,
        auditObjectVersionId: reconciliationIntent?.objectVersionId || null
      });
    }

    const now = await trust.trustedClock.now();
    if (!iso(now)) return deny('TRUSTED_CLOCK_UNAVAILABLE');
    if (!iso(existing.acceptedAt) || Date.parse(now) < Date.parse(existing.acceptedAt)) {
      return deny('TRUSTED_CLOCK_PRECEDES_EXECUTION_ACCEPTANCE');
    }
    const writer = await store.getCurrentWriterEpoch({ consistent: true });
    if (writer?.trusted !== true || writer.state !== 'ACTIVE' ||
        !Number.isSafeInteger(writer.writerEpoch) || writer.writerEpoch < 1) {
      return deny('TRUSTED_WRITER_EPOCH_UNAVAILABLE');
    }
    const leaseUntil = new Date(Date.parse(now) + leaseMs).toISOString();
    claim = await store.claimExecution({
      executionId, workerId, now, leaseUntil, expectedWriterEpoch: writer.writerEpoch
    });
    if (claim?.claimed !== true || claim.executionId !== executionId ||
        !Number.isSafeInteger(claim.fencingToken) || claim.fencingToken < 1 ||
        claim.writerEpoch !== writer.writerEpoch || claim.record?.executionId !== executionId) {
      return deny('EXECUTION_CLAIM_OR_FENCING_FAILED');
    }

    const common = {
      executionId,
      idempotencyKey: executionId,
      requestDigest: claim.record.requestDigest,
      targetId: claim.record.targetId,
      writerEpoch: writer.writerEpoch,
      fencingToken: claim.fencingToken,
      proposalContentDigest: claim.record.proposalContentDigest
    };

    // No target call occurs before the claim itself has a verified WORM event.
    const claimAudit = await publishQqqAuditIntent({
      executionId, eventSequence: claim.auditEventSequence, trust
    });
    if (claimAudit?.valid !== true) {
      return holdForReconciliation({
        execution: claim.record, reason: claimAudit?.reason || 'CLAIM_AUDIT_PUBLISH_FAILED',
        fencingToken: claim.fencingToken, actorId: workerId, at: now, worker: workerId
      });
    }
    let ledgerCheck;
    try {
      ledgerCheck = await audit.reconcile({
        expectedExecutionId: executionId,
        expectedExecutionRecord: claim.record
      });
    } catch {
      ledgerCheck = { valid: false };
    }
    if (ledgerCheck?.valid !== true || ledgerCheck.reconciled !== true) {
      return holdForReconciliation({
        execution: claim.record, reason: 'WORM_EXECUTION_BINDING_NOT_VERIFIED',
        fencingToken: claim.fencingToken, actorId: workerId, at: now, worker: workerId
      });
    }

    let storedProposalDigest;
    try {
      storedProposalDigest = sha256(canonicalize(claim.record.proposalContent));
    } catch {
      return holdForReconciliation({
        execution: claim.record, reason: 'PERSISTED_PROPOSAL_CONTENT_INVALID',
        fencingToken: claim.fencingToken, actorId: workerId, at: now, worker: workerId
      });
    }
    if (!DIGEST.test(claim.record.proposalContentDigest) ||
        storedProposalDigest !== claim.record.proposalContentDigest ||
        !DIGEST.test(claim.record.proposalDigest)) {
      return holdForReconciliation({
        execution: claim.record, reason: 'PERSISTED_PROPOSAL_CONTENT_DIGEST_MISMATCH',
        fencingToken: claim.fencingToken, actorId: workerId, at: now, worker: workerId
      });
    }

    let lookup;
    try {
      lookup = await targetAdapter.lookupByIdempotencyKey(common);
    } catch {
      lookup = { outcome: 'UNKNOWN' };
    }

    let result;
    if (lookup?.outcome === 'APPLIED') {
      if (lookup.proposalContentDigest !== claim.record.proposalContentDigest) {
        return holdForReconciliation({
          execution: claim.record, reason: 'TARGET_IDEMPOTENCY_CONTENT_BINDING_MISMATCH',
          fencingToken: claim.fencingToken, actorId: workerId, at: now, worker: workerId
        });
      }
      result = lookup.result;
    } else if (lookup?.outcome === 'NOT_APPLIED') {
      try {
        const applied = await targetAdapter.applyOnce({
          ...common,
          action: claim.record.action,
          environment: claim.record.environment,
          repositoryId: claim.record.repositoryId,
          sourceCommitSha: claim.record.sourceCommitSha,
          buildArtifactSha256: claim.record.buildArtifactSha256,
          configVersion: claim.record.configVersion,
          proposalDigest: claim.record.proposalDigest,
          evidenceManifestDigest: claim.record.evidenceManifestDigest,
          proposalContentDigest: claim.record.proposalContentDigest,
          proposalContent: claim.record.proposalContent
        });
        if (applied?.applied !== true || applied.idempotencyKey !== executionId ||
            applied.proposalContentDigest !== claim.record.proposalContentDigest) {
          throw new Error('TARGET_IDEMPOTENCY_RESULT_NOT_CONFIRMED');
        }
        result = applied.result;
      } catch {
        return holdForReconciliation({
          execution: claim.record, reason: 'TARGET_OUTCOME_UNKNOWN',
          fencingToken: claim.fencingToken, actorId: workerId, at: now, worker: workerId
        });
      }
    } else {
      return holdForReconciliation({
        execution: claim.record, reason: 'TARGET_OUTCOME_UNKNOWN',
        fencingToken: claim.fencingToken, actorId: workerId, at: now, worker: workerId
      });
    }

    // Record the externally observed application before completing the durable
    // execution state. A failed audit leaves the action held for reconciliation.
    const completedAt = await trust.trustedClock.now();
    if (!iso(completedAt) || Date.parse(completedAt) < Date.parse(now)) {
      return holdForReconciliation({
        execution: claim.record, reason: 'TRUSTED_CLOCK_INVALID_AT_COMPLETION',
        fencingToken: claim.fencingToken, actorId: workerId, at: now, worker: workerId
      });
    }
    const targetApplied = await store.recordTargetApplied({
      ...common, workerId, result, occurredAt: completedAt
    });
    if (targetApplied?.recorded !== true || targetApplied.executionId !== executionId ||
        targetApplied.fencingToken !== claim.fencingToken ||
        !Number.isSafeInteger(targetApplied.auditEventSequence)) {
      return holdForReconciliation({
        execution: claim.record, reason: 'TARGET_APPLIED_DURABLE_INTENT_NOT_CONFIRMED',
        fencingToken: claim.fencingToken, actorId: workerId, at: completedAt, worker: workerId
      });
    }
    const targetAppliedAudit = await publishQqqAuditIntent({
      executionId, eventSequence: targetApplied.auditEventSequence, trust
    });
    if (targetAppliedAudit?.valid !== true) {
      return holdForReconciliation({
        execution: claim.record, reason: targetAppliedAudit?.reason || 'TARGET_APPLIED_AUDIT_FAILED',
        fencingToken: claim.fencingToken, actorId: workerId, at: completedAt, worker: workerId
      });
    }
    const completion = await store.completeExecution({
      ...common, workerId, result, completedAt
    });
    if (completion?.completed !== true || completion.executionId !== executionId ||
        completion.fencingToken !== claim.fencingToken) {
      return holdForReconciliation({
        execution: claim.record, reason: 'COMPLETION_NOT_CONFIRMED_AFTER_TARGET_APPLIED',
        fencingToken: claim.fencingToken, actorId: workerId,
        at: completedAt, worker: workerId
      });
    }

    const completionAudit = Number.isSafeInteger(completion.auditEventSequence)
      ? await publishQqqAuditIntent({
          executionId, eventSequence: completion.auditEventSequence, trust
        })
      : null;
    if (completionAudit?.valid !== true) return deny('QQQ_COMPLETION_AUDIT_PENDING:' + (completionAudit?.reason || 'AUDIT_PUBLISH_FAILED'));

    return Object.freeze({
      valid: true,
      completed: true,
      executionId,
      writerEpoch: writer.writerEpoch,
      fencingToken: claim.fencingToken,
      recoveredByIdempotencyLookup: lookup?.outcome === 'APPLIED',
      auditEventIds: Object.freeze([
        claimAudit.eventId, targetAppliedAudit.eventId, completionAudit.eventId
      ]),
      auditObjectVersionIds: Object.freeze([
        claimAudit.objectVersionId, targetAppliedAudit.objectVersionId,
        completionAudit.objectVersionId
      ])
    });
  } catch {
    if (claim?.claimed === true) {
      try {
        const now = await trust.trustedClock.now();
        return await holdForReconciliation({
          execution: claim.record, reason: 'DISPATCH_FAILURE_UNKNOWN',
          fencingToken: claim.fencingToken, actorId: workerId, at: now, worker: workerId
        });
      } catch {}
    }
    return deny('QQQ_EXECUTION_DISPATCH_FAILED_CLOSED');
  }
}
