import { createHash } from 'node:crypto';
import { canonicalize } from './evidence-integrity.mjs';

const sha256 = value => createHash('sha256').update(canonicalize(value), 'utf8').digest('hex');
const iso = value => typeof value === 'string' && Number.isFinite(Date.parse(value)) &&
  new Date(value).toISOString() === value;
const id = value => typeof value === 'string' && /^[A-Za-z0-9._:-]{1,200}$/.test(value);
const hash = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);

async function readTrustedTime(clock) {
  try {
    const value = await clock?.now?.();
    return iso(value) ? value : null;
  } catch {
    return null;
  }
}

const RETENTION_POLICY_FIELDS = [
  'nonceRetentionMs', 'maxOutboxLifetimeMs', 'maxClockSkewMs',
  'maxFailoverUncertaintyMs', 'safetyMarginMs'
];

function minimumRetainUntil(record, policy) {
  if (!policy || policy.approved !== true || !id(policy.policyId) ||
      RETENTION_POLICY_FIELDS.some(field => !Number.isSafeInteger(policy[field]) || policy[field] < 0) ||
      policy.nonceRetentionMs < 1 || policy.maxOutboxLifetimeMs < 1) return null;
  const margin = policy.maxClockSkewMs + policy.maxFailoverUncertaintyMs + policy.safetyMarginMs;
  if (!Number.isSafeInteger(margin)) return null;
  const issued = Date.parse(record.issuedAt);
  const expires = Date.parse(record.expiresAt);
  const required = Math.max(
    expires + margin,
    issued + policy.nonceRetentionMs + policy.safetyMarginMs,
    issued + policy.maxOutboxLifetimeMs + policy.safetyMarginMs
  );
  return Number.isSafeInteger(required) && Math.abs(required) <= 8.64e15 ? new Date(required).toISOString() : null;
}

const REQUEST_FIELDS = [
  'authenticatedIssuerId', 'tenantId', 'subjectId', 'action', 'resourceId',
  'audience', 'nonce', 'issuedAt', 'expiresAt', 'writerEpoch', 'attestationDigest'
];

/**
 * Build a deterministic acceptance identity from server-authenticated identity,
 * the complete signed request context, and the fenced writer epoch.
 * Call only after signature and identity verification.
 */
export function createAcceptanceRecord(input = {}) {
  if (!input || typeof input !== 'object') return { valid: false, reason: 'INVALID_ACCEPTANCE_INPUT' };
  const payload = {};
  for (const field of REQUEST_FIELDS) payload[field] = input[field];
  if (!id(payload.authenticatedIssuerId) || !id(payload.tenantId) || !id(payload.subjectId) ||
      !id(payload.action) || !id(payload.resourceId) || !id(payload.audience) ||
      !id(payload.nonce) || !iso(payload.issuedAt) || !iso(payload.expiresAt) ||
      Date.parse(payload.expiresAt) <= Date.parse(payload.issuedAt) ||
      !Number.isSafeInteger(payload.writerEpoch) || payload.writerEpoch < 1 || !hash(payload.attestationDigest)) {
    return { valid: false, reason: 'INVALID_ACCEPTANCE_BINDING' };
  }
  const requestDigest = sha256(payload);
  const acceptanceId = sha256({ contract: 'SIN-APPROVAL-ACCEPTANCE-v1', ...payload, requestDigest });
  return {
    valid: true,
    record: Object.freeze({
      contract: 'SIN-APPROVAL-ACCEPTANCE-v1',
      ...payload,
      requestDigest,
      acceptanceId
    })
  };
}

/**
 * Durable acceptance protocol.
 * transactAcceptance MUST atomically insert the issuer-scoped nonce record and
 * outbox row under the supplied writerEpoch. appendOrGet MUST be idempotent by
 * acceptanceId and reject a different eventDigest for an existing ID.
 * No success is returned until the exact WORM object version has verified
 * Compliance retention and the outbox has been marked committed.
 */
export async function publishApprovalAcceptance({ record, nonceOutboxStore, wormAudit, logger, retentionPolicy, trustedClock } = {}) {
  if (!record || record.contract !== 'SIN-APPROVAL-ACCEPTANCE-v1' ||
      !hash(record.requestDigest) || !hash(record.acceptanceId) ||
      typeof nonceOutboxStore?.transactAcceptance !== 'function' ||
      typeof nonceOutboxStore?.markLedgerCommitted !== 'function' ||
      typeof wormAudit?.appendOrGet !== 'function' ||
      typeof wormAudit?.verifyRetention !== 'function') {
    return { valid: false, reason: 'ACCEPTANCE_ADAPTERS_REQUIRED' };
  }
  const rebuilt = createAcceptanceRecord(Object.fromEntries(REQUEST_FIELDS.map(field => [field, record[field]])));
  if (!rebuilt.valid || canonicalize(rebuilt.record) !== canonicalize(record) ||
      rebuilt.record.requestDigest !== record.requestDigest || rebuilt.record.acceptanceId !== record.acceptanceId) {
    return { valid: false, reason: 'ACCEPTANCE_RECORD_TAMPERED' };
  }

  const minimumRetention = minimumRetainUntil(record, retentionPolicy);
  if (!minimumRetention) return { valid: false, reason: 'APPROVED_RETENTION_POLICY_REQUIRED' };
  const trustedNow = await readTrustedTime(trustedClock);
  if (!trustedNow) return { valid: false, reason: 'TRUSTED_CLOCK_UNAVAILABLE' };

  let phase = 'NONCE_OUTBOX_TRANSACTION';
  try {
    const transaction = await nonceOutboxStore.transactAcceptance(record, {
      condition: 'attribute_not_exists',
      writerEpoch: record.writerEpoch,
      retentionPolicyId: retentionPolicy.policyId,
      requiredRetainUntil: minimumRetention,
      atomic: true
    });
    if (transaction?.accepted !== true || transaction.acceptanceId !== record.acceptanceId ||
        transaction.retentionPolicyId !== retentionPolicy.policyId ||
        transaction.requiredRetainUntil !== minimumRetention) {
      return { valid: false, reason: 'ATOMIC_NONCE_OUTBOX_TRANSACTION_REJECTED' };
    }

    phase = 'WORM_APPEND';
    const event = {
      acceptanceId: record.acceptanceId,
      requestDigest: record.requestDigest,
      retentionPolicyId: retentionPolicy.policyId,
      requiredRetainUntil: minimumRetention,
      record
    };
    const eventDigest = sha256(event);
    const receipt = await wormAudit.appendOrGet({
      acceptanceId: record.acceptanceId,
      eventDigest,
      event
    });
    if (receipt?.accepted !== true || receipt.acceptanceId !== record.acceptanceId ||
        receipt.eventDigest !== eventDigest || !id(receipt.objectVersionId)) {
      return { valid: false, reason: 'WORM_APPEND_NOT_VERIFIED' };
    }

    phase = 'WORM_RETENTION_VERIFICATION';
    const retention = await wormAudit.verifyRetention({ objectVersionId: receipt.objectVersionId });
    if (retention?.valid !== true || retention.objectVersionId !== receipt.objectVersionId ||
        retention.mode !== 'COMPLIANCE' || !iso(retention.retainUntil) ||
        (Date.parse(retention.retainUntil) <= Date.parse(trustedNow) || Date.parse(retention.retainUntil) < Date.parse(minimumRetention))) {
      return { valid: false, reason: 'WORM_EXACT_VERSION_RETENTION_NOT_VERIFIED' };
    }
    const verifiedAt = await readTrustedTime(trustedClock);
    if (!verifiedAt || Date.parse(verifiedAt) < Date.parse(trustedNow) ||
        Date.parse(retention.retainUntil) <= Date.parse(verifiedAt)) {
      return { valid: false, reason: 'WORM_RETENTION_EXPIRED_AT_FINAL_CHECK' };
    }

    phase = 'OUTBOX_COMMIT_MARKER';
    const marked = await nonceOutboxStore.markLedgerCommitted({
      acceptanceId: record.acceptanceId,
      eventDigest,
      objectVersionId: receipt.objectVersionId,
      writerEpoch: record.writerEpoch,
      retentionPolicyId: retentionPolicy.policyId,
      requiredRetainUntil: minimumRetention
    });
    if (marked?.committed !== true || marked.acceptanceId !== record.acceptanceId ||
        marked.objectVersionId !== receipt.objectVersionId) {
      return { valid: false, reason: 'OUTBOX_COMMIT_MARKER_NOT_CONFIRMED' };
    }
    return {
      valid: true,
      accepted: true,
      acceptanceId: record.acceptanceId,
      requestDigest: record.requestDigest,
      eventDigest,
      objectVersionId: receipt.objectVersionId,
      retentionVerified: true,
      ledgerCommitted: true
    };
  } catch (error) {
    // The nonce/outbox transaction may already be durable. Leave the outbox
    // retryable; never report success and never attempt to unconsume the nonce.
    try { logger?.error?.('SIN approval acceptance publication pending', { phase, acceptanceId: record.acceptanceId, errorName: error?.name || 'Error' }); } catch {}
    return { valid: false, reason: 'ACCEPTANCE_PUBLICATION_PENDING_RETRY', phase, acceptanceId: record.acceptanceId };
  }
}


/** Retry an already durable PENDING outbox row; never re-consume or recreate its nonce. */
export async function retryPendingAcceptance({ record, nonceOutboxStore, wormAudit, logger, retentionPolicy, trustedClock } = {}) {
  if (!record || typeof nonceOutboxStore?.getAcceptanceOutbox !== 'function' ||
      typeof nonceOutboxStore?.markLedgerCommitted !== 'function' ||
      typeof wormAudit?.appendOrGet !== 'function' || typeof wormAudit?.verifyRetention !== 'function') {
    return { valid: false, reason: 'ACCEPTANCE_RETRY_ADAPTERS_REQUIRED' };
  }
  const minimumRetention = minimumRetainUntil(record, retentionPolicy);
  if (!minimumRetention) return { valid: false, reason: 'APPROVED_RETENTION_POLICY_REQUIRED' };
  const trustedNow = await readTrustedTime(trustedClock);
  if (!trustedNow) return { valid: false, reason: 'TRUSTED_CLOCK_UNAVAILABLE' };
  let phase = 'OUTBOX_READ';
  try {
    const existing = await nonceOutboxStore.getAcceptanceOutbox({ acceptanceId: record.acceptanceId, consistent: true });
    if (!existing || !['PENDING', 'LEDGER_COMMITTED'].includes(existing.status) || !existing.record ||
        sha256(existing.record) !== sha256(record)) {
      return { valid: false, reason: 'PENDING_OUTBOX_NOT_FOUND_OR_MISMATCHED' };
    }
    if (existing.retentionPolicyId !== retentionPolicy.policyId ||
        !iso(existing.requiredRetainUntil) || Date.parse(existing.requiredRetainUntil) < Date.parse(minimumRetention)) {
      return { valid: false, reason: 'RETENTION_POLICY_VERSION_MISMATCH' };
    }
    const event = {
      acceptanceId: record.acceptanceId,
      requestDigest: record.requestDigest,
      retentionPolicyId: existing.retentionPolicyId,
      requiredRetainUntil: existing.requiredRetainUntil,
      record
    };
    const eventDigest = sha256(event);
    phase = 'WORM_APPEND';
    const receipt = await wormAudit.appendOrGet({ acceptanceId: record.acceptanceId, eventDigest, event });
    if (receipt?.accepted !== true || receipt.acceptanceId !== record.acceptanceId ||
        receipt.eventDigest !== eventDigest || !id(receipt.objectVersionId)) {
      return { valid: false, reason: 'WORM_APPEND_NOT_VERIFIED' };
    }
    phase = 'WORM_RETENTION_VERIFICATION';
    const retention = await wormAudit.verifyRetention({ objectVersionId: receipt.objectVersionId });
    if (retention?.valid !== true || retention.objectVersionId !== receipt.objectVersionId ||
        retention.mode !== 'COMPLIANCE' || !iso(retention.retainUntil) ||
        (Date.parse(retention.retainUntil) <= Date.parse(trustedNow) || Date.parse(retention.retainUntil) < Date.parse(existing.requiredRetainUntil))) {
      return { valid: false, reason: 'WORM_EXACT_VERSION_RETENTION_NOT_VERIFIED' };
    }
    const verifiedAt = await readTrustedTime(trustedClock);
    if (!verifiedAt || Date.parse(verifiedAt) < Date.parse(trustedNow) ||
        Date.parse(retention.retainUntil) <= Date.parse(verifiedAt)) {
      return { valid: false, reason: 'WORM_RETENTION_EXPIRED_AT_FINAL_CHECK' };
    }
    if (existing.status === 'LEDGER_COMMITTED') {
      if (existing.eventDigest !== eventDigest || existing.objectVersionId !== receipt.objectVersionId) {
        return { valid: false, reason: 'OUTBOX_COMMIT_MARKER_NOT_CONFIRMED' };
      }
      return { valid: true, accepted: true, acceptanceId: record.acceptanceId,
        requestDigest: record.requestDigest, eventDigest, objectVersionId: receipt.objectVersionId,
        retentionVerified: true, ledgerCommitted: true, retried: true };
    }
    phase = 'OUTBOX_COMMIT_MARKER';
    const marked = await nonceOutboxStore.markLedgerCommitted({
      acceptanceId: record.acceptanceId, eventDigest, objectVersionId: receipt.objectVersionId,
      writerEpoch: record.writerEpoch,
      retentionPolicyId: existing.retentionPolicyId,
      requiredRetainUntil: existing.requiredRetainUntil
    });
    if (marked?.committed !== true || marked.acceptanceId !== record.acceptanceId ||
        marked.objectVersionId !== receipt.objectVersionId) {
      return { valid: false, reason: 'OUTBOX_COMMIT_MARKER_NOT_CONFIRMED' };
    }
    return { valid: true, accepted: true, acceptanceId: record.acceptanceId,
      requestDigest: record.requestDigest, eventDigest, objectVersionId: receipt.objectVersionId,
      retentionVerified: true, ledgerCommitted: true, retried: true };
  } catch (error) {
    try { logger?.error?.('SIN approval acceptance retry pending', { phase, acceptanceId: record.acceptanceId, errorName: error?.name || 'Error' }); } catch {}
    return { valid: false, reason: 'ACCEPTANCE_PUBLICATION_PENDING_RETRY', phase, acceptanceId: record.acceptanceId };
  }
}

/** Reconcile authoritative nonce/outbox records with independently enumerated WORM events. */
export async function reconcileAcceptanceEvidence({ nonceOutboxStore, wormAudit, expectedWriterEpoch, retentionPolicy, trustedClock } = {}) {
  if (!Number.isSafeInteger(expectedWriterEpoch) || expectedWriterEpoch < 1 ||
      typeof nonceOutboxStore?.fenceAndDrainWriter !== 'function' ||
      typeof nonceOutboxStore?.suspendTtlCleanup !== 'function' ||
      typeof nonceOutboxStore?.listAcceptanceRecords !== 'function' ||
      typeof wormAudit?.listAcceptanceEvents !== 'function' || typeof wormAudit?.verifyRetention !== 'function') {
    return { valid: false, reason: 'RECONCILIATION_ADAPTERS_REQUIRED' };
  }
  const trustedNow = await readTrustedTime(trustedClock);
  if (!trustedNow) return { valid: false, reason: 'TRUSTED_CLOCK_UNAVAILABLE' };
  try {
    const fence = await nonceOutboxStore.fenceAndDrainWriter({ expectedWriterEpoch });
    if (fence?.fenced !== true || fence.writerEpoch !== expectedWriterEpoch ||
        fence.publishersDrained !== true || fence.retryWorkersDrained !== true || fence.commitTransitionsBlocked !== true ||
        fence.pendingOutboxCount !== 0 || !fence.barrierEvidence || !id(fence.barrierEvidence.barrierId) ||
        fence.barrierEvidence.writerEpoch !== expectedWriterEpoch ||
        !iso(fence.barrierEvidence.recordedAt) || !id(fence.barrierEvidence.actorId)) {
      return { valid: false, reason: 'WRITER_FENCE_NOT_CONFIRMED' };
    }
    const ttl = await nonceOutboxStore.suspendTtlCleanup();
    if (ttl?.suspended !== true || !ttl.evidence || !id(ttl.evidence.barrierId) ||
        !id(ttl.evidence.actorId) || !iso(ttl.evidence.recordedAt)) {
      return { valid: false, reason: 'TTL_CLEANUP_NOT_SUSPENDED' };
    }

    const [authoritative, ledger] = await Promise.all([
      nonceOutboxStore.listAcceptanceRecords({ consistent: true }),
      wormAudit.listAcceptanceEvents({ independentlyEnumerated: true })
    ]);
    if (!Array.isArray(authoritative) || !Array.isArray(ledger)) {
      return { valid: false, reason: 'RECONCILIATION_SNAPSHOT_INVALID' };
    }
    const byId = new Map();
    const verifiedRetainUntilById = new Map();
    for (const event of ledger) {
      if (!event || !id(event.acceptanceId) || byId.has(event.acceptanceId)) {
        return { valid: false, reason: 'LEDGER_DUPLICATE_OR_INVALID_ACCEPTANCE_ID' };
      }
      const requiredUntil = minimumRetainUntil(event.record, retentionPolicy);
      if (!requiredUntil || event.retentionPolicyId !== retentionPolicy.policyId ||
          !iso(event.requiredRetainUntil) || Date.parse(event.requiredRetainUntil) < Date.parse(requiredUntil)) {
        return { valid: false, reason: 'RETENTION_POLICY_VERSION_MISMATCH' };
      }
      const retention = await wormAudit.verifyRetention({ objectVersionId: event.objectVersionId });
      if (retention?.valid !== true || retention.objectVersionId !== event.objectVersionId ||
          retention.mode !== 'COMPLIANCE' || !iso(retention.retainUntil) ||
          Date.parse(retention.retainUntil) <= Date.parse(trustedNow) ||
          Date.parse(retention.retainUntil) < Date.parse(event.requiredRetainUntil)) {
        return { valid: false, reason: 'RECONCILIATION_WORM_RETENTION_UNVERIFIED' };
      }
      const verifiedAt = await readTrustedTime(trustedClock);
      if (!verifiedAt || Date.parse(verifiedAt) < Date.parse(trustedNow) ||
        Date.parse(retention.retainUntil) <= Date.parse(verifiedAt)) {
        return { valid: false, reason: 'RECONCILIATION_WORM_RETENTION_EXPIRED_AT_FINAL_CHECK' };
      }
      byId.set(event.acceptanceId, event);
      verifiedRetainUntilById.set(event.acceptanceId, retention.retainUntil);
    }
    const seen = new Set();
    for (const item of authoritative) {
      const record = item?.record;
      if (!record || !id(record.acceptanceId) || seen.has(record.acceptanceId)) {
        return { valid: false, reason: 'AUTHORITATIVE_DUPLICATE_OR_INVALID_ACCEPTANCE_ID' };
      }
      seen.add(record.acceptanceId);
      if (!Number.isSafeInteger(record.writerEpoch) || record.writerEpoch < 1 || record.writerEpoch > expectedWriterEpoch || item.status !== 'LEDGER_COMMITTED') {
        return { valid: false, reason: 'AUTHORITATIVE_ACCEPTANCE_PENDING_OR_STALE_EPOCH' };
      }
      const event = byId.get(record.acceptanceId);
      const expectedEvent = {
        acceptanceId: record.acceptanceId,
        requestDigest: record.requestDigest,
        retentionPolicyId: item.retentionPolicyId,
        requiredRetainUntil: item.requiredRetainUntil,
        record
      };
      if (!event || !event.record || canonicalize(event.record) !== canonicalize(record) ||
          event.objectVersionId !== item.objectVersionId || event.requestDigest !== record.requestDigest ||
          event.retentionPolicyId !== item.retentionPolicyId ||
          event.requiredRetainUntil !== item.requiredRetainUntil ||
          item.retentionPolicyId !== retentionPolicy.policyId ||
          !iso(item.requiredRetainUntil) || Date.parse(item.requiredRetainUntil) < Date.parse(minimumRetainUntil(record, retentionPolicy)) ||
          event.eventDigest !== sha256(expectedEvent)) {
        return { valid: false, reason: 'ACCEPTANCE_LEDGER_MISSING_OR_MISMATCHED' };
      }
    }
    if (byId.size !== seen.size) return { valid: false, reason: 'LEDGER_HAS_EXTRA_ACCEPTANCE_EVENTS' };
    const finalTrustedAt = await readTrustedTime(trustedClock);
    if (!finalTrustedAt || Date.parse(finalTrustedAt) < Date.parse(trustedNow) ||
        [...verifiedRetainUntilById.values()].some(until => Date.parse(until) <= Date.parse(finalTrustedAt))) {
      return { valid: false, reason: 'RECONCILIATION_FINAL_TRUSTED_TIME_CHECK_FAILED' };
    }
    const manifest = {
      writerEpoch: expectedWriterEpoch,
      count: seen.size,
      acceptanceIds: [...seen].sort(),
      ledgerEventDigests: [...byId.values()].map(event => event.eventDigest).sort()
    };
    return {
      valid: true,
      reconciled: true,
      writerEpoch: expectedWriterEpoch,
      count: seen.size,
      manifestDigest: sha256(manifest),
      privilegedApprovalsMayResume: false
    };
  } catch {
    return { valid: false, reason: 'RECONCILIATION_FAILED_CLOSED' };
  }
}

/** Small coordinator facade suitable for injection into the signed-approval verifier. */
export function createApprovalAcceptanceCoordinator({ nonceOutboxStore, wormAudit, logger, retentionPolicy, trustedClock } = {}) {
  return Object.freeze({
    async acceptApproval(input) {
      if (typeof nonceOutboxStore?.getCurrentWriterEpoch !== 'function') {
        return { valid: false, reason: 'TRUSTED_WRITER_EPOCH_ADAPTER_REQUIRED' };
      }
      let fence;
      try { fence = await nonceOutboxStore.getCurrentWriterEpoch({ consistent: true }); }
      catch { return { valid: false, reason: 'TRUSTED_WRITER_EPOCH_UNAVAILABLE' }; }
      if (fence?.trusted !== true || !Number.isSafeInteger(fence.writerEpoch) || fence.writerEpoch < 1) {
        return { valid: false, reason: 'TRUSTED_WRITER_EPOCH_UNAVAILABLE' };
      }
      const built = createAcceptanceRecord({ ...input, writerEpoch: fence.writerEpoch });
      if (!built.valid) return built;
      return publishApprovalAcceptance({ record: built.record, nonceOutboxStore, wormAudit, logger, retentionPolicy, trustedClock });
    },
    async retryPendingAcceptance(record) {
      // Retry uses the exact immutable record already persisted in the outbox.
      // It must not fetch a newer writer epoch or re-consume the nonce.
      return retryPendingAcceptance({ record, nonceOutboxStore, wormAudit, logger, retentionPolicy, trustedClock });
    }
  });
}
