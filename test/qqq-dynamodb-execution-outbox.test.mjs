import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createDynamoDbExecutionOutboxAdapter } from '../src/qqq/dynamodb-execution-outbox.mjs';

const NOW = '2026-11-07T11:00:00.000Z';
const EXECUTION_ID = 'a'.repeat(64);
const REQUEST_DIGEST = 'b'.repeat(64);
const PROPOSAL_DIGEST = 'c'.repeat(64);
const PROPOSAL_CONTENT = { setting: 'approved-value' };
const PROPOSAL_CONTENT_DIGEST = createHash('sha256')
  .update(JSON.stringify(PROPOSAL_CONTENT), 'utf8').digest('hex');

class GetCommand {
  constructor(input) { this.name = 'GetCommand'; this.input = input; }
}
class TransactWriteCommand {
  constructor(input) { this.name = 'TransactWriteCommand'; this.input = input; }
}
class QueryCommand {
  constructor(input) { this.name = 'QueryCommand'; this.input = input; }
}
const commands = { GetCommand, TransactWriteCommand, QueryCommand };

function makeRecord() {
  return {
    contract: 'QQQ-EXECUTION-v1',
    executionId: EXECUTION_ID,
    requestDigest: REQUEST_DIGEST,
    proposalDigest: PROPOSAL_DIGEST,
    evidenceManifestDigest: 'd'.repeat(64),
    proposalContentDigest: PROPOSAL_CONTENT_DIGEST,
    proposalContent: PROPOSAL_CONTENT,
    acceptanceIds: ['approval-01', 'approval-02'],
    requesterIssuerId: 'issuer-a',
    requesterSubjectId: 'requester-01',
    tenantId: 'tenant-a',
    action: 'QQQ_CONFIG_UPDATE',
    targetId: 'target-01',
    environment: 'staging',
    repositoryId: 'repo-01',
    sourceCommitSha: 'e'.repeat(40),
    buildArtifactSha256: 'f'.repeat(64),
    configVersion: 'config-v7',
    policyVersion: 'policy-v1',
    audience: 'qqq-staging-api',
    writerEpoch: 7,
    acceptedAt: NOW,
    state: 'ACCEPTED'
  };
}

function adapterWith(send) {
  return createDynamoDbExecutionOutboxAdapter({
    client: { send },
    commands,
    tableName: 'qqq-control',
    writerControlKey: { pk: 'WRITER#GLOBAL', sk: 'CONTROL' }
  });
}

test('uses a strongly consistent read for the authoritative writer epoch', async () => {
  const seen = [];
  const adapter = adapterWith(async command => {
    seen.push(command);
    return { Item: { writerEpoch: 7, state: 'ACTIVE', region: 'us-east-1' } };
  });
  const result = await adapter.getCurrentWriterEpoch();
  assert.deepEqual(result, {
    trusted: true, state: 'ACTIVE', writerEpoch: 7, region: 'us-east-1'
  });
  assert.equal(seen[0].input.ConsistentRead, true);
});

test('atomically writes writer fence, target version check, execution record and outbox', async () => {
  let transaction;
  const adapter = adapterWith(async command => {
    if (command.name === 'TransactWriteCommand') transaction = command.input;
    return {};
  });
  const record = makeRecord();
  const result = await adapter.transactAcceptAndEnqueue(record, {
    atomic: true,
    writerEpoch: 7,
    expectedTarget: {
      targetId: 'target-01', tenantId: 'tenant-a', environment: 'staging',
      repositoryId: 'repo-01', configVersion: 'config-v7'
    }
  });
  assert.equal(result.accepted, true);
  assert.equal(result.atomic, true);
  assert.equal(transaction.TransactItems.length, 4);
  assert.equal('ConditionCheck' in transaction.TransactItems[0], true);
  assert.equal('ConditionCheck' in transaction.TransactItems[1], true);
  assert.equal('Put' in transaction.TransactItems[2], true);
  assert.equal('Put' in transaction.TransactItems[3], true);
  assert.match(transaction.TransactItems[1].ConditionCheck.ConditionExpression, /#configVersion = :configVersion/);
  assert.equal(transaction.TransactItems[2].Put.Item.state, 'ACCEPTED');
  assert.equal(transaction.TransactItems[3].Put.Item.state, 'READY');
});

test('rejects a mismatched writer epoch or target configuration before transaction', async () => {
  let sent = 0;
  const adapter = adapterWith(async () => { sent += 1; return {}; });
  const record = makeRecord();
  const result = await adapter.transactAcceptAndEnqueue(record, {
    atomic: true, writerEpoch: 6,
    expectedTarget: {
      targetId: 'target-01', tenantId: 'tenant-a', environment: 'staging',
      repositoryId: 'repo-01', configVersion: 'config-v6'
    }
  });
  assert.equal(result.accepted, false);
  assert.equal(sent, 0);
});

test('returns idempotent replay only when both durable rows match the original digest', async () => {
  const record = makeRecord();
  let reads = 0;
  const adapter = adapterWith(async command => {
    if (command.name === 'TransactWriteCommand') {
      const error = new Error('idempotent token parameters changed after an uncertain retry');
      error.name = 'IdempotentParameterMismatchException';
      throw error;
    }
    reads += 1;
    return {
      Item: reads === 1
        ? { ...record, pk: 'EXECUTION#' + EXECUTION_ID, sk: 'RECORD',
            entityType: 'QQQ_EXECUTION', writerEpoch: 7, state: 'COMPLETED' }
        : { entityType: 'QQQ_EXECUTION_OUTBOX', executionId: EXECUTION_ID,
            requestDigest: REQUEST_DIGEST, proposalDigest: PROPOSAL_DIGEST,
            writerEpoch: 7, state: 'COMPLETED' }
    };
  });
  const result = await adapter.transactAcceptAndEnqueue(record, {
    atomic: true, writerEpoch: 7,
    expectedTarget: {
      targetId: 'target-01', tenantId: 'tenant-a', environment: 'staging',
      repositoryId: 'repo-01', configVersion: 'config-v7'
    }
  });
  assert.equal(result.accepted, true);
  assert.equal(result.replay, true);
  assert.equal(result.state, 'COMPLETED');
});

test('claims execution using the current writer epoch and an incrementing fencing token', async () => {
  let transaction;
  let reads = 0;
  const adapter = adapterWith(async command => {
    if (command.name === 'TransactWriteCommand') {
      transaction = command.input;
      return {};
    }
    reads += 1;
    return {
      Item: {
        ...makeRecord(),
        entityType: 'QQQ_EXECUTION',
        state: reads === 1 ? 'ACCEPTED' : 'INVOCATION_PENDING',
        leaseOwner: 'worker-01',
        leaseUntil: '2026-11-07T11:00:30.000Z',
        fencingToken: reads === 1 ? 8 : 9
      }
    };
  });
  const result = await adapter.claimExecution({
    executionId: EXECUTION_ID, workerId: 'worker-01', now: NOW,
    leaseUntil: '2026-11-07T11:00:30.000Z', expectedWriterEpoch: 7
  });
  assert.equal(result.claimed, true);
  assert.equal(result.fencingToken, 9);
  assert.equal(transaction.TransactItems.length, 4);
  assert.match(transaction.TransactItems[1].Update.ConditionExpression, /#leaseUntil <= :now/);
  assert.match(transaction.TransactItems[1].Update.ConditionExpression, /#fence = :priorFence/);
  assert.equal(transaction.TransactItems[3].Put.Item.eventType, 'WORKER_CLAIMED');
  assert.equal(transaction.TransactItems[3].Put.Item.eventSequence, 25);
  assert.equal(transaction.TransactItems[3].Put.Item.state, 'READY');
  assert.match(transaction.TransactItems[1].Update.ConditionExpression, /#recordEpoch = :epoch/);
  assert.equal(transaction.TransactItems[1].Update.ExpressionAttributeValues[':epoch'], 7);
  assert.match(transaction.TransactItems[2].Update.ConditionExpression, /#writerEpoch = :epoch/);
  assert.equal(transaction.TransactItems[2].Update.ExpressionAttributeValues[':epoch'], 7);
  assert.equal(transaction.TransactItems[0].ConditionCheck.ExpressionAttributeValues[':epoch'], 7);
});

test('completes only through a writer-conditioned and lease/fence-conditioned transaction', async () => {
  let transaction;
  const resultValue = { resultId: 'target-result-01' };
  const resultDigest = createHash('sha256').update(JSON.stringify(resultValue), 'utf8').digest('hex');
  const adapter = adapterWith(async command => {
    if (command.name === 'TransactWriteCommand') {
      transaction = command.input;
      return {};
    }
    return {
      Item: {
        ...makeRecord(),
        entityType: 'QQQ_EXECUTION',
        state: transaction ? 'COMPLETED' : 'INVOCATION_PENDING',
        targetResultDigest: resultDigest,
        leaseOwner: 'worker-01',
        leaseUntil: '2026-11-07T11:01:00.000Z',
        fencingToken: 9
      }
    };
  });
  const result = await adapter.completeExecution({
    executionId: EXECUTION_ID, workerId: 'worker-01', writerEpoch: 7,
    fencingToken: 9, result: resultValue,
    completedAt: '2026-11-07T11:00:10.000Z'
  });
  assert.equal(result.completed, true);
  assert.equal(result.auditEventSequence, 27);
  assert.equal(transaction.TransactItems.length, 5);
  assert.equal('ConditionCheck' in transaction.TransactItems[0], true);
  assert.equal('ConditionCheck' in transaction.TransactItems[1], true);
  assert.match(transaction.TransactItems[1].ConditionCheck.ConditionExpression, /#state = :published/);
  assert.match(transaction.TransactItems[2].Update.ConditionExpression, /#fence = :fence/);
  assert.match(transaction.TransactItems[2].Update.ConditionExpression, /#targetResultDigest = :targetResultDigest/);
  assert.equal(transaction.TransactItems[3].Update.ConditionExpression, '#state = :targetApplied AND #writerEpoch = :epoch');
  assert.equal(transaction.TransactItems[4].Put.Item.eventType, 'COMPLETED');
  assert.equal(transaction.TransactItems[4].Put.Item.state, 'READY');
});

test('rejects a stale worker fence without changing the execution record', async () => {
  const resultValue = {};
  const resultDigest = createHash('sha256').update(JSON.stringify(resultValue), 'utf8').digest('hex');
  const adapter = adapterWith(async command => {
    if (command.name === 'TransactWriteCommand') {
      const error = new Error('condition failed');
      error.name = 'TransactionCanceledException';
      error.CancellationReasons = [
        { Code: 'None' }, { Code: 'ConditionalCheckFailed' }, { Code: 'None' },
        { Code: 'None' }, { Code: 'None' }
      ];
      throw error;
    }
    return { Item: {
      ...makeRecord(), entityType: 'QQQ_EXECUTION',
      state: 'INVOCATION_PENDING', targetResultDigest: resultDigest,
      leaseOwner: 'old-worker', leaseUntil: '2026-11-07T11:01:00.000Z',
      fencingToken: 3
    } };
  });
  const result = await adapter.completeExecution({
    executionId: EXECUTION_ID, workerId: 'old-worker', writerEpoch: 7,
    fencingToken: 3, result: resultValue, completedAt: '2026-11-07T11:00:10.000Z'
  });
  assert.equal(result.completed, false);
});

test('marks uncertain outcomes as reconciliation-required under the current fence', async () => {
  let transaction;
  const adapter = adapterWith(async command => {
    if (command.name === 'TransactWriteCommand') {
      transaction = command.input;
      return {};
    }
    return { Item: null };
  });
  const result = await adapter.markReconciliationRequired({
    executionId: EXECUTION_ID, workerId: 'worker-01', writerEpoch: 7,
    fencingToken: 9, reason: 'TARGET_OUTCOME_UNKNOWN', at: NOW
  });
  assert.equal(result.marked, true);
  assert.equal(result.auditEventSequence, 27);
  assert.equal(transaction.TransactItems.length, 4);
  assert.equal(transaction.TransactItems[1].Update.ExpressionAttributeValues[':reconcile'], 'RECONCILIATION_REQUIRED');
  assert.equal(transaction.TransactItems[1].Update.ConditionExpression,
    '#state = :pending AND #worker = :worker AND #fence = :fence AND #epoch = :epoch');
  assert.equal(transaction.TransactItems[1].Update.ConditionExpression.includes('#leaseUntil'), false);
  assert.match(transaction.TransactItems[2].Update.ConditionExpression,
    /#state = :inProgress OR #state = :targetApplied/);
  assert.equal(transaction.TransactItems[3].Put.Item.eventType, 'RECONCILIATION_REQUIRED');
});

test('requires an exact WORM acceptance event before the action outbox becomes claimable', async () => {
  let transaction;
  let row = {
    entityType: 'QQQ_EXECUTION_OUTBOX',
    executionId: EXECUTION_ID,
    writerEpoch: 7,
    state: 'READY'
  };
  const adapter = adapterWith(async command => {
    if (command.name === 'TransactWriteCommand') {
      transaction = command.input;
      row = {
        ...row,
        state: 'AUDIT_COMMITTED',
        acceptanceAuditEventId: 'event-accepted-001',
        acceptanceAuditEventDigest: '9'.repeat(64),
        acceptanceAuditObjectVersionId: 'worm-version-001'
      };
      return {};
    }
    return { Item: row };
  });
  const result = await adapter.markAcceptanceAuditPublished({
    executionId: EXECUTION_ID,
    eventId: 'event-accepted-001',
    eventDigest: '9'.repeat(64),
    objectVersionId: 'worm-version-001',
    writerEpoch: 7
  });
  assert.equal(result.committed, true);
  assert.equal(transaction.TransactItems.length, 2);
  assert.equal(transaction.TransactItems[0].ConditionCheck.ExpressionAttributeValues[':epoch'], 7);
  assert.match(transaction.TransactItems[1].Update.ConditionExpression, /#state = :ready/);
  assert.equal(transaction.TransactItems[1].Update.ExpressionAttributeValues[':auditCommitted'], 'AUDIT_COMMITTED');
  assert.equal(row.state, 'AUDIT_COMMITTED');
});

test('does not treat a different WORM version or digest as an idempotent audit marker', async () => {
  const row = {
    entityType: 'QQQ_EXECUTION_OUTBOX',
    executionId: EXECUTION_ID,
    writerEpoch: 7,
    state: 'AUDIT_COMMITTED',
    acceptanceAuditEventId: 'event-accepted-001',
    acceptanceAuditEventDigest: '9'.repeat(64),
    acceptanceAuditObjectVersionId: 'worm-version-001'
  };
  const adapter = adapterWith(async () => ({ Item: row }));
  const result = await adapter.markAcceptanceAuditPublished({
    executionId: EXECUTION_ID,
    eventId: 'event-accepted-001',
    eventDigest: '8'.repeat(64),
    objectVersionId: 'worm-version-002',
    writerEpoch: 7
  });
  assert.equal(result.committed, false);
});

test('rejects unapproved record fields and malformed proposal content before writing', async () => {
  let sends = 0;
  const adapter = adapterWith(async () => { sends += 1; return {}; });
  const record = makeRecord();
  const injectedKey = await adapter.transactAcceptAndEnqueue({
    ...record, pk: 'ATTACKER#other'
  }, {
    atomic: true, writerEpoch: 7,
    expectedTarget: {
      targetId: 'target-01', tenantId: 'tenant-a', environment: 'staging',
      repositoryId: 'repo-01', configVersion: 'config-v7'
    }
  });
  const changedContent = await adapter.transactAcceptAndEnqueue({
    ...record, proposalContent: { setting: 'changed' }
  }, {
    atomic: true, writerEpoch: 7,
    expectedTarget: {
      targetId: 'target-01', tenantId: 'tenant-a', environment: 'staging',
      repositoryId: 'repo-01', configVersion: 'config-v7'
    }
  });
  assert.equal(injectedKey.accepted, false);
  assert.equal(changedContent.accepted, false);
  assert.equal(sends, 0);
});

test('rethrows transaction conflicts rather than presenting them as condition failures', async () => {
  const resultValue = {};
  const resultDigest = createHash('sha256').update(JSON.stringify(resultValue), 'utf8').digest('hex');
  const adapter = adapterWith(async command => {
    if (command.name === 'TransactWriteCommand') {
      const error = new Error('transaction conflict');
      error.name = 'TransactionCanceledException';
      error.CancellationReasons = [
        { Code: 'None' }, { Code: 'TransactionConflict' }, { Code: 'None' },
        { Code: 'None' }, { Code: 'None' }
      ];
      throw error;
    }
    return { Item: {
      ...makeRecord(), entityType: 'QQQ_EXECUTION',
      state: 'INVOCATION_PENDING', targetResultDigest: resultDigest,
      leaseOwner: 'worker-01', leaseUntil: '2026-11-07T11:01:00.000Z',
      fencingToken: 9
    } };
  });
  await assert.rejects(() => adapter.completeExecution({
    executionId: EXECUTION_ID, workerId: 'worker-01', writerEpoch: 7,
    fencingToken: 9, result: resultValue, completedAt: '2026-11-07T11:00:10.000Z'
  }), /transaction conflict/);
});

test('records TARGET_APPLIED state and immutable audit intent in one transaction', async () => {
  let transaction;
  let auditReads = 0;
  const resultValue = { version: 'config-v8' };
  const digest = createHash('sha256').update(JSON.stringify(resultValue), 'utf8').digest('hex');
  const adapter = adapterWith(async command => {
    if (command.name === 'TransactWriteCommand') {
      transaction = command.input;
      return {};
    }
    if (command.name === 'GetCommand' && command.input.Key.sk.startsWith('AUDIT#')) {
      auditReads += 1;
      if (auditReads === 1) return { Item: null };
      return { Item: {
        entityType: 'QQQ_EXECUTION_AUDIT_OUTBOX',
        executionId: EXECUTION_ID, eventSequence: 26,
        eventType: 'TARGET_APPLIED', writerEpoch: 7, fencingToken: 9,
        workerId: 'worker-01', outcomeDigest: digest, state: 'READY'
      } };
    }
    return { Item: {
      ...makeRecord(), entityType: 'QQQ_EXECUTION',
      state: 'INVOCATION_PENDING', leaseOwner: 'worker-01',
      leaseUntil: '2026-11-07T11:01:00.000Z',
      fencingToken: 9, targetResultDigest: digest
    } };
  });
  const recorded = await adapter.recordTargetApplied({
    executionId: EXECUTION_ID, workerId: 'worker-01', writerEpoch: 7,
    fencingToken: 9, result: resultValue, occurredAt: '2026-11-07T11:00:10.000Z'
  });
  assert.equal(recorded.recorded, true);
  assert.equal(recorded.auditEventSequence, 26);
  assert.equal(transaction.TransactItems.length, 4);
  assert.equal(transaction.TransactItems[1].Update.ExpressionAttributeValues[':digest'], digest);
  assert.equal(transaction.TransactItems[2].Update.ExpressionAttributeValues[':targetApplied'], 'TARGET_APPLIED');
  assert.equal(transaction.TransactItems[3].Put.Item.eventType, 'TARGET_APPLIED');
  assert.equal(transaction.TransactItems[3].Put.Item.outcomeDigest, digest);
});

test('commits an immutable lifecycle WORM receipt only for the exact audit event', async () => {
  let row = {
    entityType: 'QQQ_EXECUTION_AUDIT_OUTBOX', executionId: EXECUTION_ID,
    eventSequence: 25, eventType: 'WORKER_CLAIMED', writerEpoch: 7,
    state: 'READY', occurredAt: '2026-11-07T11:00:00.000Z'
  };
  let transaction;
  const adapter = adapterWith(async command => {
    if (command.name === 'TransactWriteCommand') {
      transaction = command.input;
      row = { ...row, state: 'PUBLISHED', eventId: 'event-25',
        eventDigest: '9'.repeat(64), objectVersionId: 'worm-version-25' };
      return {};
    }
    return { Item: row };
  });
  const published = await adapter.markAuditEventPublished({
    executionId: EXECUTION_ID, eventSequence: 25, eventId: 'event-25',
    eventDigest: '9'.repeat(64), objectVersionId: 'worm-version-25', writerEpoch: 8
  });
  assert.equal(published.published, true);
  assert.equal(transaction.TransactItems.length, 2);
  assert.equal(transaction.TransactItems[0].ConditionCheck.ExpressionAttributeValues[':epoch'], 8);
  assert.match(transaction.TransactItems[1].Update.ConditionExpression, /#eventWriterEpoch = :eventEpoch/);
  assert.equal(row.writerEpoch, 7);
  assert.equal(row.objectVersionId, 'worm-version-25');
});

test('lists uncommitted lifecycle audit intents in ascending event sequence', async () => {
  let query;
  const adapter = adapterWith(async command => {
    if (command.name === 'QueryCommand') {
      query = command.input;
      return { Items: [
        { entityType: 'QQQ_EXECUTION_AUDIT_OUTBOX', eventSequence: 27, state: 'READY' },
        { entityType: 'QQQ_EXECUTION_AUDIT_OUTBOX', eventSequence: 25, state: 'PUBLISHED' },
        { entityType: 'QQQ_EXECUTION_AUDIT_OUTBOX', eventSequence: 26, state: 'READY' }
      ] };
    }
    return { Item: null };
  });
  const result = await adapter.listPendingAuditEvents({ executionId: EXECUTION_ID });
  assert.deepEqual(result.events.map(item => item.eventSequence), [26, 27]);
  assert.equal(query.ScanIndexForward, true);
  assert.match(query.KeyConditionExpression, /begins_with\(#sk, :prefix\)/);
});
