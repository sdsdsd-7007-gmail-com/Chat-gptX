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
const commands = { GetCommand, TransactWriteCommand };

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
  const adapter = adapterWith(async command => {
    if (command.name === 'TransactWriteCommand') {
      transaction = command.input;
      return {};
    }
    return {
      Item: {
        ...makeRecord(),
        entityType: 'QQQ_EXECUTION',
        state: 'INVOCATION_PENDING',
        leaseOwner: 'worker-01',
        leaseUntil: '2026-11-07T11:00:30.000Z',
        fencingToken: 9
      }
    };
  });
  const result = await adapter.claimExecution({
    executionId: EXECUTION_ID, workerId: 'worker-01', now: NOW,
    leaseUntil: '2026-11-07T11:00:30.000Z', expectedWriterEpoch: 7
  });
  assert.equal(result.claimed, true);
  assert.equal(result.fencingToken, 9);
  assert.equal(transaction.TransactItems.length, 3);
  assert.match(transaction.TransactItems[1].Update.ConditionExpression, /#leaseUntil <= :now/);
  assert.match(transaction.TransactItems[1].Update.ConditionExpression, /#recordEpoch = :epoch/);
  assert.equal(transaction.TransactItems[1].Update.ExpressionAttributeValues[':epoch'], 7);
  assert.match(transaction.TransactItems[2].Update.ConditionExpression, /#writerEpoch = :epoch/);
  assert.equal(transaction.TransactItems[2].Update.ExpressionAttributeValues[':epoch'], 7);
  assert.equal(transaction.TransactItems[0].ConditionCheck.ExpressionAttributeValues[':epoch'], 7);
});

test('completes only through a writer-conditioned and lease/fence-conditioned transaction', async () => {
  let transaction;
  const adapter = adapterWith(async command => {
    if (command.name === 'TransactWriteCommand') {
      transaction = command.input;
      return {};
    }
    return {
      Item: {
        ...makeRecord(),
        entityType: 'QQQ_EXECUTION',
        state: 'COMPLETED',
        leaseOwner: 'worker-01',
        fencingToken: 9
      }
    };
  });
  const result = await adapter.completeExecution({
    executionId: EXECUTION_ID, workerId: 'worker-01', writerEpoch: 7,
    fencingToken: 9, result: { resultId: 'target-result-01' },
    completedAt: '2026-11-07T11:00:10.000Z'
  });
  assert.equal(result.completed, true);
  assert.equal(transaction.TransactItems.length, 3);
  assert.equal('ConditionCheck' in transaction.TransactItems[0], true);
  assert.match(transaction.TransactItems[1].Update.ConditionExpression, /#fence = :fence/);
  assert.equal(transaction.TransactItems[2].Update.ConditionExpression, '#state = :inProgress AND #writerEpoch = :epoch');
});

test('rejects a stale worker fence without changing the execution record', async () => {
  const adapter = adapterWith(async command => {
    if (command.name === 'TransactWriteCommand') {
      const error = new Error('condition failed');
      error.name = 'TransactionCanceledException';
      error.CancellationReasons = [
        { Code: 'None' }, { Code: 'ConditionalCheckFailed' }, { Code: 'None' }
      ];
      throw error;
    }
    return { Item: null };
  });
  const result = await adapter.completeExecution({
    executionId: EXECUTION_ID, workerId: 'old-worker', writerEpoch: 7,
    fencingToken: 3, result: {}, completedAt: '2026-11-07T11:00:10.000Z'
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
  assert.equal(transaction.TransactItems.length, 3);
  assert.equal(transaction.TransactItems[1].Update.ExpressionAttributeValues[':reconcile'], 'RECONCILIATION_REQUIRED');
  assert.equal(transaction.TransactItems[1].Update.ConditionExpression,
    '#state = :pending AND #worker = :worker AND #fence = :fence AND #epoch = :epoch');
  assert.equal(transaction.TransactItems[1].Update.ConditionExpression.includes('#leaseUntil'), false);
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
  const adapter = adapterWith(async command => {
    if (command.name === 'TransactWriteCommand') {
      const error = new Error('transaction conflict');
      error.name = 'TransactionCanceledException';
      error.CancellationReasons = [
        { Code: 'None' }, { Code: 'TransactionConflict' }, { Code: 'None' }
      ];
      throw error;
    }
    return { Item: null };
  });
  await assert.rejects(() => adapter.completeExecution({
    executionId: EXECUTION_ID, workerId: 'worker-01', writerEpoch: 7,
    fencingToken: 9, result: {}, completedAt: '2026-11-07T11:00:10.000Z'
  }), /transaction conflict/);
});
