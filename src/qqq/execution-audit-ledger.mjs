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
      outcome, outcomeDigest: suppliedOutcomeDigest, reason, occurredAt: suppliedOccurredAt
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
      try {
        if (suppliedOutcomeDigest !== undefined) {
          if (suppliedOutcomeDigest !== null && !DIGEST.test(suppliedOutcomeDigest)) {
            return { valid: false, reason: 'INVALID_AUDIT_OUTCOME_DIGEST' };
          }
          outcomeDigest = suppliedOutcomeDigest;
        } else {
          outcomeDigest = digestOutcome(outcome);
        }
      } catch { return { valid: false, reason: 'INVALID_AUDIT_OUTCOME' }; }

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
        proposalContentDigest: execution.proposalContentDigest,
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
        eventSequence,
        eventDigest,
        objectVersionId: receipt.objectVersionId,
        retentionPolicyId: retentionPolicy.policyId,
        requiredRetainUntil,
        retainUntil: retention.retainUntil
      });
    },

    /** Independently enumerate the dedicated WORM prefix and verify its event manifest. */
    async reconcile({ expectedExecutionId, expectedExecutionRecord } = {}) {
      if (expectedExecutionId !== undefined && !isId(expectedExecutionId)) {
        return { valid: false, reason: 'INVALID_EXPECTED_EXECUTION_ID' };
      }
      if (typeof wormAudit.listAcceptanceEvents !== 'function') {
        return { valid: false, reason: 'QQQ_WORM_ENUMERATION_ADAPTER_REQUIRED' };
      }
      let trustedNow;
      let listed;
      try {
        trustedNow = await trustedClock.now();
        if (!iso(trustedNow)) return { valid: false, reason: 'TRUSTED_CLOCK_UNAVAILABLE' };
        listed = await wormAudit.listAcceptanceEvents({ independentlyEnumerated: true });
      } catch {
        return { valid: false, reason: 'QQQ_WORM_ENUMERATION_FAILED' };
      }
      if (!Array.isArray(listed)) return { valid: false, reason: 'QQQ_WORM_ENUMERATION_INVALID' };

      const byEventId = new Map();
      const byExecution = new Map();
      const manifest = [];
      for (const item of listed) {
        const { eventDigest, objectVersionId, ...event } = item || {};
        if (expectedExecutionId && event?.executionId !== expectedExecutionId) continue;
        if (!event || event.contract !== 'QQQ-EXECUTION-AUDIT-v1' ||
            !isId(event.eventId) || event.acceptanceId !== event.eventId ||
            !DIGEST.test(event.executionId) || !EVENT_TYPES.has(event.eventType) ||
            !DIGEST.test(event.requestDigest) || !DIGEST.test(event.proposalDigest) ||
            !DIGEST.test(event.proposalContentDigest) ||
            !DIGEST.test(event.evidenceManifestDigest) || !isId(event.tenantId) ||
            !isId(event.targetId) || !isId(event.action) ||
            event.environment !== retentionPolicy.environment ||
            !isId(event.repositoryId) || !isId(event.policyVersion) ||
            !Number.isSafeInteger(event.writerEpoch) || event.writerEpoch < 1 ||
            !Number.isSafeInteger(event.eventSequence) || event.eventSequence < 0 ||
            !isId(event.actorId) ||
            (event.workerId !== null && !isId(event.workerId)) ||
            (event.reason !== null && !isId(event.reason)) ||
            (event.outcomeDigest !== null && !DIGEST.test(event.outcomeDigest)) ||
            !Array.isArray(event.approvalAcceptanceIds) ||
            event.approvalAcceptanceIds.length < 2 ||
            event.approvalAcceptanceIds.some(value => !isId(value)) ||
            new Set(event.approvalAcceptanceIds).size !== event.approvalAcceptanceIds.length ||
            !iso(event.occurredAt) ||
            event.retentionPolicyId !== retentionPolicy.policyId ||
            !iso(event.requiredRetainUntil) ||
            typeof objectVersionId !== 'string' || !objectVersionId ||
            typeof eventDigest !== 'string' || !DIGEST.test(eventDigest)) {
          return { valid: false, reason: 'QQQ_WORM_EVENT_SCHEMA_INVALID' };
        }
        if (byEventId.has(event.eventId)) {
          return { valid: false, reason: 'QQQ_WORM_DUPLICATE_EVENT_ID' };
        }
        if (sha256(canonicalize(event)) !== eventDigest) {
          return { valid: false, reason: 'QQQ_WORM_EVENT_DIGEST_MISMATCH' };
        }
        const expectedSequence = event.eventType === 'ACCEPTED'
          ? 0
          : event.eventType === 'WORKER_CLAIMED'
            ? ((event.fencingToken - 1) * 3) + 1
            : event.eventType === 'TARGET_APPLIED'
              ? ((event.fencingToken - 1) * 3) + 2
              : (event.fencingToken * 3);
        if (!Number.isSafeInteger(event.fencingToken ?? 0) ||
            event.eventSequence !== expectedSequence ||
            (event.eventType === 'ACCEPTED' && event.fencingToken !== null) ||
            (event.eventType !== 'ACCEPTED' &&
              (!Number.isSafeInteger(event.fencingToken) || event.fencingToken < 1))) {
          return { valid: false, reason: 'QQQ_WORM_EVENT_SEQUENCE_INVALID' };
        }
        const identity = {
          executionId: event.executionId,
          eventType: event.eventType,
          writerEpoch: event.writerEpoch,
          fencingToken: event.fencingToken ?? 0,
          workerId: event.workerId ?? null,
          actorId: event.actorId,
          reason: event.reason ?? null,
          outcomeDigest: event.outcomeDigest ?? null,
          eventSequence: event.eventSequence
        };
        const expectedEventId = event.executionId + ':' + String(event.eventSequence) + ':' +
          sha256(canonicalize(identity)).slice(0, 16);
        if (event.eventId !== expectedEventId) {
          return { valid: false, reason: 'QQQ_WORM_EVENT_ID_MISMATCH' };
        }
        const minimumRetention = buildRetentionDate(event.occurredAt, retentionPolicy);
        if (!minimumRetention || Date.parse(event.requiredRetainUntil) < Date.parse(minimumRetention)) {
          return { valid: false, reason: 'QQQ_WORM_EVENT_RETENTION_HORIZON_INVALID' };
        }
        let retained;
        try { retained = await wormAudit.verifyRetention({ objectVersionId }); }
        catch { return { valid: false, reason: 'QQQ_WORM_EVENT_RETENTION_LOOKUP_FAILED' }; }
        if (retained?.valid !== true || retained.objectVersionId !== objectVersionId ||
            retained.mode !== 'COMPLIANCE' || !iso(retained.retainUntil) ||
            Date.parse(retained.retainUntil) < Date.parse(event.requiredRetainUntil) ||
            Date.parse(retained.retainUntil) <= Date.parse(trustedNow)) {
          return { valid: false, reason: 'QQQ_WORM_EVENT_EXACT_VERSION_NOT_RETAINED' };
        }
        byEventId.set(event.eventId, event);
        if (!byExecution.has(event.executionId)) byExecution.set(event.executionId, []);
        byExecution.get(event.executionId).push(event);
        manifest.push({ eventId: event.eventId, eventDigest, objectVersionId });
      }

      if (expectedExecutionId && !byExecution.has(expectedExecutionId)) {
        return { valid: false, reason: 'QQQ_WORM_EXECUTION_EVENTS_NOT_FOUND' };
      }
      for (const [executionId, events] of byExecution) {
        const accepted = events.filter(event => event.eventType === 'ACCEPTED');
        if (accepted.length !== 1) {
          return { valid: false, reason: 'QQQ_WORM_ACCEPTANCE_EVENT_MISSING_OR_DUPLICATED', executionId };
        }
        const sequences = new Set(events.map(event => event.eventSequence));
        if (sequences.size !== events.length) {
          return { valid: false, reason: 'QQQ_WORM_EXECUTION_EVENT_SEQUENCE_DUPLICATED', executionId };
        }
        if (expectedExecutionRecord !== undefined && executionId === expectedExecutionId) {
          const anchor = accepted[0];
          const record = expectedExecutionRecord;
          const exactBinding =
            record.requestDigest === anchor.requestDigest &&
            record.proposalDigest === anchor.proposalDigest &&
            record.proposalContentDigest === anchor.proposalContentDigest &&
            record.evidenceManifestDigest === anchor.evidenceManifestDigest &&
            record.tenantId === anchor.tenantId &&
            record.targetId === anchor.targetId &&
            record.action === anchor.action &&
            record.environment === anchor.environment &&
            record.repositoryId === anchor.repositoryId &&
            record.sourceCommitSha === anchor.sourceCommitSha &&
            record.buildArtifactSha256 === anchor.buildArtifactSha256 &&
            record.configVersion === anchor.configVersion &&
            record.policyVersion === anchor.policyVersion &&
            record.audience === anchor.audience &&
            record.writerEpoch === anchor.writerEpoch &&
            canonicalize(record.acceptanceIds) === canonicalize(anchor.approvalAcceptanceIds);
          if (!exactBinding) {
            return { valid: false, reason: 'QQQ_DURABLE_EXECUTION_DIFFERS_FROM_ACCEPTED_WORM_BINDING' };
          }
        }
        for (const event of events) {
          const sameFence = events.filter(candidate =>
            candidate.fencingToken === event.fencingToken);
          if (event.eventType === 'TARGET_APPLIED' &&
              !sameFence.some(candidate => candidate.eventType === 'WORKER_CLAIMED')) {
            return { valid: false, reason: 'QQQ_WORM_TARGET_EVENT_WITHOUT_CLAIM', executionId };
          }
          if (event.eventType === 'COMPLETED' &&
              !sameFence.some(candidate => candidate.eventType === 'TARGET_APPLIED')) {
            return { valid: false, reason: 'QQQ_WORM_COMPLETION_WITHOUT_TARGET_EVENT', executionId };
          }
          const anchor = accepted[0];
          if (event.requestDigest !== anchor.requestDigest ||
              event.proposalDigest !== anchor.proposalDigest ||
              event.proposalContentDigest !== anchor.proposalContentDigest ||
              event.evidenceManifestDigest !== anchor.evidenceManifestDigest ||
              event.tenantId !== anchor.tenantId || event.targetId !== anchor.targetId ||
              event.action !== anchor.action || event.repositoryId !== anchor.repositoryId ||
              event.sourceCommitSha !== anchor.sourceCommitSha ||
              event.buildArtifactSha256 !== anchor.buildArtifactSha256 ||
              event.configVersion !== anchor.configVersion ||
              event.policyVersion !== anchor.policyVersion || event.audience !== anchor.audience ||
              event.writerEpoch !== anchor.writerEpoch ||
              canonicalize(event.approvalAcceptanceIds) !== canonicalize(anchor.approvalAcceptanceIds)) {
            return { valid: false, reason: 'QQQ_WORM_EXECUTION_BINDING_DRIFT', executionId };
          }
        }
      }

      const finalTrustedAt = await trustedClock.now();
      if (!iso(finalTrustedAt) || Date.parse(finalTrustedAt) < Date.parse(trustedNow)) {
        return { valid: false, reason: 'QQQ_WORM_RECONCILIATION_FINAL_CLOCK_FAILED' };
      }
      if (expectedExecutionRecord !== undefined) {
        const record = expectedExecutionRecord;
        if (!record || record.contract !== 'QQQ-EXECUTION-v1' ||
            record.executionId !== expectedExecutionId ||
            !['ACCEPTED', 'INVOCATION_PENDING', 'COMPLETED', 'RECONCILIATION_REQUIRED'].includes(record.state)) {
          return { valid: false, reason: 'QQQ_EXPECTED_EXECUTION_RECORD_INVALID' };
        }
        const events = byExecution.get(expectedExecutionId) || [];
        const requiredTypes = record.state === 'ACCEPTED'
          ? ['ACCEPTED']
          : record.state === 'INVOCATION_PENDING'
            ? ['ACCEPTED', 'WORKER_CLAIMED']
            : record.state === 'COMPLETED'
              ? ['ACCEPTED', 'WORKER_CLAIMED', 'TARGET_APPLIED', 'COMPLETED']
              : ['ACCEPTED', 'WORKER_CLAIMED', 'RECONCILIATION_REQUIRED'];
        const fence = record.state === 'ACCEPTED' ? null : record.fencingToken;
        for (const type of requiredTypes) {
          const matching = events.some(event =>
            event.eventType === type &&
            (type === 'ACCEPTED' || event.fencingToken === fence));
          if (!matching) return {
            valid: false,
            reason: 'QQQ_EXECUTION_STATE_NOT_COVERED_BY_WORM_AUDIT',
            missingEventType: type
          };
        }
      }

      const sortedManifest = manifest.sort((a, b) =>
        a.eventId < b.eventId ? -1 : a.eventId > b.eventId ? 1 : 0);
      return Object.freeze({
        valid: true,
        reconciled: true,
        eventCount: sortedManifest.length,
        executionCount: byExecution.size,
        manifestDigest: sha256(canonicalize(sortedManifest)),
        eventTypes: Object.freeze([...new Set([...byEventId.values()].map(e => e.eventType))].sort())
      });
    }
  });
}
