import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import { canonicalize } from '../src/sin/evidence-integrity.mjs';
import { createQqqExecutionAuditCoordinator } from '../src/qqq/execution-audit-ledger.mjs';
import {
  acceptQqqExecution,
  computeQqqProposalBinding,
  dispatchQqqExecution,
  retryQqqAcceptanceAudit,
  reconcileQqqExecutionAudit,
  verifyQqqApprovalSet
} from '../src/qqq/trusted-execution.mjs';

const NOW = '2026-11-07T11:00:00.000Z';
const sha = value => createHash('sha256').update(value).digest('hex');
const auditSequence = (type, fence) => type === 'WORKER_CLAIMED'
  ? ((fence - 1) * 3) + 1
  : type === 'TARGET_APPLIED'
    ? ((fence - 1) * 3) + 2
    : fence * 3;

function fixture() {
  let trustedNow = NOW;
  const trustedClock = { async now() { return trustedNow; } };
  const requester = {
    issuerId: 'issuer-idp-a',
    subjectId: 'user-requester',
    tenantId: 'tenant-a',
    status: 'ACTIVE'
  };
  const policy = {
    status: 'ACTIVE',
    version: 'policy-v1',
    environment: 'staging',
    audience: 'qqq-staging-api',
    allowedRepositoryIds: ['repo-123'],
    actions: {
      QQQ_CONFIG_UPDATE: {
        role: 'CHANGE_APPROVER',
        scope: 'QQQ:CONFIG_UPDATE',
        minimumApprovals: 2
      }
    }
  };
  const target = {
    targetId: 'target-001',
    status: 'ACTIVE',
    tenantId: 'tenant-a',
    environment: 'staging',
    repositoryId: 'repo-123',
    configVersion: 'config-v7'
  };
  const request = {
    action: 'QQQ_CONFIG_UPDATE',
    targetId: target.targetId,
    environment: 'staging',
    repositoryId: 'repo-123',
    sourceCommitSha: 'a'.repeat(40),
    buildArtifactSha256: sha('build-artifact'),
    configVersion: 'config-v7',
    policyVersion: 'policy-v1',
    proposalContent: { setting: 'bounded-value', enabled: true },
    evidenceManifest: [{
      evidenceId: 'evidence-01',
      contentSha256: sha('evidence-bytes'),
      immutableVersionId: '版本/3sL4kqtJlcpXroDTDdM+rmSpXd3dIbrHY+MTRCxf3vjVBH40Nr8X8gdRQBpUMLUo==',
      provenanceSha256: sha('signed-provenance'),
      observedAt: '2026-11-07T10:55:00.000Z',
      expiresAt: '2026-11-07T12:00:00.000Z'
    }]
  };
  const principals = new Map([[requester.subjectId, requester]]);
  const keys = new Map();
  const pairs = ['user-approver-01', 'user-approver-02'].map((subjectId, index) => {
    const issuerId = index === 0 ? 'issuer-idp-a' : 'issuer-idp-b';
    const principal = {
      issuerId, subjectId, tenantId: 'tenant-a', status: 'ACTIVE',
      audiences: [policy.audience],
      roles: ['CHANGE_APPROVER'],
      scopes: ['QQQ:CONFIG_UPDATE']
    };
    principals.set(subjectId, principal);
    const keyPair = generateKeyPairSync('ed25519');
    const keyId = 'key-' + (index + 1);
    const publicKeyPem = keyPair.publicKey.export({ type: 'spki', format: 'pem' });
    const fingerprint = createHash('sha256')
      .update(keyPair.publicKey.export({ type: 'spki', format: 'der' }))
      .digest('hex');
    keys.set(keyId, {
      keyId, subjectId, status: 'ACTIVE', algorithm: 'Ed25519',
      validFrom: '2026-01-01T00:00:00.000Z',
      validUntil: '2027-01-01T00:00:00.000Z',
      publicKeyPem, fingerprint, privateKey: keyPair.privateKey
    });
    return { subjectId, issuerId, keyId };
  });

  const accepted = [];
  const wormObjects = new Map();
  const wormAudit = {
    async appendOrGet({ acceptanceId, eventDigest, event }) {
      const current = wormObjects.get(acceptanceId);
      if (current && current.eventDigest !== eventDigest) {
        throw new Error('WORM_IDEMPOTENCY_CONFLICT');
      }
      const objectVersionId = current?.objectVersionId || 'worm-object:' + acceptanceId;
      wormObjects.set(acceptanceId, { event, eventDigest, objectVersionId });
      return { accepted: true, acceptanceId, eventDigest, objectVersionId };
    },
    async verifyRetention({ objectVersionId }) {
      const item = [...wormObjects.values()].find(x => x.objectVersionId === objectVersionId);
      if (!item) return { valid: false };
      return {
        valid: true, objectVersionId, mode: 'COMPLIANCE',
        retainUntil: new Date(Date.parse(item.event.requiredRetainUntil) + 1000).toISOString()
      };
    },
    async listAcceptanceEvents({ independentlyEnumerated }) {
      if (independentlyEnumerated !== true) throw new Error('INDEPENDENT_ENUMERATION_REQUIRED');
      return [...wormObjects.values()].map(item => ({
        ...item.event,
        eventDigest: item.eventDigest,
        objectVersionId: item.objectVersionId
      }));
    }
  };
  const executionAuditCore = createQqqExecutionAuditCoordinator({
    wormAudit,
    trustedClock,
    retentionPolicy: {
      approved: true, environment: 'staging', policyId: 'qqq-audit-policy-v1',
      auditRetentionMs: 90 * 24 * 60 * 60 * 1000,
      maxClockSkewMs: 60_000,
      maxFailoverUncertaintyMs: 60_000,
      safetyMarginMs: 60_000
    }
  });
  const executionAudit = {
    append: input => executionAuditCore.append(input),
    reconcile: input => executionAuditCore.reconcile(input)
  };
  const trust = {
    authenticatedPrincipal: {
      issuerId: requester.issuerId,
      subjectId: requester.subjectId,
      tenantId: requester.tenantId
    },
    approvalAudience: policy.audience,
    identityProvider: {
      async getPrincipal(subjectId) { return principals.get(subjectId) || null; }
    },
    targetRegistry: {
      async getTarget(targetId) { return targetId === target.targetId ? target : null; }
    },
    policyProvider: {
      async getPolicyForAction(action) { return action === 'QQQ_CONFIG_UPDATE' ? policy : null; }
    },
    keyDirectory: {
      async getKey(keyId) {
        const key = keys.get(keyId);
        if (!key) return null;
        const { privateKey, ...publicRecord } = key;
        return publicRecord;
      }
    },
    trustedClock,
    executionAudit,
    evidenceVerifier: {
      async verifyManifest({ manifest, manifestDigest }) {
        return {
          valid: true,
          manifestDigest,
          verifiedItemCount: manifest.length
        };
      }
    },
    acceptanceCoordinator: {
      async acceptApproval(input) {
        accepted.push(input);
        return {
          valid: true,
          accepted: true,
          retentionVerified: true,
          ledgerCommitted: true,
          acceptanceId: 'accept-' + input.subjectId,
          objectVersionId: 'worm-version-' + input.subjectId
        };
      }
    }
  };

  function attestations({ mutatePayload = payload => payload, approverIds = null } = {}) {
    const binding = computeQqqProposalBinding({
      request, target, policy, requester, trustedNow: NOW
    });
    const selected = approverIds || pairs.map(item => item.subjectId);
    return selected.map((subjectId, index) => {
      const pair = pairs.find(item => item.subjectId === subjectId);
      const key = keys.get(pair?.keyId);
      const payload = mutatePayload({
        approverId: subjectId,
        subjectId,
        approverIssuerId: pair?.issuerId,
        requesterIssuerId: requester.issuerId,
        requesterSubjectId: requester.subjectId,
        tenantId: requester.tenantId,
        audience: policy.audience,
        action: request.action,
        resourceId: request.targetId,
        role: policy.actions[request.action].role,
        scope: policy.actions[request.action].scope,
        nonce: 'nonce-' + index + '-' + subjectId,
        issuedAt: '2026-11-07T10:59:00.000Z',
        expiresAt: '2026-11-07T11:05:00.000Z',
        proposalDigest: binding.proposalDigest,
        evidenceManifestDigest: binding.evidenceManifestDigest,
        repositoryId: request.repositoryId,
        sourceCommitSha: request.sourceCommitSha,
        buildArtifactSha256: request.buildArtifactSha256,
        configVersion: request.configVersion,
        policyVersion: request.policyVersion,
        environment: request.environment
      });
      const envelope = { keyId: pair?.keyId, algorithm: 'Ed25519', payload };
      const signature = sign(
        null,
        Buffer.from(canonicalize(envelope), 'utf8'),
        key.privateKey
      ).toString('base64');
      return { payload, signature: { ...envelope, value: signature } };
    });
  }

  return {
    requester, policy, target, request, pairs, keys, principals, trust, accepted,
    attestations, wormObjects,
    setTrustedNow(value) { trustedNow = value; }
  };
}

function fakeExecutionStore({ epoch = 7, trusted = true, targetConfigVersion = 'config-v7', refuseComplete = false } = {}) {
  const state = {
    epoch, trusted, targetConfigVersion, record: null, outbox: null,
    fence: 0, auditEvents: []
  };
  return {
    state,
    async getCurrentWriterEpoch() {
      return { trusted: state.trusted, state: state.trusted ? 'ACTIVE' : 'FENCED', writerEpoch: state.epoch };
    },
    async transactAcceptAndEnqueue(record, options) {
      if (!state.trusted || options.atomic !== true || options.writerEpoch !== state.epoch ||
          options.expectedTarget.configVersion !== state.targetConfigVersion) return { accepted: false };
      if (state.record) {
        if (state.record.requestDigest !== record.requestDigest) return { accepted: false };
        return {
          accepted: true, atomic: true, executionId: record.executionId,
          requestDigest: record.requestDigest, writerEpoch: state.epoch,
          state: state.record.state, replay: true
        };
      }
      state.record = { ...record, state: 'ACCEPTED', fencingToken: 0, updatedAt: record.acceptedAt };
      state.outbox = { executionId: record.executionId, state: 'READY', writerEpoch: state.epoch };
      return {
        accepted: true, atomic: true, executionId: record.executionId,
        requestDigest: record.requestDigest, writerEpoch: state.epoch,
        state: 'ACCEPTED', replay: false
      };
    },
    async markAcceptanceAuditPublished(input) {
      if (!state.outbox || input.writerEpoch !== state.epoch ||
          !input.eventId || !input.eventDigest || !input.objectVersionId) return { committed: false };
      if (state.outbox.state === 'AUDIT_COMMITTED' &&
          state.outbox.acceptanceAuditEventDigest === input.eventDigest &&
          state.outbox.acceptanceAuditObjectVersionId === input.objectVersionId) {
        return { committed: true, eventId: input.eventId, objectVersionId: input.objectVersionId };
      }
      if (state.outbox.state !== 'READY') return { committed: false };
      state.outbox = {
        ...state.outbox, state: 'AUDIT_COMMITTED',
        acceptanceAuditEventId: input.eventId,
        acceptanceAuditEventDigest: input.eventDigest,
        acceptanceAuditObjectVersionId: input.objectVersionId
      };
      return { committed: true, eventId: input.eventId, objectVersionId: input.objectVersionId };
    },
    async getExecution({ executionId }) {
      return state.record?.executionId === executionId ? state.record : null;
    },
    async getExecutionOutbox({ executionId }) {
      return state.outbox?.executionId === executionId ? state.outbox : null;
    },
    async getAuditEvent({ executionId, eventSequence }) {
      return state.auditEvents.find(event =>
        event.executionId === executionId && event.eventSequence === eventSequence) || null;
    },
    async listPendingAuditEvents({ executionId }) {
      return {
        events: state.auditEvents.filter(event =>
          event.executionId === executionId && event.state !== 'PUBLISHED')
          .sort((a, b) => a.eventSequence - b.eventSequence)
      };
    },
    async markAuditEventPublished(input) {
      const event = await this.getAuditEvent(input);
      if (!event || !state.trusted || input.writerEpoch !== state.epoch) return { published: false };
      if (event.state === 'PUBLISHED') {
        return event.eventId === input.eventId && event.eventDigest === input.eventDigest &&
          event.objectVersionId === input.objectVersionId
          ? { published: true, eventId: input.eventId, objectVersionId: input.objectVersionId }
          : { published: false };
      }
      event.state = 'PUBLISHED';
      event.eventId = input.eventId;
      event.eventDigest = input.eventDigest;
      event.objectVersionId = input.objectVersionId;
      return { published: true, eventId: input.eventId, objectVersionId: input.objectVersionId };
    },
    async claimExecution({ executionId, workerId, now, leaseUntil, expectedWriterEpoch }) {
      if (!state.record || state.record.executionId !== executionId ||
          expectedWriterEpoch !== state.epoch || !state.trusted ||
          !['AUDIT_COMMITTED', 'IN_PROGRESS'].includes(state.outbox?.state)) return { claimed: false };
      const expired = state.record.state === 'INVOCATION_PENDING' &&
        Date.parse(state.record.leaseUntil) <= Date.parse(now);
      if (state.record.state !== 'ACCEPTED' && !expired) return { claimed: false };
      state.fence += 1;
      state.record = {
        ...state.record, state: 'INVOCATION_PENDING',
        leaseOwner: workerId, leaseUntil, fencingToken: state.fence, updatedAt: now
      };
      state.outbox.state = 'IN_PROGRESS';
      const eventSequence = auditSequence('WORKER_CLAIMED', state.fence);
      state.auditEvents.push({
        entityType: 'QQQ_EXECUTION_AUDIT_OUTBOX',
        executionId, eventSequence, eventType: 'WORKER_CLAIMED',
        writerEpoch: state.epoch, fencingToken: state.fence,
        workerId, actorId: workerId, reason: null, outcomeDigest: null,
        occurredAt: now, state: 'READY'
      });
      return {
        claimed: true, executionId, writerEpoch: state.epoch,
        fencingToken: state.fence, auditEventSequence: eventSequence,
        record: state.record
      };
    },
    async recordTargetApplied(input) {
      if (!state.record || state.record.leaseOwner !== input.workerId ||
          state.record.fencingToken !== input.fencingToken ||
          state.record.writerEpoch !== input.writerEpoch ||
          state.record.state !== 'INVOCATION_PENDING' ||
          Date.parse(state.record.leaseUntil) <= Date.parse(input.occurredAt)) {
        return { recorded: false };
      }
      const outcomeDigest = sha(canonicalize(input.result));
      const eventSequence = auditSequence('TARGET_APPLIED', input.fencingToken);
      const existing = await this.getAuditEvent({
        executionId: input.executionId, eventSequence
      });
      if (existing) {
        return existing.outcomeDigest === outcomeDigest
          ? { recorded: true, executionId: input.executionId,
              fencingToken: input.fencingToken, auditEventSequence: eventSequence, replay: true }
          : { recorded: false };
      }
      state.record = {
        ...state.record, targetResult: input.result,
        targetResultDigest: outcomeDigest, targetAppliedAt: input.occurredAt,
        updatedAt: input.occurredAt
      };
      state.outbox.state = 'TARGET_APPLIED';
      state.auditEvents.push({
        entityType: 'QQQ_EXECUTION_AUDIT_OUTBOX',
        executionId: input.executionId, eventSequence,
        eventType: 'TARGET_APPLIED', writerEpoch: input.writerEpoch,
        fencingToken: input.fencingToken, workerId: input.workerId,
        actorId: input.workerId, reason: null, outcomeDigest,
        occurredAt: input.occurredAt, state: 'READY'
      });
      return {
        recorded: true, executionId: input.executionId,
        fencingToken: input.fencingToken, auditEventSequence: eventSequence
      };
    },
    async completeExecution(input) {
      const targetSequence = auditSequence('TARGET_APPLIED', input.fencingToken);
      const targetEvent = await this.getAuditEvent({
        executionId: input.executionId, eventSequence: targetSequence
      });
      if (refuseComplete || !state.record || state.record.leaseOwner !== input.workerId ||
          state.record.fencingToken !== input.fencingToken ||
          state.record.writerEpoch !== input.writerEpoch ||
          state.record.state !== 'INVOCATION_PENDING' ||
          targetEvent?.state !== 'PUBLISHED' ||
          Date.parse(state.record.leaseUntil) <= Date.parse(input.completedAt)) {
        return { completed: false };
      }
      const outcomeDigest = sha(canonicalize(input.result));
      state.record = {
        ...state.record, state: 'COMPLETED', result: input.result,
        completedAt: input.completedAt, updatedAt: input.completedAt
      };
      state.outbox.state = 'COMPLETED';
      const eventSequence = auditSequence('COMPLETED', input.fencingToken);
      state.auditEvents.push({
        entityType: 'QQQ_EXECUTION_AUDIT_OUTBOX',
        executionId: input.executionId, eventSequence,
        eventType: 'COMPLETED', writerEpoch: input.writerEpoch,
        fencingToken: input.fencingToken, workerId: input.workerId,
        actorId: input.workerId, reason: null, outcomeDigest,
        occurredAt: input.completedAt, state: 'READY'
      });
      return {
        completed: true, executionId: input.executionId,
        fencingToken: input.fencingToken, auditEventSequence: eventSequence
      };
    },
    async markReconciliationRequired(input) {
      if (!state.record || state.record.leaseOwner !== input.workerId ||
          state.record.fencingToken !== input.fencingToken ||
          state.record.state !== 'INVOCATION_PENDING') return { marked: false };
      state.record = {
        ...state.record, state: 'RECONCILIATION_REQUIRED',
        reason: input.reason, updatedAt: input.at
      };
      state.outbox.state = 'RECONCILIATION_REQUIRED';
      const eventSequence = auditSequence('RECONCILIATION_REQUIRED', input.fencingToken);
      state.auditEvents.push({
        entityType: 'QQQ_EXECUTION_AUDIT_OUTBOX',
        executionId: input.executionId, eventSequence,
        eventType: 'RECONCILIATION_REQUIRED', writerEpoch: input.writerEpoch,
        fencingToken: input.fencingToken, workerId: input.workerId,
        actorId: input.workerId, reason: input.reason, outcomeDigest: null,
        occurredAt: input.at, state: 'READY'
      });
      return {
        marked: true, executionId: input.executionId,
        fencingToken: input.fencingToken, auditEventSequence: eventSequence
      };
    }
  };
}

async function verified(f) {
  const result = await verifyQqqApprovalSet({
    request: f.request, attestations: f.attestations(), trust: f.trust
  });
  assert.equal(result.valid, true, result.reason);
  return result;
}

test('verifies two distinct Ed25519 approvals bound to the exact QQQ proposal', async () => {
  const f = fixture();
  const result = await verified(f);
  assert.equal(result.environment, 'staging');
  assert.equal(result.acceptanceIds.length, 2);
  assert.equal(f.accepted.length, 2);
  assert.equal(f.accepted[0].authenticatedIssuerId, 'issuer-idp-a');
  assert.equal(f.accepted[1].authenticatedIssuerId, 'issuer-idp-b');
});

test('denies a missing server-authenticated requester', async () => {
  const f = fixture();
  delete f.trust.authenticatedPrincipal;
  const result = await verifyQqqApprovalSet({ request: f.request, attestations: f.attestations(), trust: f.trust });
  assert.equal(result.reason, 'QQQ_TRUST_BOUNDARY_ADAPTERS_REQUIRED');
});

test('denies a requester issuer or subject that differs from authenticated identity', async () => {
  const f = fixture();
  f.trust.authenticatedPrincipal.issuerId = 'attacker-controlled-issuer';
  const result = await verifyQqqApprovalSet({ request: f.request, attestations: f.attestations(), trust: f.trust });
  assert.equal(result.reason, 'AUTHENTICATED_REQUESTER_IDENTITY_MISMATCH');
});

test('denies URL-based or unversioned evidence references', async () => {
  const f = fixture();
  const attestations = f.attestations();
  f.request.evidenceManifest[0].url = 'https://example.invalid/evidence';
  const result = await verifyQqqApprovalSet({ request: f.request, attestations, trust: f.trust });
  assert.equal(result.reason, 'EVIDENCE_MUST_BE_CONTENT_ADDRESSED_AND_IMMUTABLE');
});

test('accepts an opaque S3 VersionId at the 1,024-byte UTF-8 boundary without normalization', async () => {
  const f = fixture();
  f.request.evidenceManifest[0].immutableVersionId = 'é'.repeat(512);
  const result = await verified(f);
  assert.equal(Buffer.byteLength(f.request.evidenceManifest[0].immutableVersionId, 'utf8'), 1024);
  assert.equal(result.valid, true);
});

test('rejects an S3 VersionId that exceeds the 1,024-byte UTF-8 limit', async () => {
  const f = fixture();
  f.request.evidenceManifest[0].immutableVersionId = 'é'.repeat(513);
  const result = await verifyQqqApprovalSet({
    request: f.request, attestations: f.attestations(), trust: f.trust
  });
  assert.equal(result.valid, false);
  assert.equal(result.reason, 'EVIDENCE_BINDING_INVALID_OR_STALE');
});

test('rejects malformed UTF-16 that cannot round-trip as an S3 UTF-8 VersionId', async () => {
  const f = fixture();
  f.request.evidenceManifest[0].immutableVersionId = '\uD800';
  const result = await verifyQqqApprovalSet({
    request: f.request, attestations: f.attestations(), trust: f.trust
  });
  assert.equal(result.valid, false);
  assert.equal(result.reason, 'EVIDENCE_BINDING_INVALID_OR_STALE');
});

test('denies evidence that has expired at trusted verification time', async () => {
  const f = fixture();
  const attestations = f.attestations();
  f.request.evidenceManifest[0].expiresAt = '2026-11-07T10:59:59.000Z';
  const result = await verifyQqqApprovalSet({ request: f.request, attestations, trust: f.trust });
  assert.equal(result.reason, 'EVIDENCE_BINDING_INVALID_OR_STALE');
});

test('denies evidence whose content or provenance is not independently verified', async () => {
  const f = fixture();
  f.trust.evidenceVerifier.verifyManifest = async () => ({
    valid: false,
    manifestDigest: '0'.repeat(64),
    verifiedItemCount: 0
  });
  const result = await verifyQqqApprovalSet({
    request: f.request, attestations: f.attestations(), trust: f.trust
  });
  assert.equal(result.reason, 'EVIDENCE_PROVENANCE_NOT_VERIFIED');
  assert.equal(f.accepted.length, 0);
});

test('denies when the independent evidence verifier is unavailable', async () => {
  const f = fixture();
  delete f.trust.evidenceVerifier;
  const result = await verifyQqqApprovalSet({
    request: f.request, attestations: f.attestations(), trust: f.trust
  });
  assert.equal(result.reason, 'QQQ_TRUST_BOUNDARY_ADAPTERS_REQUIRED');
  assert.equal(f.accepted.length, 0);
});

test('denies a proposal changed after the approvers signed it', async () => {
  const f = fixture();
  const attestations = f.attestations();
  f.request.sourceCommitSha = 'b'.repeat(40);
  const result = await verifyQqqApprovalSet({ request: f.request, attestations, trust: f.trust });
  assert.equal(result.reason, 'APPROVAL_PROPOSAL_BINDING_MISMATCH');
});

test('denies target config version drift before approval', async () => {
  const f = fixture();
  const attestations = f.attestations();
  f.request.configVersion = 'config-v6';
  const result = await verifyQqqApprovalSet({ request: f.request, attestations, trust: f.trust });
  assert.equal(result.reason, 'TARGET_TENANT_ENVIRONMENT_OR_CONFIG_VERSION_MISMATCH');
});

test('denies production environment from the staging-only policy', async () => {
  const f = fixture();
  const attestations = f.attestations();
  f.request.environment = 'production';
  const result = await verifyQqqApprovalSet({ request: f.request, attestations, trust: f.trust });
  assert.equal(result.reason, 'INVALID_QQQ_PROPOSAL_BINDING');
});

test('denies a policy version mismatch', async () => {
  const f = fixture();
  const attestations = f.attestations();
  f.request.policyVersion = 'policy-old';
  const result = await verifyQqqApprovalSet({ request: f.request, attestations, trust: f.trust });
  assert.equal(result.reason, 'TRUSTED_POLICY_MISMATCH');
});

test('denies an action with no trusted policy entry', async () => {
  const f = fixture();
  const attestations = f.attestations();
  f.request.action = 'UNREGISTERED_ACTION';
  const result = await verifyQqqApprovalSet({ request: f.request, attestations, trust: f.trust });
  assert.equal(result.reason, 'TRUSTED_POLICY_MISMATCH');
});

test('requires exactly the policy-defined number of distinct approvers', async () => {
  const f = fixture();
  const result = await verifyQqqApprovalSet({
    request: f.request, attestations: f.attestations().slice(0, 1), trust: f.trust
  });
  assert.equal(result.reason, 'INSUFFICIENT_DISTINCT_APPROVALS');
});

test('denies duplicate approver issuer/subject pairs', async () => {
  const f = fixture();
  const one = f.attestations()[0];
  const result = await verifyQqqApprovalSet({
    request: f.request, attestations: [one, one], trust: f.trust
  });
  assert.equal(result.reason, 'REQUESTER_OR_DUPLICATE_APPROVER');
});

test('denies an approval from the requester', async () => {
  const f = fixture();
  const requesterKey = generateKeyPairSync('ed25519');
  const keyId = 'requester-key';
  const publicKeyPem = requesterKey.publicKey.export({ type: 'spki', format: 'pem' });
  const fingerprint = createHash('sha256')
    .update(requesterKey.publicKey.export({ type: 'spki', format: 'der' })).digest('hex');
  f.keys.set(keyId, {
    keyId, subjectId: f.requester.subjectId, status: 'ACTIVE', algorithm: 'Ed25519',
    validFrom: '2026-01-01T00:00:00.000Z', validUntil: '2027-01-01T00:00:00.000Z',
    publicKeyPem, fingerprint, privateKey: requesterKey.privateKey
  });
  f.principals.set(f.requester.subjectId, {
    ...f.requester, audiences: [f.policy.audience],
    roles: ['CHANGE_APPROVER'], scopes: ['QQQ:CONFIG_UPDATE']
  });
  const binding = computeQqqProposalBinding({
    request: f.request, target: f.target, policy: f.policy, requester: f.requester, trustedNow: NOW
  });
  const payload = {
    ...f.attestations()[0].payload,
    approverId: f.requester.subjectId,
    subjectId: f.requester.subjectId,
    approverIssuerId: f.requester.issuerId,
    nonce: 'nonce-self-approval',
    proposalDigest: binding.proposalDigest,
    evidenceManifestDigest: binding.evidenceManifestDigest
  };
  const envelope = { keyId, algorithm: 'Ed25519', payload };
  const signature = sign(null, Buffer.from(canonicalize(envelope)), requesterKey.privateKey).toString('base64');
  const self = { payload, signature: { ...envelope, value: signature } };
  const result = await verifyQqqApprovalSet({
    request: f.request, attestations: [self, f.attestations()[1]], trust: f.trust
  });
  assert.equal(result.reason, 'REQUESTER_OR_DUPLICATE_APPROVER');
});

test('denies mismatched reviewer issuer even with an otherwise valid signature', async () => {
  const f = fixture();
  const attestations = f.attestations({
    mutatePayload: payload => ({ ...payload, approverIssuerId: 'wrong-issuer' })
  });
  const result = await verifyQqqApprovalSet({ request: f.request, attestations, trust: f.trust });
  assert.equal(result.reason, 'APPROVER_ISSUER_SUBJECT_OR_TENANT_MISMATCH');
});

test('denies a modified Ed25519 signature', async () => {
  const f = fixture();
  const attestations = f.attestations();
  attestations[0].signature.value = 'A'.repeat(88);
  const result = await verifyQqqApprovalSet({ request: f.request, attestations, trust: f.trust });
  assert.equal(result.reason, 'APPROVAL_SIGNATURE_INVALID');
});

test('does not accept a caller-invented approval array as verified provenance', async () => {
  const f = fixture();
  const store = fakeExecutionStore();
  const result = await acceptQqqExecution({
    request: f.request, verifiedApprovals: [], trust: { executionStore: store }
  });
  assert.equal(result.reason, 'VERIFIED_QQQ_APPROVAL_SET_REQUIRED');
});

test('atomically accepts a verified execution and action outbox', async () => {
  const f = fixture();
  const result = await verified(f);
  const store = fakeExecutionStore();
  const accepted = await acceptQqqExecution({
    request: f.request, verifiedApprovals: result.approvals,
    trust: { ...f.trust, executionStore: store }
  });
  assert.equal(accepted.accepted, true, accepted.reason);
  assert.equal(accepted.state, 'ACCEPTED');
  assert.equal(store.state.record.executionId, accepted.executionId);
  assert.equal(store.state.outbox.state, 'AUDIT_COMMITTED');
  assert.ok(store.state.outbox.acceptanceAuditEventId);
  assert.ok(store.state.outbox.acceptanceAuditObjectVersionId);
  assert.deepEqual(store.state.record.acceptanceIds, result.acceptanceIds);
  assert.equal(f.wormObjects.size, 1);
});

test('acceptance retries return the same execution identity without a second outbox', async () => {
  const f = fixture();
  const result = await verified(f);
  const store = fakeExecutionStore();
  const trust = { ...f.trust, executionStore: store };
  const first = await acceptQqqExecution({ request: f.request, verifiedApprovals: result.approvals, trust });
  const second = await acceptQqqExecution({ request: f.request, verifiedApprovals: result.approvals, trust });
  assert.equal(first.executionId, second.executionId);
  assert.equal(second.replay, true);
});

test('replayed acceptance publishes from persisted acceptedAt when the trusted clock advances', async () => {
  const f = fixture();
  const approvals = await verified(f);
  const store = fakeExecutionStore();
  const trust = { ...f.trust, executionStore: store };
  const first = await acceptQqqExecution({
    request: f.request, verifiedApprovals: approvals.approvals, trust
  });
  f.setTrustedNow('2026-11-07T11:00:05.000Z');
  const second = await acceptQqqExecution({
    request: f.request, verifiedApprovals: approvals.approvals, trust
  });
  assert.equal(first.accepted, true, first.reason);
  assert.equal(second.accepted, true, second.reason);
  assert.equal(second.replay, true);
  assert.equal(second.executionId, first.executionId);
  assert.equal(store.state.record.acceptedAt, NOW);
  const acceptanceEvents = [...f.wormObjects.values()]
    .filter(item => item.event.eventType === 'ACCEPTED');
  assert.equal(acceptanceEvents.length, 1);
  assert.equal(acceptanceEvents[0].event.occurredAt, NOW);
});

test('denies a proposal modified between approval and execution acceptance', async () => {
  const f = fixture();
  const result = await verified(f);
  f.request.proposalContent.enabled = false;
  const accepted = await acceptQqqExecution({
    request: f.request, verifiedApprovals: result.approvals,
    trust: { ...f.trust, executionStore: fakeExecutionStore() }
  });
  assert.equal(accepted.reason, 'QQQ_PROPOSAL_CHANGED_AFTER_APPROVAL');
});

test('denies acceptance if the authoritative writer is not active', async () => {
  const f = fixture();
  const result = await verified(f);
  const store = fakeExecutionStore({ trusted: false });
  const accepted = await acceptQqqExecution({
    request: f.request, verifiedApprovals: result.approvals,
    trust: { ...f.trust, executionStore: store }
  });
  assert.equal(accepted.reason, 'TRUSTED_WRITER_EPOCH_UNAVAILABLE');
});

test('denies acceptance when the transactional target version has moved', async () => {
  const f = fixture();
  const result = await verified(f);
  const store = fakeExecutionStore({ targetConfigVersion: 'config-v8' });
  const accepted = await acceptQqqExecution({
    request: f.request, verifiedApprovals: result.approvals,
    trust: { ...f.trust, executionStore: store }
  });
  assert.equal(accepted.reason, 'ATOMIC_EXECUTION_ACCEPTANCE_NOT_CONFIRMED');
});

test('dispatches a not-yet-applied action once and completes with the current fence', async () => {
  const f = fixture();
  const approvals = await verified(f);
  const store = fakeExecutionStore();
  const trust = { ...f.trust, executionStore: store };
  const accepted = await acceptQqqExecution({ request: f.request, verifiedApprovals: approvals.approvals, trust });
  let applyCalls = 0;
  let appliedInput;
  const result = await dispatchQqqExecution({
    executionId: accepted.executionId, workerId: 'worker-01', trust,
    targetAdapter: {
      async lookupByIdempotencyKey() { return { outcome: 'NOT_APPLIED' }; },
      async applyOnce(input) {
        applyCalls += 1;
        appliedInput = input;
        return {
          applied: true,
          idempotencyKey: input.idempotencyKey,
          proposalContentDigest: input.proposalContentDigest,
          result: { version: 'config-v8' }
        };
      }
    }
  });
  assert.equal(result.completed, true, JSON.stringify(result));
  assert.equal(applyCalls, 1);
  assert.deepEqual(appliedInput.proposalContent, f.request.proposalContent);
  assert.equal(appliedInput.proposalContentDigest, sha(canonicalize(f.request.proposalContent)));
  assert.equal(store.state.record.state, 'COMPLETED');
  assert.equal(store.state.outbox.state, 'COMPLETED');
  const lifecycleTypes = [...f.wormObjects.values()].map(item => item.event.eventType).sort();
  assert.deepEqual(lifecycleTypes, ['ACCEPTED', 'COMPLETED', 'TARGET_APPLIED', 'WORKER_CLAIMED']);
});

test('reconciles independently enumerated WORM events against the exact execution ID', async () => {
  const f = fixture();
  const approvals = await verified(f);
  const store = fakeExecutionStore();
  const trust = { ...f.trust, executionStore: store };
  const accepted = await acceptQqqExecution({
    request: f.request, verifiedApprovals: approvals.approvals, trust
  });
  const dispatched = await dispatchQqqExecution({
    executionId: accepted.executionId, workerId: 'worker-audit', trust,
    targetAdapter: {
      async lookupByIdempotencyKey() { return { outcome: 'NOT_APPLIED' }; },
      async applyOnce(input) {
        return {
          applied: true,
          idempotencyKey: input.idempotencyKey,
          proposalContentDigest: input.proposalContentDigest,
          result: { version: 'config-v8' }
        };
      }
    }
  });
  assert.equal(dispatched.completed, true, JSON.stringify(dispatched));
  const reconciliation = await reconcileQqqExecutionAudit({
    executionId: accepted.executionId, trust
  });
  assert.equal(reconciliation.valid, true, reconciliation.reason);
  assert.equal(reconciliation.reconciled, true);
  assert.equal(reconciliation.executionCount, 1);
  assert.equal(reconciliation.eventCount, 4);
  assert.deepEqual(reconciliation.eventTypes, [
    'ACCEPTED', 'COMPLETED', 'TARGET_APPLIED', 'WORKER_CLAIMED'
  ]);
});

test('does not dispatch until a failed acceptance WORM publication is retried and committed', async () => {
  const f = fixture();
  const approvals = await verified(f);
  const store = fakeExecutionStore();
  const trust = { ...f.trust, executionStore: store };
  const originalAppend = trust.executionAudit.append.bind(trust.executionAudit);
  trust.executionAudit.append = async input => input.eventType === 'ACCEPTED'
    ? { valid: false, reason: 'SIMULATED_WORM_OUTAGE' }
    : originalAppend(input);
  const refused = await acceptQqqExecution({
    request: f.request, verifiedApprovals: approvals.approvals, trust
  });
  assert.equal(refused.reason, 'QQQ_ACCEPTANCE_WORM_AUDIT_PENDING');
  assert.equal(store.state.outbox.state, 'READY');
  let applyCalls = 0;
  const blocked = await dispatchQqqExecution({
    executionId: store.state.record.executionId, workerId: 'worker-blocked', trust,
    targetAdapter: {
      async lookupByIdempotencyKey() { return { outcome: 'NOT_APPLIED' }; },
      async applyOnce() { applyCalls += 1; return { applied: true }; }
    }
  });
  assert.equal(blocked.reason, 'EXECUTION_CLAIM_OR_FENCING_FAILED');
  assert.equal(applyCalls, 0);

  trust.executionAudit.append = originalAppend;
  const retried = await retryQqqAcceptanceAudit({
    executionId: store.state.record.executionId, trust
  });
  assert.equal(retried.valid, true, retried.reason);
  assert.equal(store.state.outbox.state, 'AUDIT_COMMITTED');
  const nowAllowed = await dispatchQqqExecution({
    executionId: store.state.record.executionId, workerId: 'worker-retry', trust,
    targetAdapter: {
      async lookupByIdempotencyKey() { return { outcome: 'NOT_APPLIED' }; },
      async applyOnce(input) {
        applyCalls += 1;
        return {
          applied: true,
          idempotencyKey: input.idempotencyKey,
          proposalContentDigest: input.proposalContentDigest,
          result: { version: 'config-v8' }
        };
      }
    }
  });
  assert.equal(nowAllowed.completed, true, JSON.stringify(nowAllowed));
  assert.equal(applyCalls, 1);
});

test('holds a claimed action if its WORM claim event is unavailable before target mutation', async () => {
  const f = fixture();
  const approvals = await verified(f);
  const store = fakeExecutionStore();
  const trust = { ...f.trust, executionStore: store };
  const accepted = await acceptQqqExecution({
    request: f.request, verifiedApprovals: approvals.approvals, trust
  });
  const originalAppend = trust.executionAudit.append.bind(trust.executionAudit);
  trust.executionAudit.append = async input => input.eventType === 'WORKER_CLAIMED'
    ? { valid: false, reason: 'SIMULATED_WORM_OUTAGE' }
    : originalAppend(input);
  let applyCalls = 0;
  const result = await dispatchQqqExecution({
    executionId: accepted.executionId, workerId: 'worker-audit-fail', trust,
    targetAdapter: {
      async lookupByIdempotencyKey() { return { outcome: 'NOT_APPLIED' }; },
      async applyOnce() { applyCalls += 1; return { applied: true }; }
    }
  });
  assert.equal(result.reason, 'RECONCILIATION_AUDIT_PENDING');
  assert.equal(applyCalls, 0);
  assert.equal(store.state.record.state, 'RECONCILIATION_REQUIRED');
  trust.executionAudit.append = originalAppend;
  const reconciliation = await dispatchQqqExecution({
    executionId: accepted.executionId, workerId: 'worker-audit-fail', trust,
    targetAdapter: {
      async lookupByIdempotencyKey() { return { outcome: 'UNKNOWN' }; },
      async applyOnce() { applyCalls += 1; return { applied: true }; }
    }
  });
  assert.equal(reconciliation.reason, 'RECONCILIATION_REQUIRED');
  assert.equal(applyCalls, 0);
});

test('sanitizes thrown WORM append errors before persisting and publishes the reconciliation hold', async () => {
  const f = fixture();
  const approvals = await verified(f);
  const store = fakeExecutionStore();
  const trust = { ...f.trust, executionStore: store };
  const accepted = await acceptQqqExecution({
    request: f.request, verifiedApprovals: approvals.approvals, trust
  });
  const originalAppend = trust.executionAudit.append.bind(trust.executionAudit);
  let throwOnce = true;
  trust.executionAudit.append = async input => {
    if (input.eventType === 'WORKER_CLAIMED' && throwOnce) {
      throwOnce = false;
      throw new Error('connect ECONNREFUSED 10.0.0.1:443');
    }
    return originalAppend(input);
  };
  let applyCalls = 0;
  const result = await dispatchQqqExecution({
    executionId: accepted.executionId, workerId: 'worker-audit-exception', trust,
    targetAdapter: {
      async lookupByIdempotencyKey() { return { outcome: 'NOT_APPLIED' }; },
      async applyOnce() { applyCalls += 1; return { applied: true }; }
    }
  });
  assert.equal(result.reason, 'RECONCILIATION_REQUIRED', JSON.stringify(result));
  assert.ok(result.auditEventId);
  assert.equal(applyCalls, 0);
  assert.equal(store.state.record.state, 'RECONCILIATION_REQUIRED');
  assert.match(store.state.record.reason, /^[A-Za-z0-9._:-]{1,200}$/);
  assert.equal(store.state.record.reason.includes('10.0.0.1'), false);
  const holdEvent = store.state.auditEvents.find(event =>
    event.eventType === 'RECONCILIATION_REQUIRED');
  assert.ok(holdEvent);
  assert.match(holdEvent.reason, /^[A-Za-z0-9._:-]{1,200}$/);
  assert.equal(holdEvent.state, 'PUBLISHED');
});

test('retries a missing terminal WORM event without claiming or applying a completed action again', async () => {
  const f = fixture();
  const approvals = await verified(f);
  const store = fakeExecutionStore();
  const trust = { ...f.trust, executionStore: store };
  const accepted = await acceptQqqExecution({
    request: f.request, verifiedApprovals: approvals.approvals, trust
  });
  const originalAppend = trust.executionAudit.append.bind(trust.executionAudit);
  trust.executionAudit.append = async input => input.eventType === 'COMPLETED'
    ? { valid: false, reason: 'SIMULATED_WORM_OUTAGE' }
    : originalAppend(input);
  let applyCalls = 0;
  const pending = await dispatchQqqExecution({
    executionId: accepted.executionId, workerId: 'worker-terminal', trust,
    targetAdapter: {
      async lookupByIdempotencyKey() { return { outcome: 'NOT_APPLIED' }; },
      async applyOnce(input) {
        applyCalls += 1;
        return {
          applied: true,
          idempotencyKey: input.idempotencyKey,
          proposalContentDigest: input.proposalContentDigest,
          result: { version: 'config-v8' }
        };
      }
    }
  });
  assert.equal(pending.reason.startsWith('QQQ_COMPLETION_AUDIT_PENDING'), true, pending.reason);
  assert.equal(store.state.record.state, 'COMPLETED');
  trust.executionAudit.append = originalAppend;
  const retried = await dispatchQqqExecution({
    executionId: accepted.executionId, workerId: 'worker-terminal', trust,
    targetAdapter: {
      async lookupByIdempotencyKey() { throw new Error('must not query target after completion'); },
      async applyOnce() { applyCalls += 1; throw new Error('must not apply again'); }
    }
  });
  assert.equal(retried.completed, true, JSON.stringify(retried));
  assert.equal(retried.replayedAudit, true);
  assert.equal(applyCalls, 1);
});

test('recovers an already-applied target result without invoking the mutation again', async () => {
  const f = fixture();
  const approvals = await verified(f);
  const store = fakeExecutionStore();
  const trust = { ...f.trust, executionStore: store };
  const accepted = await acceptQqqExecution({ request: f.request, verifiedApprovals: approvals.approvals, trust });
  let applyCalls = 0;
  const result = await dispatchQqqExecution({
    executionId: accepted.executionId, workerId: 'worker-02', trust,
    targetAdapter: {
      async lookupByIdempotencyKey() { return {
        outcome: 'APPLIED',
        proposalContentDigest: sha(canonicalize(f.request.proposalContent)),
        result: { version: 'config-v8' }
      }; },
      async applyOnce() { applyCalls += 1; throw new Error('must not be called'); }
    }
  });
  assert.equal(result.completed, true);
  assert.equal(result.recoveredByIdempotencyLookup, true);
  assert.equal(applyCalls, 0);
});

test('unknown target outcome is quarantined without retrying the mutation', async () => {
  const f = fixture();
  const approvals = await verified(f);
  const store = fakeExecutionStore();
  const trust = { ...f.trust, executionStore: store };
  const accepted = await acceptQqqExecution({ request: f.request, verifiedApprovals: approvals.approvals, trust });
  let applyCalls = 0;
  const result = await dispatchQqqExecution({
    executionId: accepted.executionId, workerId: 'worker-03', trust,
    targetAdapter: {
      async lookupByIdempotencyKey() { return { outcome: 'UNKNOWN' }; },
      async applyOnce() { applyCalls += 1; return { applied: true }; }
    }
  });
  assert.equal(result.reason, 'RECONCILIATION_REQUIRED');
  assert.equal(applyCalls, 0);
  assert.equal(store.state.record.state, 'RECONCILIATION_REQUIRED');
});

test('completion failure after target application moves the execution to reconciliation', async () => {
  const f = fixture();
  const approvals = await verified(f);
  const store = fakeExecutionStore({ refuseComplete: true });
  const trust = { ...f.trust, executionStore: store };
  const accepted = await acceptQqqExecution({ request: f.request, verifiedApprovals: approvals.approvals, trust });
  const result = await dispatchQqqExecution({
    executionId: accepted.executionId, workerId: 'worker-04', trust,
    targetAdapter: {
      async lookupByIdempotencyKey() { return {
        outcome: 'APPLIED',
        proposalContentDigest: sha(canonicalize(f.request.proposalContent)),
        result: { version: 'config-v8' }
      }; },
      async applyOnce() { throw new Error('must not be called'); }
    }
  });
  assert.equal(result.reason, 'RECONCILIATION_REQUIRED', result.auditFailureReason);
  assert.equal(store.state.record.state, 'RECONCILIATION_REQUIRED');
  assert.equal(store.state.outbox.state, 'RECONCILIATION_REQUIRED');
});

test('does not let a superseded worker mark another worker execution for reconciliation', async () => {
  const f = fixture();
  const approvals = await verified(f);
  const store = fakeExecutionStore();
  const trust = { ...f.trust, executionStore: store };
  const accepted = await acceptQqqExecution({
    request: f.request, verifiedApprovals: approvals.approvals, trust
  });
  store.completeExecution = async input => {
    store.state.record = {
      ...store.state.record, fencingToken: input.fencingToken + 1
    };
    return { completed: false };
  };
  const result = await dispatchQqqExecution({
    executionId: accepted.executionId, workerId: 'worker-superseded', trust,
    targetAdapter: {
      async lookupByIdempotencyKey() {
        return {
          outcome: 'APPLIED',
          proposalContentDigest: sha(canonicalize(f.request.proposalContent)),
          result: { version: 'config-v8' }
        };
      },
      async applyOnce() { throw new Error('must not be called'); }
    }
  });
  assert.equal(result.reason, 'RECONCILIATION_HOLD_NOT_CONFIRMED');
  assert.equal(store.state.record.state, 'INVOCATION_PENDING');
  assert.equal(store.state.record.fencingToken, 2);
  assert.equal(store.state.outbox.state, 'TARGET_APPLIED');
});

test('target invocation errors create a reconciliation hold rather than blind replay', async () => {
  const f = fixture();
  const approvals = await verified(f);
  const store = fakeExecutionStore();
  const trust = { ...f.trust, executionStore: store };
  const accepted = await acceptQqqExecution({ request: f.request, verifiedApprovals: approvals.approvals, trust });
  const result = await dispatchQqqExecution({
    executionId: accepted.executionId, workerId: 'worker-05', trust,
    targetAdapter: {
      async lookupByIdempotencyKey() { return { outcome: 'NOT_APPLIED' }; },
      async applyOnce() { throw new Error('simulated connection loss'); }
    }
  });
  assert.equal(result.reason, 'RECONCILIATION_REQUIRED');
  assert.equal(store.state.record.state, 'RECONCILIATION_REQUIRED');
});
