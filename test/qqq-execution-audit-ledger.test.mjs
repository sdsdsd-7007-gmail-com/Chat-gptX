import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createQqqExecutionAuditCoordinator } from '../src/qqq/execution-audit-ledger.mjs';

const NOW = '2026-11-07T11:00:00.000Z';
const sha = value => createHash('sha256').update(value).digest('hex');

function execution() {
  return {
    contract: 'QQQ-EXECUTION-v1',
    executionId: sha('execution-001'),
    requestDigest: sha('request'),
    proposalDigest: sha('proposal'),
    proposalContentDigest: sha('proposal-content'),
    evidenceManifestDigest: sha('evidence'),
    acceptanceIds: ['accept-approver-1', 'accept-approver-2'],
    requesterIssuerId: 'issuer-a',
    requesterSubjectId: 'requester-1',
    tenantId: 'tenant-a',
    action: 'QQQ_CONFIG_UPDATE',
    targetId: 'target-001',
    environment: 'staging',
    repositoryId: 'repo-001',
    sourceCommitSha: 'a'.repeat(40),
    buildArtifactSha256: sha('build'),
    configVersion: 'config-v7',
    policyVersion: 'policy-v1',
    audience: 'qqq-staging-api',
    writerEpoch: 7,
    acceptedAt: NOW,
    state: 'ACCEPTED'
  };
}

function setup({ retainExtraMs = 1000, failClock = false } = {}) {
  const events = new Map();
  const versions = new Map();
  let appendCalls = 0;
  const wormAudit = {
    async appendOrGet({ acceptanceId, eventDigest, event }) {
      appendCalls += 1;
      const existing = events.get(acceptanceId);
      if (existing && existing.eventDigest !== eventDigest) {
        throw new Error('WORM_IDEMPOTENCY_CONFLICT');
      }
      const objectVersionId = existing?.objectVersionId || 'worm-version:' + acceptanceId;
      events.set(acceptanceId, { event, eventDigest, objectVersionId });
      versions.set(objectVersionId, {
        retainUntil: new Date(Date.parse(event.requiredRetainUntil) + retainExtraMs).toISOString()
      });
      return { accepted: true, acceptanceId, eventDigest, objectVersionId };
    },
    async verifyRetention({ objectVersionId }) {
      const version = versions.get(objectVersionId);
      return version ? {
        valid: true, objectVersionId, mode: 'COMPLIANCE',
        retainUntil: version.retainUntil
      } : { valid: false };
    },
    async listAcceptanceEvents({ independentlyEnumerated }) {
      if (independentlyEnumerated !== true) throw new Error('INDEPENDENT_ENUMERATION_REQUIRED');
      return [...events.values()].map(item => ({
        ...item.event,
        eventDigest: item.eventDigest,
        objectVersionId: item.objectVersionId
      }));
    }
  };
  const trustedClock = {
    async now() {
      if (failClock) throw new Error('clock unavailable');
      return NOW;
    }
  };
  const retentionPolicy = {
    approved: true,
    environment: 'staging',
    policyId: 'qqq-audit-policy-v1',
    auditRetentionMs: 90 * 24 * 60 * 60 * 1000,
    maxClockSkewMs: 60_000,
    maxFailoverUncertaintyMs: 120_000,
    safetyMarginMs: 60_000
  };
  const coordinator = createQqqExecutionAuditCoordinator({
    wormAudit, trustedClock, retentionPolicy
  });
  return { coordinator, events, versions, appendCalls, wormAudit, trustedClock, retentionPolicy };
}

test('publishes an exact-version Compliance WORM event for a QQQ lifecycle transition', async () => {
  const f = setup();
  const result = await f.coordinator.append({
    execution: execution(), eventType: 'ACCEPTED', actorId: 'requester-1'
  });
  assert.equal(result.valid, true);
  assert.equal(result.published, true);
  assert.equal(result.eventType, 'ACCEPTED');
  assert.ok(result.objectVersionId);
  const event = f.events.get(result.eventId).event;
  assert.equal(event.contract, 'QQQ-EXECUTION-AUDIT-v1');
  assert.equal(event.executionId, execution().executionId);
  assert.equal(event.acceptanceId, result.eventId);
  assert.equal(event.retentionPolicyId, 'qqq-audit-policy-v1');
  assert.ok(Date.parse(event.requiredRetainUntil) > Date.parse(NOW));
});

test('uses deterministic event identity so an identical retry is idempotent', async () => {
  const f = setup();
  const input = {
    execution: execution(), eventType: 'WORKER_CLAIMED', actorId: 'worker-1',
    workerId: 'worker-1', fencingToken: 4
  };
  const one = await f.coordinator.append(input);
  const two = await f.coordinator.append(input);
  assert.equal(one.valid, true);
  assert.equal(two.valid, true);
  assert.equal(one.eventId, two.eventId);
  assert.equal(one.eventDigest, two.eventDigest);
  assert.equal(one.objectVersionId, two.objectVersionId);
  assert.equal(f.events.size, 1);
});

test('denies the event if the exact WORM version is not in Compliance mode', async () => {
  const f = setup();
  f.wormAudit.verifyRetention = async ({ objectVersionId }) => ({
    valid: true, objectVersionId, mode: 'GOVERNANCE',
    retainUntil: '2027-12-31T00:00:00.000Z'
  });
  const result = await f.coordinator.append({
    execution: execution(), eventType: 'COMPLETED', actorId: 'worker-1',
    workerId: 'worker-1', fencingToken: 1, outcome: { applied: true }
  });
  assert.equal(result.valid, false);
  assert.equal(result.reason, 'QQQ_WORM_EXACT_VERSION_RETENTION_NOT_VERIFIED');
});

test('denies an event whose exact object version has insufficient retention', async () => {
  const f = setup({ retainExtraMs: -1 });
  const result = await f.coordinator.append({
    execution: execution(), eventType: 'TARGET_APPLIED', actorId: 'worker-1',
    workerId: 'worker-1', fencingToken: 1, outcome: { applied: true }
  });
  assert.equal(result.valid, false);
  assert.equal(result.reason, 'QQQ_WORM_EXACT_VERSION_RETENTION_NOT_VERIFIED');
});

test('fails closed when trusted time is unavailable', async () => {
  const f = setup({ failClock: true });
  const result = await f.coordinator.append({
    execution: execution(), eventType: 'ACCEPTED', actorId: 'requester-1'
  });
  assert.equal(result.reason, 'TRUSTED_CLOCK_UNAVAILABLE');
});

test('rejects an unapproved or incomplete retention policy', () => {
  const f = setup();
  assert.throws(() => createQqqExecutionAuditCoordinator({
    wormAudit: f.wormAudit,
    trustedClock: f.trustedClock,
    retentionPolicy: { ...f.retentionPolicy, approved: false }
  }), /QQQ_EXECUTION_AUDIT_CONFIGURATION_REQUIRED/);
});

test('independently reconciles the complete accepted-claimed-applied-completed WORM chain', async () => {
  const f = setup();
  const record = execution();
  const accepted = await f.coordinator.append({
    execution: record, eventType: 'ACCEPTED', actorId: 'requester-1'
  });
  const claimed = await f.coordinator.append({
    execution: record, eventType: 'WORKER_CLAIMED', actorId: 'worker-1',
    workerId: 'worker-1', fencingToken: 1
  });
  const applied = await f.coordinator.append({
    execution: record, eventType: 'TARGET_APPLIED', actorId: 'worker-1',
    workerId: 'worker-1', fencingToken: 1, outcome: { configVersion: 'config-v8' }
  });
  const completed = await f.coordinator.append({
    execution: record, eventType: 'COMPLETED', actorId: 'worker-1',
    workerId: 'worker-1', fencingToken: 1, outcome: { configVersion: 'config-v8' }
  });
  assert.equal(accepted.valid, true);
  assert.equal(claimed.valid, true);
  assert.equal(applied.valid, true);
  assert.equal(completed.valid, true);
  const result = await f.coordinator.reconcile({ expectedExecutionId: record.executionId });
  assert.equal(result.valid, true, result.reason);
  assert.equal(result.reconciled, true);
  assert.equal(result.eventCount, 4);
  assert.equal(result.executionCount, 1);
  assert.deepEqual(result.eventTypes, ['ACCEPTED', 'COMPLETED', 'TARGET_APPLIED', 'WORKER_CLAIMED']);
  assert.match(result.manifestDigest, /^[a-f0-9]{64}$/);
});

test('does not treat an acceptance-only ledger as complete for a completed execution record', async () => {
  const f = setup();
  const record = execution();
  await f.coordinator.append({
    execution: record, eventType: 'ACCEPTED', actorId: 'requester-1'
  });
  const result = await f.coordinator.reconcile({
    expectedExecutionId: record.executionId,
    expectedExecutionRecord: {
      ...record,
      state: 'COMPLETED',
      fencingToken: 1
    }
  });
  assert.equal(result.valid, false);
  assert.equal(result.reason, 'QQQ_EXECUTION_STATE_NOT_COVERED_BY_WORM_AUDIT');
  assert.equal(result.missingEventType, 'WORKER_CLAIMED');
});

test('fails independent reconciliation on a WORM event digest mismatch', async () => {
  const f = setup();
  const record = execution();
  await f.coordinator.append({
    execution: record, eventType: 'ACCEPTED', actorId: 'requester-1'
  });
  const originalList = f.wormAudit.listAcceptanceEvents.bind(f.wormAudit);
  f.wormAudit.listAcceptanceEvents = async input => {
    const events = await originalList(input);
    return events.map(event => ({ ...event, eventDigest: '0'.repeat(64) }));
  };
  const result = await f.coordinator.reconcile({ expectedExecutionId: record.executionId });
  assert.equal(result.valid, false);
  assert.equal(result.reason, 'QQQ_WORM_EVENT_DIGEST_MISMATCH');
});

test('fails independent reconciliation when a completion has no matching target-applied event', async () => {
  const f = setup();
  const record = execution();
  await f.coordinator.append({
    execution: record, eventType: 'ACCEPTED', actorId: 'requester-1'
  });
  await f.coordinator.append({
    execution: record, eventType: 'WORKER_CLAIMED', actorId: 'worker-1',
    workerId: 'worker-1', fencingToken: 1
  });
  await f.coordinator.append({
    execution: record, eventType: 'COMPLETED', actorId: 'worker-1',
    workerId: 'worker-1', fencingToken: 1, outcome: { configVersion: 'config-v8' }
  });
  const result = await f.coordinator.reconcile({ expectedExecutionId: record.executionId });
  assert.equal(result.valid, false);
  assert.equal(result.reason, 'QQQ_WORM_COMPLETION_WITHOUT_TARGET_EVENT');
});

test('rejects unsupported event types and missing actor identity', async () => {
  const f = setup();
  assert.equal((await f.coordinator.append({
    execution: execution(), eventType: 'DELETE', actorId: 'worker-1'
  })).reason, 'INVALID_QQQ_EXECUTION_AUDIT_EVENT');
  assert.equal((await f.coordinator.append({
    execution: execution(), eventType: 'COMPLETED'
  })).reason, 'INVALID_QQQ_EXECUTION_AUDIT_EVENT');
});
