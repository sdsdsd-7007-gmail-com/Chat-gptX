import { createHash } from 'node:crypto';
import { canonicalize } from '../sin/evidence-integrity.mjs';

const ID = /^[A-Za-z0-9._:-]{1,200}$/;
const DIGEST = /^[a-f0-9]{64}$/;
const RETENTION_FIELDS = [
  'auditRetentionMs', 'maxClockSkewMs',
  'maxFailoverUncertaintyMs', 'safetyMarginMs'
];
const EVENT_TYPES = new Set([
  'ACCEPTED', 'WORKER_CLAIMED', 'TARGET_APPLIED',
  'COMPLETED', 'RECONCILIATION_REQUIRED'
]);

const sha256 = value => createHash('sha256').update(value, 'utf8').digest('hex');
const isId = value => typeof value === 'string' && ID.test(value);
const iso = value => typeof value === 'string' &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value;
const safeInteger = value => Number.isSafeInteger(value) && value >= 0;

function validRetentionPolicy(policy) {
  if (!policy || policy.approved !== true || policy.environment !== 'staging' || !isId(policy.policyId) ||
      RETENTION_FIELDS.some(field => !safeInteger(policy[field])) ||
      policy.auditRetentionMs < 1) return false;
  const margin = policy.maxClockSkewMs +
    policy.maxFailoverUncertaintyMs + policy.safetyMarginMs;
  return safeInteger(margin);
}

function buildRetentionDate(occurredAt, policy) {
  const duration = policy.auditRetentionMs + policy.maxClockSkewMs +
    policy.maxFailoverUncertaintyMs + policy.safetyMarginMs;
  const start = Date.parse(occurredAt);
  const end = start + duration;
  if (!Number.isSafeInteger(duration) || !Number.isSafeInteger(end) ||
      Math.abs(end) > 8.64e15) return null;
  return new Date(end).toISOString();
}

function digestOutcome(outcome) {
  if (outcome === undefined) return null;
  return sha256(canonicalize(outcome));
}

/**
 * Create an independent append-only WORM ledger for QQQ execution lifecycle
 * events. Configure the injected S3 Object Lock adapter with a dedicated
 * audit bucket/prefix, e.g. qqq/execution-lifecycle.
 *
 * The coordinator never provisions cloud resources or credentials. It only
 * reports a lifecycle event as verified after append-or-get, exact-version
 * Compliance retention verification and a final trusted-clock check.
 */
export function createQqqExecutionAuditCoordinator({
  wormAudit, retentionPolicy, trustedClock
} = {}) {
  if (typeof wormAudit?.appendOrGet !== 'function' ||
      typeof wormAudit?.verifyRetention !== 'function' ||
      !validRetentionPolicy(retentionPolicy) ||
      typeof trustedClock?.now !== 'function') {
    throw new TypeError('QQQ_EXECUTION_AUDIT_CONFIGURATION_REQUIRED');
  }

  return Object.freeze({
    providerId: 'qqq-worm-execution-audit',
    contract: 'QQQ-EXECUTION-AUDIT-v1',

    async append({
      execution, eventType, actorId, workerId, fencingToken,
      outcome, reason, occurredAt: suppliedOccurredAt
    } = {}) {
      if (!execution || execution.contract !== 'QQQ-EXECUTION-v1' ||
          !DIGEST.test(execution.executionId) || !DIGEST.test(execution.requestDigest) ||
          !isId(execution.tenantId) || !isId(execution.targetId) ||
          !isId(execution.action) || !isId(execution.environment) ||
          !isId(execution.repositoryId) || !isId(execution.policyVersion) ||
          execution.environment !== retentionPolicy.environment ||
          !Number.isSafeInteger(execution.writerEpoch) || execution.writerEpoch < 1 ||
          !EVENT_TYPES.has(eventType) || !isId(actorId) ||
          (workerId !== undefined && !isId(workerId)) ||
          (fencingToken !== undefined && (!Number.isSafeInteger(fencingToken) || fencingToken < 1)) ||
          (reason !== undefined && !isId(reason))) {
        return { valid: false, reason: 'INVALID_QQQ_EXECUTION_AUDIT_EVENT' };
      }
      let trustedNow;
      try { trustedNow = await trustedClock.now(); }
      catch { return { valid: false, reason: 'TRUSTED_CLOCK_UNAVAILABLE' }; }
      const occurredAt = suppliedOccurredAt ?? execution.acceptedAt;
      if (!iso(trustedNow) || !iso(occurredAt) ||
          Date.parse(occurredAt) < Date.parse(execution.acceptedAt) ||
          Date.parse(occurredAt) > Date.parse(trustedNow)) {
        return { valid: false, reason: 'TRUSTED_CLOCK_INVALID_FOR_EXECUTION_AUDIT' };
      }

      let outcomeDigest;
      try { outcomeDigest = digestOutcome(outcome); }
      catch { return { valid: false, reason: 'INVALID_AUDIT_OUTCOME' }; }

      const eventIdentity = {
        executionId: execution.executionId,
        eventType,
        writerEpoch: execution.writerEpoch,
        fencingToken: fencingToken ?? 0,
        workerId: workerId ?? null,
        actorId,
        reason: reason ?? null,
        outcomeDigest
      };
      const eventSequence = eventType === 'ACCEPTED'
        ? 0
        : eventType === 'WORKER_CLAIMED'
          ? ((fencingToken - 1) * 3) + 1
          : eventType === 'TARGET_APPLIED'
            ? ((fencingToken - 1) * 3) + 2
            : (fencingToken * 3);
      if (!Number.isSafeInteger(eventSequence) || eventSequence < 0) {
        return { valid: false, reason: 'INVALID_QQQ_AUDIT_EVENT_SEQUENCE' };
      }
      eventIdentity.eventSequence = eventSequence;
      const eventSuffix = sha256(canonicalize(eventIdentity)).slice(0, 16);
      const eventId = execution.executionId + ':' + String(eventSequence) + ':' + eventSuffix;
      const requiredRetainUntil = buildRetentionDate(occurredAt, retentionPolicy);
      if (!requiredRetainUntil) return { valid: false, reason: 'AUDIT_RETENTION_HORIZON_INVALID' };

      const event = Object.freeze({
        contract: 'QQQ-EXECUTION-AUDIT-v1',
        acceptanceId: eventId,
        eventId,
        eventType,
        eventSequence,
        executionId: execution.executionId,
        requestDigest: execution.requestDigest,
        proposalDigest: execution.proposalDigest,
        evidenceManifestDigest: execution.evidenceManifestDigest,
        approvalAcceptanceIds: execution.acceptanceIds,
        tenantId: execution.tenantId,
        action: execution.action,
        targetId: execution.targetId,
        environment: execution.environment,
        repositoryId: execution.repositoryId,
        sourceCommitSha: execution.sourceCommitSha,
        buildArtifactSha256: execution.buildArtifactSha256,
        configVersion: execution.configVersion,
        policyVersion: execution.policyVersion,
        audience: execution.audience,
        writerEpoch: execution.writerEpoch,
        fencingToken: fencingToken ?? null,
        workerId: workerId ?? null,
        actorId,
        reason: reason ?? null,
        outcomeDigest,
        occurredAt,
        retentionPolicyId: retentionPolicy.policyId,
        requiredRetainUntil
      });
      const eventDigest = sha256(canonicalize(event));
      let receipt;
      try {
        receipt = await wormAudit.appendOrGet({
          acceptanceId: eventId, eventDigest, event
        });
      } catch {
        return { valid: false, reason: 'QQQ_WORM_APPEND_FAILED', eventId, eventDigest };
      }
      if (receipt?.accepted !== true || receipt.acceptanceId !== eventId ||
          receipt.eventDigest !== eventDigest ||
          typeof receipt.objectVersionId !== 'string' || !receipt.objectVersionId) {
        return { valid: false, reason: 'QQQ_WORM_APPEND_NOT_CONFIRMED', eventId, eventDigest };
      }

      let retention;
      try {
        retention = await wormAudit.verifyRetention({
          objectVersionId: receipt.objectVersionId
        });
      } catch {
        return { valid: false, reason: 'QQQ_WORM_RETENTION_CHECK_FAILED', eventId, eventDigest };
      }
      if (retention?.valid !== true ||
          retention.objectVersionId !== receipt.objectVersionId ||
          retention.mode !== 'COMPLIANCE' || !iso(retention.retainUntil) ||
          Date.parse(retention.retainUntil) < Date.parse(requiredRetainUntil)) {
        return { valid: false, reason: 'QQQ_WORM_EXACT_VERSION_RETENTION_NOT_VERIFIED', eventId, eventDigest };
      }

      let verifiedAt;
      try { verifiedAt = await trustedClock.now(); }
      catch { return { valid: false, reason: 'TRUSTED_CLOCK_UNAVAILABLE_AT_FINAL_CHECK', eventId, eventDigest }; }
      if (!iso(verifiedAt) || Date.parse(verifiedAt) < Date.parse(trustedNow) ||
          Date.parse(retention.retainUntil) <= Date.parse(verifiedAt)) {
        return { valid: false, reason: 'QQQ_WORM_RETENTION_FAILED_FINAL_TIME_CHECK', eventId, eventDigest };
      }

      return Object.freeze({
        valid: true,
        published: true,
        eventId,
        eventType,
        eventDigest,
        objectVersionId: receipt.objectVersionId,
        retentionPolicyId: retentionPolicy.policyId,
        requiredRetainUntil,
        retainUntil: retention.retainUntil
      });
    }
  });
}
