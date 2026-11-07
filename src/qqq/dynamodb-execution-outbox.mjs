import { createHash } from 'node:crypto';
import { canonicalize } from '../sin/evidence-integrity.mjs';

const strictly = pattern => Object.freeze({
  test: value => typeof value === 'string' && pattern.test(value)
});
const ID = strictly(/^[A-Za-z0-9._:-]{1,200}$/);
const DIGEST = strictly(/^[a-f0-9]{64}$/);
const COMMIT = strictly(/^[a-f0-9]{40,64}$/);
const isId = value => ID.test(value);
const isConditionFailure = error =>
  errorCode(error) === 'ConditionalCheckFailedException' ||
  (errorCode(error) === 'TransactionCanceledException' &&
    Array.isArray(error?.CancellationReasons) &&
    error.CancellationReasons.some(reason => reason?.Code === 'ConditionalCheckFailed') &&
    error.CancellationReasons.every(reason =>
      reason?.Code === 'None' || reason?.Code === 'ConditionalCheckFailed'));
const EXECUTION_FIELDS = Object.freeze([
  'contract', 'executionId', 'requestDigest', 'proposalDigest',
  'evidenceManifestDigest', 'proposalContentDigest', 'proposalContent',
  'acceptanceIds', 'requesterIssuerId', 'requesterSubjectId', 'tenantId',
  'action', 'targetId', 'environment', 'repositoryId', 'sourceCommitSha',
  'buildArtifactSha256', 'configVersion', 'policyVersion', 'audience',
  'writerEpoch', 'acceptedAt', 'state'
]);

const sha256 = value => createHash('sha256').update(value).digest('hex');
const command = (commands, name, input) => {
  const Constructor = commands?.[name];
  if (typeof Constructor !== 'function') throw new TypeError('AWS_COMMAND_CONSTRUCTOR_REQUIRED:' + name);
  return new Constructor(input);
};
const errorCode = error => error?.name || error?.Code || error?.$metadata?.httpStatusCode;

function executionKey(executionId) {
  if (!isId(executionId)) throw new TypeError('INVALID_EXECUTION_ID');
  return { pk: 'EXECUTION#' + executionId, sk: 'RECORD' };
}
function outboxKey(executionId) {
  if (!isId(executionId)) throw new TypeError('INVALID_EXECUTION_ID');
  return { pk: 'EXECUTION#' + executionId, sk: 'OUTBOX' };
}
function targetKey(targetId) {
  if (!isId(targetId)) throw new TypeError('INVALID_TARGET_ID');
  return { pk: 'TARGET#' + targetId, sk: 'STATE' };
}
function validIso(value) {
  return typeof value === 'string' && Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString() === value;
}

/**
 * AWS SDK v3 DynamoDB DocumentClient adapter for QQQ action execution.
 *
 * The single-table target item must use:
 *   pk=TARGET#<targetId>, sk=STATE
 * and contain tenantId, environment, repositoryId, configVersion, status.
 * The writer-control item must contain writerEpoch and state=ACTIVE.
 *
 * This adapter performs no provisioning and creates no AWS credentials.
 * Commands and an already-authorized client are injected by the deployment
 * composition root. Use a single authoritative writer Region.
 */
export function createDynamoDbExecutionOutboxAdapter({
  client, commands, tableName,
  writerControlKey = { pk: 'WRITER#GLOBAL', sk: 'CONTROL' }
} = {}) {
  if (!client || typeof client.send !== 'function' || !isId(tableName) ||
      !writerControlKey?.pk || !writerControlKey?.sk) {
    throw new TypeError('DYNAMODB_EXECUTION_ADAPTER_CONFIGURATION_REQUIRED');
  }
  const send = (name, input) => client.send(command(commands, name, input));

  async function read(key) {
    const response = await send('GetCommand', {
      TableName: tableName, Key: key, ConsistentRead: true
    });
    return response?.Item || null;
  }

  async function readExecution(executionId) {
    const item = await read(executionKey(executionId));
    if (!item || item.entityType !== 'QQQ_EXECUTION') return null;
    return item;
  }

  async function readOutbox(executionId) {
    const item = await read(outboxKey(executionId));
    if (!item || item.entityType !== 'QQQ_EXECUTION_OUTBOX') return null;
    return item;
  }

  const writerCondition = writerEpoch => ({
    ConditionCheck: {
      TableName: tableName,
      Key: writerControlKey,
      ConditionExpression: '#epoch = :epoch AND #state = :active',
      ExpressionAttributeNames: { '#epoch': 'writerEpoch', '#state': 'state' },
      ExpressionAttributeValues: { ':epoch': writerEpoch, ':active': 'ACTIVE' }
    }
  });

  function fenceCondition({ workerId, writerEpoch, fencingToken, at }) {
    return {
      ConditionExpression:
        '#state = :pending AND #worker = :worker AND #fence = :fence AND #epoch = :epoch AND #leaseUntil > :at',
      ExpressionAttributeNames: {
        '#state': 'state', '#worker': 'leaseOwner', '#fence': 'fencingToken',
        '#epoch': 'writerEpoch', '#leaseUntil': 'leaseUntil'
      },
      ExpressionAttributeValues: {
        ':pending': 'INVOCATION_PENDING', ':worker': workerId,
        ':fence': fencingToken, ':epoch': writerEpoch, ':at': at
      }
    };
  }

  return Object.freeze({
    providerId: 'aws-dynamodb-document-client',
    environment: 'staging',
    version: 'qqq-execution-outbox-v1',
    atomicExecutionOutbox: true,

    async getCurrentWriterEpoch() {
      const item = await read(writerControlKey);
      return {
        trusted: item?.state === 'ACTIVE' && Number.isSafeInteger(item?.writerEpoch) && item.writerEpoch > 0,
        state: item?.state || 'UNKNOWN',
        writerEpoch: item?.writerEpoch,
        region: item?.region || null
      };
    },

    async getExecution({ executionId } = {}) {
      return readExecution(executionId);
    },

    async getExecutionOutbox({ executionId } = {}) {
      return readOutbox(executionId);
    },

    async markAcceptanceAuditPublished({
      executionId, eventId, eventDigest, objectVersionId, writerEpoch
    } = {}) {
      if (!isId(executionId) || !isId(eventId) || !DIGEST.test(eventDigest) ||
          !isId(objectVersionId) || !Number.isSafeInteger(writerEpoch) || writerEpoch < 1) {
        return { committed: false };
      }
      const before = await readOutbox(executionId);
      if (!before || before.writerEpoch !== writerEpoch) return { committed: false };
      if (before.state !== 'READY') {
        return before.acceptanceAuditEventId === eventId &&
          before.acceptanceAuditEventDigest === eventDigest &&
          before.acceptanceAuditObjectVersionId === objectVersionId
          ? { committed: true, executionId, eventId, objectVersionId, replay: true }
          : { committed: false };
      }
      try {
        await send('TransactWriteCommand', {
          TransactItems: [
            writerCondition(writerEpoch),
            {
              Update: {
                TableName: tableName,
                Key: outboxKey(executionId),
                UpdateExpression:
                  'SET #state = :auditCommitted, #auditEventId = :eventId, #auditDigest = :eventDigest, #auditVersion = :version',
                ConditionExpression:
                  '#state = :ready AND #writerEpoch = :epoch',
                ExpressionAttributeNames: {
                  '#state': 'state', '#auditEventId': 'acceptanceAuditEventId',
                  '#auditDigest': 'acceptanceAuditEventDigest',
                  '#auditVersion': 'acceptanceAuditObjectVersionId',
                  '#writerEpoch': 'writerEpoch'
                },
                ExpressionAttributeValues: {
                  ':auditCommitted': 'AUDIT_COMMITTED', ':ready': 'READY',
                  ':eventId': eventId, ':eventDigest': eventDigest,
                  ':version': objectVersionId, ':epoch': writerEpoch
                }
              }
            }
          ]
        });
      } catch (error) {
        if (isConditionFailure(error)) return { committed: false };
        throw error;
      }
      const row = await readOutbox(executionId);
      return row?.state === 'AUDIT_COMMITTED' &&
        row.acceptanceAuditEventId === eventId &&
        row.acceptanceAuditEventDigest === eventDigest &&
        row.acceptanceAuditObjectVersionId === objectVersionId &&
        row.writerEpoch === writerEpoch
        ? { committed: true, executionId, eventId, objectVersionId }
        : { committed: false };
    },

    async transactAcceptAndEnqueue(record, options = {}) {
      if (!record || typeof record !== 'object' || Array.isArray(record) ||
          Object.keys(record).some(field => !EXECUTION_FIELDS.includes(field)) ||
          EXECUTION_FIELDS.some(field => !Object.prototype.hasOwnProperty.call(record, field)) ||
          record.contract !== 'QQQ-EXECUTION-v1' ||
          !isId(record.executionId) || !DIGEST.test(record.requestDigest) ||
          !DIGEST.test(record.proposalDigest) || !DIGEST.test(record.evidenceManifestDigest) ||
          !DIGEST.test(record.proposalContentDigest) ||
          !Number.isSafeInteger(options.writerEpoch) || options.writerEpoch < 1 ||
          options.writerEpoch !== record.writerEpoch || options.atomic !== true ||
          record.state !== 'ACCEPTED' || record.environment !== 'staging' ||
          !isId(record.requesterIssuerId) || !isId(record.requesterSubjectId) ||
          !isId(record.tenantId) || !isId(record.action) || !isId(record.targetId) ||
          !isId(record.repositoryId) || !isId(record.configVersion) ||
          !isId(record.policyVersion) || !isId(record.audience) ||
          !COMMIT.test(record.sourceCommitSha) ||
          !DIGEST.test(record.buildArtifactSha256) ||
          !Array.isArray(record.acceptanceIds) || record.acceptanceIds.length < 2 ||
          record.acceptanceIds.some(value => !isId(value)) ||
          new Set(record.acceptanceIds).size !== record.acceptanceIds.length ||
          !record.proposalContent || typeof record.proposalContent !== 'object' ||
          Array.isArray(record.proposalContent) ||
          !options.expectedTarget || options.expectedTarget.targetId !== record.targetId ||
          options.expectedTarget.tenantId !== record.tenantId ||
          options.expectedTarget.environment !== record.environment ||
          options.expectedTarget.repositoryId !== record.repositoryId ||
          options.expectedTarget.configVersion !== record.configVersion ||
          !validIso(record.acceptedAt)) {
        return { accepted: false };
      }
      let canonicalProposal;
      try { canonicalProposal = canonicalize(record.proposalContent); }
      catch { return { accepted: false }; }
      if (Buffer.byteLength(canonicalProposal, 'utf8') > 64 * 1024 ||
          sha256(canonicalProposal) !== record.proposalContentDigest) {
        return { accepted: false };
      }
      const persistedRecord = Object.fromEntries(
        EXECUTION_FIELDS.map(field => [field, record[field]])
      );
      const execution = {
        ...persistedRecord,
        ...executionKey(record.executionId),
        entityType: 'QQQ_EXECUTION',
        state: 'ACCEPTED',
        fencingToken: 0,
        attemptCount: 0,
        createdAt: record.acceptedAt,
        updatedAt: record.acceptedAt
      };
      const outbox = {
        ...outboxKey(record.executionId),
        entityType: 'QQQ_EXECUTION_OUTBOX',
        executionId: record.executionId,
        requestDigest: record.requestDigest,
        proposalDigest: record.proposalDigest,
        writerEpoch: record.writerEpoch,
        state: 'READY',
        createdAt: record.acceptedAt
      };
      try {
        await send('TransactWriteCommand', {
          TransactItems: [
            writerCondition(options.writerEpoch),
            {
              ConditionCheck: {
                TableName: tableName,
                Key: targetKey(record.targetId),
                ConditionExpression:
                  '#status = :active AND #tenant = :tenant AND #environment = :environment AND #repository = :repository AND #configVersion = :configVersion',
                ExpressionAttributeNames: {
                  '#status': 'status', '#tenant': 'tenantId', '#environment': 'environment',
                  '#repository': 'repositoryId', '#configVersion': 'configVersion'
                },
                ExpressionAttributeValues: {
                  ':active': 'ACTIVE', ':tenant': record.tenantId,
                  ':environment': record.environment, ':repository': record.repositoryId,
                  ':configVersion': record.configVersion
                }
              }
            },
            {
              Put: {
                TableName: tableName, Item: execution,
                ConditionExpression: 'attribute_not_exists(#pk)',
                ExpressionAttributeNames: { '#pk': 'pk' }
              }
            },
            {
              Put: {
                TableName: tableName, Item: outbox,
                ConditionExpression: 'attribute_not_exists(#pk)',
                ExpressionAttributeNames: { '#pk': 'pk' }
              }
            }
          ],
          ClientRequestToken: sha256(record.executionId + ':' + record.requestDigest).slice(0, 36)
        });
        return {
          accepted: true, atomic: true, executionId: record.executionId,
          requestDigest: record.requestDigest, writerEpoch: record.writerEpoch,
          state: 'ACCEPTED', replay: false
        };
      } catch (error) {
        if (!isConditionFailure(error) &&
            errorCode(error) !== 'IdempotentParameterMismatchException') throw error;
        // A retry may encounter the same committed idempotent execution. It is
        // accepted only when both durable rows exactly match the original bind.
        const [existing, existingOutbox] = await Promise.all([
          readExecution(record.executionId), readOutbox(record.executionId)
        ]);
        const exact = existing && existingOutbox &&
          existing.executionId === record.executionId &&
          existing.requestDigest === record.requestDigest &&
          existing.proposalDigest === record.proposalDigest &&
          existing.proposalContentDigest === record.proposalContentDigest &&
          existing.tenantId === record.tenantId &&
          existing.targetId === record.targetId &&
          existing.configVersion === record.configVersion &&
          existing.writerEpoch === record.writerEpoch &&
          sha256(canonicalize(existing.proposalContent)) === record.proposalContentDigest &&
          existingOutbox.executionId === record.executionId &&
          existingOutbox.requestDigest === record.requestDigest &&
          existingOutbox.proposalDigest === record.proposalDigest &&
          existingOutbox.writerEpoch === record.writerEpoch;
        return exact ? {
          accepted: true, atomic: true, executionId: record.executionId,
          requestDigest: record.requestDigest, writerEpoch: record.writerEpoch,
          state: existing.state, replay: true
        } : { accepted: false };
      }
    },

    async claimExecution({ executionId, workerId, now, leaseUntil, expectedWriterEpoch } = {}) {
      if (!isId(executionId) || !isId(workerId) || !validIso(now) ||
          !validIso(leaseUntil) || Date.parse(leaseUntil) <= Date.parse(now) ||
          !Number.isSafeInteger(expectedWriterEpoch) || expectedWriterEpoch < 1) {
        return { claimed: false };
      }
      const key = executionKey(executionId);
      try {
        await send('TransactWriteCommand', {
          TransactItems: [
            writerCondition(expectedWriterEpoch),
            {
              Update: {
                TableName: tableName, Key: key,
                UpdateExpression:
                  'SET #state = :pending, #worker = :worker, #leaseUntil = :leaseUntil, #updatedAt = :now ADD #fence :one, #attempts :one',
                ConditionExpression:
                  '((#state = :accepted) OR (#state = :pending AND #leaseUntil <= :now)) AND #recordEpoch = :epoch',
                ExpressionAttributeNames: {
                  '#state': 'state', '#worker': 'leaseOwner', '#leaseUntil': 'leaseUntil',
                  '#updatedAt': 'updatedAt', '#fence': 'fencingToken', '#attempts': 'attemptCount',
                  '#recordEpoch': 'writerEpoch'
                },
                ExpressionAttributeValues: {
                  ':pending': 'INVOCATION_PENDING', ':accepted': 'ACCEPTED',
                  ':worker': workerId, ':leaseUntil': leaseUntil, ':now': now, ':one': 1,
                  ':epoch': expectedWriterEpoch
                }
              }
            },
            {
              Update: {
                TableName: tableName, Key: outboxKey(executionId),
                UpdateExpression: 'SET #state = :inProgress, #updatedAt = :now',
                ConditionExpression:
                  '((#state = :auditCommitted) OR (#state = :inProgress)) AND #writerEpoch = :epoch',
                ExpressionAttributeNames: {
                  '#state': 'state', '#updatedAt': 'updatedAt', '#writerEpoch': 'writerEpoch'
                },
                ExpressionAttributeValues: {
                  ':auditCommitted': 'AUDIT_COMMITTED', ':inProgress': 'IN_PROGRESS', ':now': now,
                  ':epoch': expectedWriterEpoch
                }
              }
            }
          ]
        });
      } catch (error) {
        if (isConditionFailure(error)) return { claimed: false };
        throw error;
      }
      const item = await readExecution(executionId);
      if (!item || item.state !== 'INVOCATION_PENDING' || item.leaseOwner !== workerId ||
          item.writerEpoch !== expectedWriterEpoch || !Number.isSafeInteger(item.fencingToken) ||
          item.fencingToken < 1) return { claimed: false };
      return {
        claimed: true, executionId, writerEpoch: item.writerEpoch,
        fencingToken: item.fencingToken, record: item
      };
    },

    async completeExecution({ executionId, workerId, writerEpoch, fencingToken, result, completedAt } = {}) {
      if (!isId(executionId) || !isId(workerId) || !Number.isSafeInteger(writerEpoch) ||
          !Number.isSafeInteger(fencingToken) || fencingToken < 1 || !validIso(completedAt)) {
        return { completed: false };
      }
      try {
        await send('TransactWriteCommand', {
          TransactItems: [
            writerCondition(writerEpoch),
            {
              Update: {
                TableName: tableName, Key: executionKey(executionId),
                UpdateExpression: 'SET #state = :completed, #result = :result, #completedAt = :at, #updatedAt = :at',
                ...fenceCondition({ workerId, writerEpoch, fencingToken, at: completedAt }),
                ExpressionAttributeNames: {
                  ...fenceCondition({ workerId, writerEpoch, fencingToken, at: completedAt }).ExpressionAttributeNames,
                  '#result': 'result', '#completedAt': 'completedAt', '#updatedAt': 'updatedAt'
                },
                ExpressionAttributeValues: {
                  ...fenceCondition({ workerId, writerEpoch, fencingToken, at: completedAt }).ExpressionAttributeValues,
                  ':completed': 'COMPLETED', ':result': result, ':at': completedAt
                }
              }
            },
            {
              Update: {
                TableName: tableName, Key: outboxKey(executionId),
                UpdateExpression: 'SET #state = :completed, #completedAt = :at',
                ConditionExpression: '#state = :inProgress AND #writerEpoch = :epoch',
                ExpressionAttributeNames: { '#state': 'state', '#writerEpoch': 'writerEpoch', '#completedAt': 'completedAt' },
                ExpressionAttributeValues: { ':completed': 'COMPLETED', ':inProgress': 'IN_PROGRESS', ':epoch': writerEpoch, ':at': completedAt }
              }
            }
          ]
        });
      } catch (error) {
        if (isConditionFailure(error)) return { completed: false };
        throw error;
      }
      const item = await readExecution(executionId);
      return item?.state === 'COMPLETED' && item.leaseOwner === workerId &&
        item.fencingToken === fencingToken && item.writerEpoch === writerEpoch
        ? { completed: true, executionId, fencingToken } : { completed: false };
    },

    async markReconciliationRequired({ executionId, workerId, writerEpoch, fencingToken, reason, at } = {}) {
      if (!isId(executionId) || !isId(workerId) || !Number.isSafeInteger(writerEpoch) ||
          !Number.isSafeInteger(fencingToken) || fencingToken < 1 || !isId(reason) || !validIso(at)) {
        return { marked: false };
      }
      try {
        await send('TransactWriteCommand', {
          TransactItems: [
            writerCondition(writerEpoch),
            {
              Update: {
                TableName: tableName, Key: executionKey(executionId),
                UpdateExpression: 'SET #state = :reconcile, #reason = :reason, #updatedAt = :at',
                ConditionExpression:
                  '#state = :pending AND #worker = :worker AND #fence = :fence AND #epoch = :epoch',
                ExpressionAttributeNames: {
                  '#state': 'state', '#worker': 'leaseOwner',
                  '#fence': 'fencingToken', '#epoch': 'writerEpoch',
                  '#reason': 'reason', '#updatedAt': 'updatedAt'
                },
                ExpressionAttributeValues: {
                  ':pending': 'INVOCATION_PENDING', ':worker': workerId,
                  ':fence': fencingToken, ':epoch': writerEpoch,
                  ':reconcile': 'RECONCILIATION_REQUIRED', ':reason': reason, ':at': at
                }
              }
            },
            {
              Update: {
                TableName: tableName, Key: outboxKey(executionId),
                UpdateExpression: 'SET #state = :reconcile, #updatedAt = :at',
                ConditionExpression: '#state = :inProgress AND #writerEpoch = :epoch',
                ExpressionAttributeNames: { '#state': 'state', '#writerEpoch': 'writerEpoch', '#updatedAt': 'updatedAt' },
                ExpressionAttributeValues: { ':reconcile': 'RECONCILIATION_REQUIRED', ':inProgress': 'IN_PROGRESS', ':epoch': writerEpoch, ':at': at }
              }
            }
          ]
        });
        return { marked: true, executionId, fencingToken };
      } catch (error) {
        if (isConditionFailure(error)) return { marked: false };
        throw error;
      }
    }
  });
}
