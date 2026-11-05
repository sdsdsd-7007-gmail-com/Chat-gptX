import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createDynamoDbNonceOutboxAdapter,
  createS3ObjectLockWormAdapter,
  createCloudTrailOrganizationCoverageAdapter
} from '../src/sin/aws-v1.8-adapters.mjs';
import { createAcceptanceRecord } from '../src/sin/approval-acceptance-ledger.mjs';

function commandSet(names) {
  return Object.fromEntries(names.map(name => [name, class {
    constructor(input) { this.name = name; this.input = input; }
  }]));
}

const ddbCommands = commandSet(['GetCommand', 'TransactWriteCommand', 'ScanCommand', 'UpdateCommand', 'DescribeTimeToLiveCommand']);
const s3Commands = commandSet([
  'GetBucketVersioningCommand', 'GetObjectLockConfigurationCommand',
  'PutObjectCommand', 'HeadObjectCommand', 'GetObjectCommand',
  'GetObjectRetentionCommand', 'ListObjectVersionsCommand'
]);
const cloudTrailCommands = commandSet([
  'DescribeTrailsCommand', 'GetTrailStatusCommand', 'GetEventSelectorsCommand'
]);

const retentionPolicy = Object.freeze({
  approved: true,
  policyId: 'SIN-STAGING-RETENTION-2026-01',
  nonceRetentionMs: 365 * 24 * 60 * 60 * 1000,
  maxOutboxLifetimeMs: 30 * 24 * 60 * 60 * 1000,
  maxClockSkewMs: 5 * 60 * 1000,
  maxFailoverUncertaintyMs: 2 * 24 * 60 * 60 * 1000,
  safetyMarginMs: 24 * 60 * 60 * 1000
});

function record(overrides = {}) {
  const result = createAcceptanceRecord({
    authenticatedIssuerId: 'approver-7',
    tenantId: 'tenant-1',
    subjectId: 'subject-9',
    action: 'RECOVER_KEY',
    resourceId: 'key-42',
    audience: 'sin-recovery',
    nonce: 'nonce-unique-001',
    issuedAt: '2026-11-04T10:00:00.000Z',
    expiresAt: '2026-11-04T10:05:00.000Z',
    writerEpoch: 4,
    attestationDigest: 'a'.repeat(64),
    ...overrides
  });
  assert.equal(result.valid, true);
  return result.record;
}

class FakeDynamoDocumentClient {
  constructor() {
    this.control = { pk: 'WRITER#GLOBAL', sk: 'CONTROL', writerEpoch: 4, state: 'ACTIVE', region: 'ap-south-1' };
    this.items = new Map();
    this.commandsSeen = [];
  }

  async send(command) {
    this.commandsSeen.push(command);
    const input = command.input;
    if (command.name === 'DescribeTimeToLiveCommand') return { TimeToLiveDescription: { TimeToLiveStatus: 'DISABLED' } };
    if (command.name === 'GetCommand') {
      if (input.Key.pk === this.control.pk) return { Item: { ...this.control } };
      return { Item: this.items.get(input.Key.pk) ? { ...this.items.get(input.Key.pk) } : undefined };
    }
    if (command.name === 'TransactWriteCommand') {
      const items = input.TransactItems;
      const check = items.find(item => item.ConditionCheck)?.ConditionCheck;
      if (check) {
        const expected = check.ExpressionAttributeValues[':epoch'];
        if (this.control.state !== 'ACTIVE' || this.control.writerEpoch !== expected) {
          const error = new Error('conditional transaction failed');
          error.name = 'TransactionCanceledException';
          throw error;
        }
      }
      const putActions = items.filter(item => item.Put).map(item => item.Put);
      if (putActions.length === 2) {
        for (const put of putActions) {
          if (this.items.has(put.Item.pk)) {
            const error = new Error('duplicate item');
            error.name = 'TransactionCanceledException';
            throw error;
          }
        }
        for (const put of putActions) this.items.set(put.Item.pk, { ...put.Item });
        return {};
      }
      const update = items.find(item => item.Update)?.Update;
      if (!update) throw new Error('unexpected transaction shape');
      const row = this.items.get(update.Key.pk);
      const vals = update.ExpressionAttributeValues;
      if (!row || row.status !== 'PENDING' || row.writerEpoch !== vals[':epoch'] ||
          row.retentionPolicyId !== vals[':policy'] ||
          row.requiredRetainUntil !== vals[':requiredUntil'] ||
          this.control.writerEpoch !== vals[':epoch'] || this.control.state !== 'ACTIVE') {
        const error = new Error('conditional update failed');
        error.name = 'TransactionCanceledException';
        throw error;
      }
      row.status = vals[':committed'];
      row.eventDigest = vals[':eventDigest'];
      row.objectVersionId = vals[':version'];
      row.committedAt = vals[':committedAt'];
      return {};
    }
    if (command.name === 'ScanCommand') {
      const items = [...this.items.values()].filter(item => item.entityType === 'ACCEPTANCE_OUTBOX');
      return { Items: items.map(item => ({ ...item })) };
    }
    if (command.name === 'UpdateCommand') {
      const vals = input.ExpressionAttributeValues;
      if (this.control.writerEpoch !== vals[':expectedEpoch'] || this.control.state !== 'ACTIVE') {
        const error = new Error('fence compare failed');
        error.name = 'ConditionalCheckFailedException';
        throw error;
      }
      this.control.writerEpoch = vals[':nextEpoch'];
      this.control.state = vals[':fenced'];
      this.control.fenceBarrierId = vals[':barrierId'];
      return {};
    }
    throw new Error('unsupported command ' + command.name);
  }
}

test('DynamoDB transaction atomically writes issuer nonce plus outbox with current writer epoch', async () => {
  const client = new FakeDynamoDocumentClient();
  const adapter = createDynamoDbNonceOutboxAdapter({
    client,
    commands: ddbCommands,
    tableName: 'sin-staging',
    retentionPolicy,
    ttlController: {
      verifyRetentionPolicy: async () => ({
        valid: true, policyId: retentionPolicy.policyId, ttlDeletionDisabled: true
      }),
      suspend: async () => ({ suspended: true, evidence: {
        barrierId: 'ttl-barrier-1', actorId: 'operator-1', recordedAt: '2026-11-04T10:00:00.000Z'
      } })
    },
    publisherBarrier: {
      fenceAndDrainWriter: async () => ({
        publishersDrained: true, retryWorkersDrained: true, commitTransitionsBlocked: true,
        pendingOutboxCount: 0,
        barrierEvidence: {
          barrierId: 'barrier-4', writerEpoch: 4, actorId: 'operator-1',
          recordedAt: '2026-11-04T10:00:00.000Z'
        }
      })
    }
  });
  const a = record();
  const requiredRetainUntil = '2027-11-05T00:00:00.000Z';
  const first = await adapter.transactAcceptance(a, {
    atomic: true, writerEpoch: 4, retentionPolicyId: retentionPolicy.policyId,
    requiredRetainUntil
  });
  assert.equal(first.accepted, true);
  assert.equal(first.retentionPolicyId, retentionPolicy.policyId);
  const tx = client.commandsSeen.find(item => item.name === 'TransactWriteCommand');
  assert.equal(tx.input.TransactItems.length, 3);
  assert.equal(tx.input.TransactItems[0].ConditionCheck.ConditionExpression.includes('#epoch = :epoch'), true);
  assert.equal(client.items.size, 2);

  const replayWithDifferentContext = record({ action: 'ROTATE_KEY', resourceId: 'key-43' });
  const duplicate = await adapter.transactAcceptance(replayWithDifferentContext, {
    atomic: true, writerEpoch: 4, retentionPolicyId: retentionPolicy.policyId,
    requiredRetainUntil
  });
  assert.equal(duplicate.accepted, false);

  const row = await adapter.getAcceptanceOutbox({ acceptanceId: a.acceptanceId, consistent: true });
  assert.equal(row.status, 'PENDING');
  assert.equal(row.requiredRetainUntil, requiredRetainUntil);

  const committed = await adapter.markLedgerCommitted({
    acceptanceId: a.acceptanceId, eventDigest: 'b'.repeat(64),
    objectVersionId: a.acceptanceId + ':dm9sLTE', writerEpoch: 4,
    retentionPolicyId: retentionPolicy.policyId, requiredRetainUntil
  });
  assert.equal(committed.committed, true);
  const listed = await adapter.listAcceptanceRecords({ consistent: true });
  assert.equal(listed.length, 1);
  assert.equal(listed[0].status, 'LEDGER_COMMITTED');

  const fenced = await adapter.fenceAndDrainWriter({ expectedWriterEpoch: 4 });
  assert.equal(fenced.fenced, true);
  assert.equal(fenced.writerEpoch, 4);
  assert.equal(fenced.fencingEpoch, 5);
  const repeatedFence = await adapter.fenceAndDrainWriter({ expectedWriterEpoch: 4 });
  assert.equal(repeatedFence.fenced, true);
  assert.equal(repeatedFence.alreadyFenced, true);
  assert.equal(repeatedFence.fencingEpoch, 5);
  assert.equal((await adapter.getCurrentWriterEpoch()).trusted, false);
  assert.equal((await adapter.markLedgerCommitted({
    acceptanceId: a.acceptanceId, eventDigest: 'c'.repeat(64),
    objectVersionId: a.acceptanceId + ':dm9sLTE=', writerEpoch: 4,
    retentionPolicyId: retentionPolicy.policyId, requiredRetainUntil
  })).committed, false);

  assert.equal((await adapter.verifyRetentionConfiguration()).valid, true);
  assert.equal((await adapter.suspendTtlCleanup()).suspended, true);
});

test('DynamoDB refuses stale writer transactions and incomplete fencing barriers', async () => {
  const client = new FakeDynamoDocumentClient();
  const adapter = createDynamoDbNonceOutboxAdapter({
    client,
    commands: ddbCommands,
    tableName: 'sin-staging',
    retentionPolicy,
    ttlController: {
      verifyRetentionPolicy: async () => ({ valid: true, policyId: retentionPolicy.policyId, ttlDeletionDisabled: true }),
      suspend: async () => ({ suspended: true, evidence: {
        barrierId: 'ttl-barrier-2', actorId: 'operator-1', recordedAt: '2026-11-04T10:00:00.000Z'
      } })
    },
    publisherBarrier: {
      fenceAndDrainWriter: async () => ({
        publishersDrained: true, retryWorkersDrained: false, commitTransitionsBlocked: false,
        barrierEvidence: { barrierId: 'bad-barrier', writerEpoch: 4, actorId: 'operator-1', recordedAt: '2026-11-04T10:00:00.000Z' }
      })
    }
  });
  client.control.writerEpoch = 3;
  const stale = await adapter.transactAcceptance(record(), {
    atomic: true, writerEpoch: 4, retentionPolicyId: retentionPolicy.policyId,
    requiredRetainUntil: '2027-11-05T00:00:00.000Z'
  });
  assert.equal(stale.accepted, false);
  assert.equal(client.items.size, 0);
  const fenced = await adapter.fenceAndDrainWriter({ expectedWriterEpoch: 3 });
  assert.equal(fenced.fenced, false);
});

class FakeS3Client {
  constructor() {
    this.objects = new Map();
    this.counter = 0;
    this.commandsSeen = [];
  }
  async send(command) {
    this.commandsSeen.push(command);
    const input = command.input;
    const item = this.objects.get(input.Key);
    if (command.name === 'GetBucketVersioningCommand') return { Status: 'Enabled' };
    if (command.name === 'GetObjectLockConfigurationCommand') return { ObjectLockConfiguration: { ObjectLockEnabled: 'Enabled' } };
    if (command.name === 'PutObjectCommand') {
      if (item) {
        const error = new Error('already exists');
        error.name = 'PreconditionFailed';
        error.$metadata = { httpStatusCode: 412 };
        throw error;
      }
      const versionId = 'version-' + (++this.counter);
      const bytes = Buffer.from(input.Body);
      this.objects.set(input.Key, {
        versionId, bytes, mode: input.ObjectLockMode,
        retainUntil: input.ObjectLockRetainUntilDate
      });
      return { VersionId: versionId };
    }
    if (command.name === 'HeadObjectCommand') return { VersionId: item?.versionId };
    if (command.name === 'GetObjectCommand') {
      const found = item;
      if (!found || found.versionId !== input.VersionId) throw new Error('object version missing');
      return { Body: found.bytes };
    }
    if (command.name === 'GetObjectRetentionCommand') {
      const found = item;
      if (!found || found.versionId !== input.VersionId) throw new Error('object version missing');
      return { Retention: { Mode: found.mode, RetainUntilDate: found.retainUntil } };
    }
    if (command.name === 'ListObjectVersionsCommand') {
      const versions = [...this.objects.entries()]
        .filter(([key]) => key.startsWith(input.Prefix))
        .map(([Key, value]) => ({ Key, VersionId: value.versionId }));
      return { Versions: versions, IsTruncated: false };
    }
    throw new Error('unsupported command ' + command.name);
  }
}

test('S3 adapter writes immutable event, checks exact version retention and enumerates stored payload', async () => {
  const client = new FakeS3Client();
  const adapter = createS3ObjectLockWormAdapter({
    client, commands: s3Commands, bucketName: 'sin-audit-staging'
  });
  const ev = {
    acceptanceId: 'a'.repeat(64),
    requestDigest: 'b'.repeat(64),
    retentionPolicyId: retentionPolicy.policyId,
    requiredRetainUntil: '2027-11-05T00:00:00.000Z',
    record: { acceptanceId: 'a'.repeat(64), requestDigest: 'b'.repeat(64) }
  };
  const eventDigest = (await import('node:crypto')).createHash('sha256')
    .update((await import('../src/sin/evidence-integrity.mjs')).canonicalize(ev)).digest('hex');
  const first = await adapter.appendOrGet({ acceptanceId: ev.acceptanceId, eventDigest, event: ev });
  assert.equal(first.accepted, true);
  assert.equal(first.idempotent, false);
  const retention = await adapter.verifyRetention({ objectVersionId: first.objectVersionId });
  assert.equal(retention.valid, true);
  assert.equal(retention.mode, 'COMPLIANCE');
  assert.equal(retention.retainUntil, '2027-11-05T00:00:00.000Z');
  const again = await adapter.appendOrGet({ acceptanceId: ev.acceptanceId, eventDigest, event: ev });
  assert.equal(again.idempotent, true);
  assert.equal(again.objectVersionId, first.objectVersionId);
  const events = await adapter.listAcceptanceEvents({ independentlyEnumerated: true });
  assert.equal(events.length, 1);
  assert.equal(events[0].eventDigest, eventDigest);
  assert.equal(events[0].objectVersionId, first.objectVersionId);
  assert.equal((await adapter.verifyBucketConfiguration()).valid, true);
});

test('S3 adapter rejects idempotency collisions with different event bodies', async () => {
  const client = new FakeS3Client();
  const adapter = createS3ObjectLockWormAdapter({ client, commands: s3Commands, bucketName: 'sin-audit-staging' });
  const event = {
    acceptanceId: 'c'.repeat(64), requestDigest: 'd'.repeat(64),
    retentionPolicyId: retentionPolicy.policyId, requiredRetainUntil: '2027-11-05T00:00:00.000Z',
    record: { requestDigest: 'd'.repeat(64) }
  };
  const crypto = await import('node:crypto');
  const canonicalize = (await import('../src/sin/evidence-integrity.mjs')).canonicalize;
  const eventDigest = crypto.createHash('sha256').update(canonicalize(event)).digest('hex');
  await adapter.appendOrGet({ acceptanceId: event.acceptanceId, eventDigest, event });
  const changed = { ...event, record: { requestDigest: 'e'.repeat(64) } };
  const changedDigest = crypto.createHash('sha256').update(canonicalize(changed)).digest('hex');
  await assert.rejects(
    adapter.appendOrGet({ acceptanceId: event.acceptanceId, eventDigest: changedDigest, event: changed }),
    /WORM_IDEMPOTENCY_CONTENT_CONFLICT/
  );
});

function trailFixture() {
  const selectors = [
    { Name: 'audit objects', FieldSelectors: [
      { Field: 'eventCategory', Equals: ['Data'] },
      { Field: 'resources.type', Equals: ['AWS::S3::Object'] },
      { Field: 'resources.ARN', StartsWith: ['arn:aws:s3:::sin-audit-staging/'] },
      { Field: 'eventName', Equals: ['PutObject', 'DeleteObject', 'PutObjectLockRetention'] },
      { Field: 'readOnly', Equals: ['false'] }
    ]},
    { Name: 'management writes', FieldSelectors: [
      { Field: 'eventCategory', Equals: ['Management'] },
      { Field: 'eventName', Equals: [
        'PutBucketObjectLockConfiguration', 'PutBucketVersioning',
        'StopLogging', 'DeleteTrail', 'UpdateTrail', 'PutEventSelectors'
      ]},
      { Field: 'readOnly', Equals: ['false'] }
    ]}
  ];
  return {
    async send(command) {
      if (command.name === 'DescribeTrailsCommand') return {
        trailList: [{
          TrailARN: 'arn:aws:cloudtrail:ap-south-1:111122223333:trail/SIN-ORG-STAGING',
          IsOrganizationTrail: true, IsMultiRegionTrail: true, HomeRegion: 'ap-south-1',
          LogFileValidationEnabled: true
        }]
      };
      if (command.name === 'GetTrailStatusCommand') return { IsLogging: true };
      if (command.name === 'GetEventSelectorsCommand') return { AdvancedEventSelectors: selectors };
      throw new Error('unexpected command');
    }
  };
}

test('CloudTrail verifier requires a logging organization trail with audit-bucket S3 data and management coverage', async () => {
  const adapter = createCloudTrailOrganizationCoverageAdapter({
    client: trailFixture(),
    commands: cloudTrailCommands,
    trailArn: 'arn:aws:cloudtrail:ap-south-1:111122223333:trail/SIN-ORG-STAGING',
    auditBucketName: 'sin-audit-staging',
    homeRegion: 'ap-south-1'
  });
  const result = await adapter.verifyOrganizationCoverage();
  assert.equal(result.valid, true);
  assert.equal(result.organizationTrail, true);
  assert.equal(result.multiRegion, true);
  assert.equal(result.logging, true);
  assert.match(result.coverageDigest, /^[a-f0-9]{64}$/);
});

test('CloudTrail verifier rejects selectors that omit Object Lock retention-change events', async () => {
  const client = trailFixture();
  const originalSend = client.send.bind(client);
  client.send = async command => {
    if (command.name === 'GetEventSelectorsCommand') {
      const selectors = await originalSend(command);
      selectors.AdvancedEventSelectors[0].FieldSelectors[3].Equals = ['PutObject', 'DeleteObject'];
      return selectors;
    }
    return originalSend(command);
  };
  const adapter = createCloudTrailOrganizationCoverageAdapter({
    client, commands: cloudTrailCommands,
    trailArn: 'arn:aws:cloudtrail:ap-south-1:111122223333:trail/SIN-ORG-STAGING',
    auditBucketName: 'sin-audit-staging', homeRegion: 'ap-south-1'
  });
  const result = await adapter.verifyOrganizationCoverage();
  assert.equal(result.valid, false);
  assert.equal(result.reason, 'CLOUDTRAIL_S3_OBJECT_DATA_COVERAGE_MISSING');
});


test('CloudTrail verifier rejects exclusion operators that can carve out audit object events', async () => {
  const client = trailFixture();
  const originalSend = client.send.bind(client);
  client.send = async command => {
    if (command.name === 'GetEventSelectorsCommand') {
      const selectors = await originalSend(command);
      selectors.AdvancedEventSelectors[0].FieldSelectors[2].NotStartsWith = ['arn:aws:s3:::sin-audit-staging/sin/'];
      return selectors;
    }
    return originalSend(command);
  };
  const adapter = createCloudTrailOrganizationCoverageAdapter({
    client, commands: cloudTrailCommands,
    trailArn: 'arn:aws:cloudtrail:ap-south-1:111122223333:trail/SIN-ORG-STAGING',
    auditBucketName: 'sin-audit-staging', homeRegion: 'ap-south-1'
  });
  const result = await adapter.verifyOrganizationCoverage();
  assert.equal(result.valid, false);
  assert.equal(result.reason, 'CLOUDTRAIL_S3_OBJECT_DATA_COVERAGE_MISSING');
});

test('CloudTrail verifier requires explicit management write-event names', async () => {
  const client = trailFixture();
  const originalSend = client.send.bind(client);
  client.send = async command => {
    if (command.name === 'GetEventSelectorsCommand') {
      const selectors = await originalSend(command);
      selectors.AdvancedEventSelectors[1].FieldSelectors =
        [{ Field: 'eventCategory', Equals: ['Management'] }];
      return selectors;
    }
    return originalSend(command);
  };
  const adapter = createCloudTrailOrganizationCoverageAdapter({
    client, commands: cloudTrailCommands,
    trailArn: 'arn:aws:cloudtrail:ap-south-1:111122223333:trail/SIN-ORG-STAGING',
    auditBucketName: 'sin-audit-staging', homeRegion: 'ap-south-1'
  });
  const result = await adapter.verifyOrganizationCoverage();
  assert.equal(result.valid, false);
  assert.equal(result.reason, 'CLOUDTRAIL_MANAGEMENT_WRITE_COVERAGE_MISSING');
});
