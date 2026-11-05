import { createHash } from 'node:crypto';
import { canonicalize } from './evidence-integrity.mjs';

const digest = value => createHash('sha256').update(value).digest('hex');
const safeId = value => typeof value === 'string' && /^[A-Za-z0-9._:-]{1,200}$/.test(value);
const isoDateString = value => typeof value === 'string' && Number.isFinite(Date.parse(value)) &&
  new Date(value).toISOString() === value;
const isoDate = value => value instanceof Date && Number.isFinite(value.getTime());
const isDigest = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);

function command(commands, name, input) {
  const Constructor = commands?.[name];
  if (typeof Constructor !== 'function') throw new TypeError('AWS_COMMAND_CONSTRUCTOR_REQUIRED:' + name);
  return new Constructor(input);
}

function errorCode(error) {
  return error?.name || error?.Code || error?.$metadata?.httpStatusCode;
}

function sameDigest(actual, expected) {
  return typeof actual === 'string' && actual === expected;
}

function noncePartitionDigest(issuerId, nonce) {
  const issuer = Buffer.from(issuerId, 'utf8');
  const value = Buffer.from(nonce, 'utf8');
  const lengths = Buffer.alloc(8);
  lengths.writeUInt32BE(issuer.length, 0);
  lengths.writeUInt32BE(value.length, 4);
  return digest(Buffer.concat([Buffer.from('SIN-NONCE-v1'), lengths, issuer, value]));
}

function acceptanceKey(acceptanceId) {
  if (!safeId(acceptanceId)) throw new TypeError('INVALID_ACCEPTANCE_ID');
  return 'ACCEPTANCE#' + acceptanceId;
}

function versionReference(acceptanceId, versionId) {
  if (!safeId(acceptanceId) || typeof versionId !== 'string' || !versionId) {
    throw new TypeError('INVALID_S3_OBJECT_VERSION');
  }
  return acceptanceId + ':' + Buffer.from(versionId, 'utf8').toString('base64url');
}

function parseVersionReference(value) {
  if (typeof value !== 'string') throw new TypeError('INVALID_OBJECT_VERSION_REFERENCE');
  const index = value.indexOf(':');
  if (index < 1) throw new TypeError('INVALID_OBJECT_VERSION_REFERENCE');
  const acceptanceId = value.slice(0, index);
  const encoded = value.slice(index + 1);
  if (!safeId(acceptanceId) || !/^[A-Za-z0-9_-]+$/.test(encoded)) {
    throw new TypeError('INVALID_OBJECT_VERSION_REFERENCE');
  }
  const versionId = Buffer.from(encoded, 'base64url').toString('utf8');
  if (!versionId || Buffer.from(versionId, 'utf8').toString('base64url') !== encoded) {
    throw new TypeError('INVALID_OBJECT_VERSION_REFERENCE');
  }
  return { acceptanceId, versionId };
}

async function bodyBytes(body) {
  if (body instanceof Uint8Array) return Buffer.from(body);
  if (typeof body?.transformToByteArray === 'function') {
    return Buffer.from(await body.transformToByteArray());
  }
  if (body && typeof body[Symbol.asyncIterator] === 'function') {
    const chunks = [];
    for await (const chunk of body) chunks.push(Buffer.from(chunk));
    return Buffer.concat(chunks);
  }
  throw new TypeError('S3_OBJECT_BODY_NOT_READABLE');
}

function selectorField(fields, field) {
  return (fields || []).find(item => item?.Field === field);
}

const EXCLUSION_OPERATORS = ['NotEquals', 'NotStartsWith', 'NotEndsWith'];

function hasExclusionSelectors(fields) {
  return (fields || []).some(field =>
    EXCLUSION_OPERATORS.some(operator => Object.prototype.hasOwnProperty.call(field || {}, operator)));
}

function fieldIncludes(field, expected) {
  return Boolean(field && Array.isArray(field.Equals) &&
    expected.every(value => field.Equals.includes(value)));
}

function s3ObjectSelectorCovers(selector, bucketName) {
  const fields = selector?.FieldSelectors || [];
  const category = selectorField(fields, 'eventCategory');
  const resourceType = selectorField(fields, 'resources.type');
  const resourceArn = selectorField(fields, 'resources.ARN');
  const eventName = selectorField(fields, 'eventName');
  const readOnly = selectorField(fields, 'readOnly');
  const prefix = 'arn:aws:s3:::' + bucketName + '/';
  if (hasExclusionSelectors(fields)) return false;
  const categoryOk = Array.isArray(category?.Equals) && category.Equals.includes('Data');
  const resourceOk = Array.isArray(resourceType?.Equals) && resourceType.Equals.includes('AWS::S3::Object');
  const arnOk = !resourceArn || (Array.isArray(resourceArn.StartsWith) && resourceArn.StartsWith.includes(prefix));
  const namesOk = fieldIncludes(eventName, ['PutObject', 'DeleteObject', 'PutObjectLockRetention']);
  const writeEventsIncluded = !readOnly || (Array.isArray(readOnly.Equals) && readOnly.Equals.includes('false'));
  return categoryOk && resourceOk && arnOk && namesOk && writeEventsIncluded;
}

function managementSelectorCovers(selector) {
  const fields = selector?.FieldSelectors || [];
  const category = selectorField(fields, 'eventCategory');
  const source = selectorField(fields, 'eventSource');
  const eventName = selectorField(fields, 'eventName');
  const readOnly = selectorField(fields, 'readOnly');
  if (hasExclusionSelectors(fields)) return false;
  const categoryOk = Array.isArray(category?.Equals) && category.Equals.includes('Management');
  const sourceOk = !source || (Array.isArray(source.Equals) &&
    source.Equals.includes('s3.amazonaws.com') && source.Equals.includes('cloudtrail.amazonaws.com'));
  const namesOk = fieldIncludes(eventName, [
    'PutBucketObjectLockConfiguration', 'PutBucketVersioning',
    'StopLogging', 'DeleteTrail', 'UpdateTrail', 'PutEventSelectors'
  ]);
  const writeEventsIncluded = !readOnly || (Array.isArray(readOnly.Equals) && readOnly.Equals.includes('false'));
  return categoryOk && sourceOk && namesOk && writeEventsIncluded;
}

function advancedDataSelectorsCover(selectors, bucketName) {
  return Array.isArray(selectors) &&
    selectors.some(selector => s3ObjectSelectorCovers(selector, bucketName));
}

function basicSelectorsCover(selectors, bucketName) {
  if (!Array.isArray(selectors)) return false;
  const management = selectors.some(selector =>
    selector?.IncludeManagementEvents === true && selector?.ReadWriteType !== 'ReadOnly');
  const data = selectors.some(selector =>
    selector?.ReadWriteType !== 'ReadOnly' &&
    Array.isArray(selector?.DataResources) &&
    selector.DataResources.some(resource => resource?.Type === 'AWS::S3::Object' &&
      Array.isArray(resource.Values) && resource.Values.some(value =>
        value === 'arn:aws:s3:::' + bucketName + '/' ||
        value.startsWith('arn:aws:s3:::' + bucketName + '/'))));
  return management && data;
}

/**
 * AWS SDK v3 DynamoDB DocumentClient adapter.
 *
 * The DynamoDB table uses a single-table layout with string pk and sk
 * attributes. The writer-control item is updated in the same Region as nonce
 * and outbox transactions. publisherBarrier must pause/drain every publisher
 * and retry worker before the writer epoch is advanced.
 */
export function createDynamoDbNonceOutboxAdapter({
  client,
  commands,
  tableName,
  writerControlKey = { pk: 'WRITER#GLOBAL', sk: 'CONTROL' },
  ttlController,
  publisherBarrier,
  retentionPolicy
} = {}) {
  if (!client || !safeId(tableName) || !writerControlKey?.pk || !writerControlKey?.sk ||
      typeof publisherBarrier?.fenceAndDrainWriter !== 'function' ||
      typeof ttlController?.suspend !== 'function' ||
      typeof ttlController?.verifyRetentionPolicy !== 'function') {
    throw new TypeError('DYNAMODB_ADAPTER_CONFIGURATION_REQUIRED');
  }

  const send = (name, input) => client.send(command(commands, name, input));
  const outboxKey = acceptanceId => ({ pk: acceptanceKey(acceptanceId), sk: 'OUTBOX' });

  async function readWriterControl() {
    const result = await send('GetCommand', {
      TableName: tableName, Key: writerControlKey, ConsistentRead: true
    });
    return result?.Item || null;
  }

  async function getAcceptanceOutbox({ acceptanceId, consistent = true } = {}) {
    const result = await send('GetCommand', {
      TableName: tableName, Key: outboxKey(acceptanceId), ConsistentRead: consistent === true
    });
    const item = result?.Item;
    if (!item || item.entityType !== 'ACCEPTANCE_OUTBOX') return null;
    return item;
  }

  return Object.freeze({
    providerId: 'aws-dynamodb-document-client',
    environment: 'staging',
    version: 'aws-sdk-v3-document-client',
    atomicNonceOutbox: true,

    async healthCheck() {
      const control = await readWriterControl();
      return { ok: Number.isSafeInteger(control?.writerEpoch) && control.writerEpoch > 0 &&
        control?.state === 'ACTIVE' };
    },

    async getCurrentWriterEpoch() {
      const control = await readWriterControl();
      return {
        trusted: control?.state === 'ACTIVE' && Number.isSafeInteger(control?.writerEpoch) && control.writerEpoch > 0,
        writerEpoch: control?.writerEpoch,
        state: control?.state,
        region: control?.region
      };
    },

    async verifyRetentionConfiguration() {
      if (!retentionPolicy || retentionPolicy.approved !== true ||
          !safeId(retentionPolicy.policyId) ||
          !Number.isSafeInteger(retentionPolicy.nonceRetentionMs) ||
          !Number.isSafeInteger(retentionPolicy.maxOutboxLifetimeMs) ||
          !Number.isSafeInteger(retentionPolicy.maxClockSkewMs) ||
          !Number.isSafeInteger(retentionPolicy.maxFailoverUncertaintyMs) ||
          !Number.isSafeInteger(retentionPolicy.safetyMarginMs) ||
          [retentionPolicy.nonceRetentionMs, retentionPolicy.maxOutboxLifetimeMs,
            retentionPolicy.maxClockSkewMs, retentionPolicy.maxFailoverUncertaintyMs,
            retentionPolicy.safetyMarginMs].some(value => value < 0) ||
          retentionPolicy.nonceRetentionMs < 1 || retentionPolicy.maxOutboxLifetimeMs < 1) {
        return { valid: false, reason: 'APPROVED_RETENTION_POLICY_REQUIRED' };
      }
      const ttl = await send('DescribeTimeToLiveCommand', { TableName: tableName });
      const ttlDisabled = ttl?.TimeToLiveDescription?.TimeToLiveStatus === 'DISABLED';
      const result = await ttlController.verifyRetentionPolicy({ retentionPolicy });
      return ttlDisabled && result?.valid === true && result.policyId === retentionPolicy.policyId &&
        result.ttlDeletionDisabled === true
        ? { valid: true, policyId: result.policyId, ttlDeletionDisabled: true }
        : { valid: false, reason: 'NONCE_RETENTION_CONFIGURATION_UNVERIFIED' };
    },

    async transactAcceptance(record, options = {}) {
      if (!record || options.atomic !== true || options.writerEpoch !== record.writerEpoch ||
          !safeId(options.retentionPolicyId) || !isoDateString(options.requiredRetainUntil)) {
        return { accepted: false };
      }
      const nonceDigest = noncePartitionDigest(record.authenticatedIssuerId, record.nonce);
      const nonceItem = {
        pk: 'NONCE#' + nonceDigest,
        sk: 'NONCE',
        entityType: 'NONCE_CONSUMPTION',
        issuerId: record.authenticatedIssuerId,
        nonceDigest,
        acceptanceId: record.acceptanceId,
        writerEpoch: record.writerEpoch,
        retainUntilEpochSeconds: Math.ceil(Date.parse(options.requiredRetainUntil) / 1000)
      };
      const outboxItem = {
        ...outboxKey(record.acceptanceId),
        entityType: 'ACCEPTANCE_OUTBOX',
        record,
        acceptanceId: record.acceptanceId,
        requestDigest: record.requestDigest,
        nonceDigest,
        writerEpoch: record.writerEpoch,
        status: 'PENDING',
        retentionPolicyId: options.retentionPolicyId,
        requiredRetainUntil: options.requiredRetainUntil,
        createdAt: record.issuedAt
      };
      try {
        await send('TransactWriteCommand', {
          TransactItems: [
            { ConditionCheck: {
              TableName: tableName, Key: writerControlKey,
              ConditionExpression: '#epoch = :epoch AND #state = :active',
              ExpressionAttributeNames: { '#epoch': 'writerEpoch', '#state': 'state' },
              ExpressionAttributeValues: { ':epoch': options.writerEpoch, ':active': 'ACTIVE' }
            }},
            { Put: {
              TableName: tableName, Item: nonceItem,
              ConditionExpression: 'attribute_not_exists(#pk)',
              ExpressionAttributeNames: { '#pk': 'pk' }
            }},
            { Put: {
              TableName: tableName, Item: outboxItem,
              ConditionExpression: 'attribute_not_exists(#pk)',
              ExpressionAttributeNames: { '#pk': 'pk' }
            }}
          ],
          ClientRequestToken: digest(Buffer.from(record.acceptanceId + ':' + record.requestDigest)).slice(0, 36)
        });
        return {
          accepted: true,
          acceptanceId: record.acceptanceId,
          retentionPolicyId: options.retentionPolicyId,
          requiredRetainUntil: options.requiredRetainUntil
        };
      } catch (error) {
        if (errorCode(error) === 'TransactionCanceledException' ||
            errorCode(error) === 'ConditionalCheckFailedException') return { accepted: false };
        throw error;
      }
    },

    async getAcceptanceOutbox({ acceptanceId, consistent = true } = {}) {
      return getAcceptanceOutbox({ acceptanceId, consistent });
    },

    async markLedgerCommitted({
      acceptanceId, eventDigest, objectVersionId, writerEpoch,
      retentionPolicyId, requiredRetainUntil
    } = {}) {
      if (!safeId(acceptanceId) || typeof eventDigest !== 'string' ||
          typeof objectVersionId !== 'string' || !Number.isSafeInteger(writerEpoch) ||
          !isDigest(eventDigest) || !safeId(objectVersionId) ||
          !safeId(retentionPolicyId) || !isoDateString(requiredRetainUntil)) return { committed: false };
      const key = outboxKey(acceptanceId);
      try {
        await send('TransactWriteCommand', {
          TransactItems: [
            { ConditionCheck: {
              TableName: tableName, Key: writerControlKey,
              ConditionExpression: '#epoch = :epoch AND #state = :active',
              ExpressionAttributeNames: { '#epoch': 'writerEpoch', '#state': 'state' },
              ExpressionAttributeValues: { ':epoch': writerEpoch, ':active': 'ACTIVE' }
            }},
            { Update: {
              TableName: tableName, Key: key,
              UpdateExpression: 'SET #status = :committed, #eventDigest = :eventDigest, #objectVersionId = :version, #committedAt = :committedAt',
              ConditionExpression: '#status = :pending AND #writerEpoch = :epoch AND #retentionPolicyId = :policy AND #requiredUntil = :requiredUntil',
              ExpressionAttributeNames: {
                '#status': 'status', '#eventDigest': 'eventDigest', '#objectVersionId': 'objectVersionId',
                '#committedAt': 'committedAt', '#writerEpoch': 'writerEpoch',
                '#retentionPolicyId': 'retentionPolicyId', '#requiredUntil': 'requiredRetainUntil'
              },
              ExpressionAttributeValues: {
                ':committed': 'LEDGER_COMMITTED', ':pending': 'PENDING',
                ':eventDigest': eventDigest, ':version': objectVersionId,
                ':committedAt': new Date().toISOString(), ':epoch': writerEpoch,
                ':policy': retentionPolicyId, ':requiredUntil': requiredRetainUntil
              }
            }}
          ]
        });
      } catch (error) {
        if (errorCode(error) === 'TransactionCanceledException' ||
            errorCode(error) === 'ConditionalCheckFailedException') return { committed: false };
        throw error;
      }
      const row = await getAcceptanceOutbox({ acceptanceId, consistent: true });
      return row?.status === 'LEDGER_COMMITTED' && row.eventDigest === eventDigest &&
        row.objectVersionId === objectVersionId && row.writerEpoch === writerEpoch &&
        row.retentionPolicyId === retentionPolicyId && row.requiredRetainUntil === requiredRetainUntil
        ? { committed: true, acceptanceId, objectVersionId }
        : { committed: false };
    },

    async listAcceptanceRecords({ consistent = true } = {}) {
      const items = [];
      let ExclusiveStartKey;
      do {
        const page = await send('ScanCommand', {
          TableName: tableName,
          ConsistentRead: consistent === true,
          FilterExpression: '#entityType = :outbox',
          ExpressionAttributeNames: { '#entityType': 'entityType' },
          ExpressionAttributeValues: { ':outbox': 'ACCEPTANCE_OUTBOX' },
          ...(ExclusiveStartKey ? { ExclusiveStartKey } : {})
        });
        for (const item of page?.Items || []) {
          items.push({
            record: item.record,
            status: item.status,
            objectVersionId: item.objectVersionId,
            eventDigest: item.eventDigest,
            retentionPolicyId: item.retentionPolicyId,
            requiredRetainUntil: item.requiredRetainUntil
          });
        }
        ExclusiveStartKey = page?.LastEvaluatedKey;
      } while (ExclusiveStartKey);
      return items;
    },

    async fenceAndDrainWriter({ expectedWriterEpoch } = {}) {
      const barrier = await publisherBarrier.fenceAndDrainWriter({ expectedWriterEpoch });
      if (!Number.isSafeInteger(expectedWriterEpoch) || expectedWriterEpoch < 1 ||
          !Number.isSafeInteger(expectedWriterEpoch + 1) ||
          barrier?.publishersDrained !== true || barrier?.retryWorkersDrained !== true ||
          barrier?.commitTransitionsBlocked !== true || barrier?.pendingOutboxCount !== 0 || !barrier?.barrierEvidence ||
          !safeId(barrier.barrierEvidence.barrierId) ||
          barrier.barrierEvidence.writerEpoch !== expectedWriterEpoch ||
          !safeId(barrier.barrierEvidence.actorId) ||
          !Number.isFinite(Date.parse(barrier.barrierEvidence.recordedAt))) {
        return { fenced: false, writerEpoch: null };
      }
      const control = await readWriterControl();
      if (control?.state === 'FENCED' && control.writerEpoch === expectedWriterEpoch + 1 &&
          control.fenceBarrierId === barrier.barrierEvidence.barrierId) {
        return {
          fenced: true, writerEpoch: expectedWriterEpoch, fencingEpoch: expectedWriterEpoch + 1,
          publishersDrained: true, retryWorkersDrained: true, commitTransitionsBlocked: true,
          barrierEvidence: barrier.barrierEvidence, alreadyFenced: true
        };
      }
      if (control?.state !== 'ACTIVE' || control.writerEpoch !== expectedWriterEpoch) {
        return { fenced: false, writerEpoch: control?.writerEpoch };
      }
      try {
        await send('UpdateCommand', {
          TableName: tableName,
          Key: writerControlKey,
          UpdateExpression: 'SET #epoch = :nextEpoch, #state = :fenced, #barrierId = :barrierId',
          ConditionExpression: '#epoch = :expectedEpoch AND #state = :active',
          ExpressionAttributeNames: {
            '#epoch': 'writerEpoch', '#state': 'state', '#barrierId': 'fenceBarrierId'
          },
          ExpressionAttributeValues: {
            ':nextEpoch': expectedWriterEpoch + 1, ':fenced': 'FENCED',
            ':barrierId': barrier.barrierEvidence.barrierId,
            ':expectedEpoch': expectedWriterEpoch, ':active': 'ACTIVE'
          }
        });
      } catch {
        return { fenced: false, writerEpoch: null };
      }
      return {
        fenced: true,
        writerEpoch: expectedWriterEpoch,
        fencingEpoch: expectedWriterEpoch + 1,
        publishersDrained: true,
        retryWorkersDrained: true,
        commitTransitionsBlocked: true,
        pendingOutboxCount: 0,
        barrierEvidence: barrier.barrierEvidence
      };
    },

    async suspendTtlCleanup() {
      const result = await ttlController.suspend();
      const evidence = result?.evidence;
      return result?.suspended === true && safeId(evidence?.barrierId) &&
        safeId(evidence?.actorId) && isoDateString(evidence?.recordedAt)
        ? { suspended: true, evidence }
        : { suspended: false };
    }
  });
}

/**
 * AWS SDK v3 S3 adapter for a versioned bucket with Object Lock enabled.
 * WORM keys are deterministic by acceptanceId; If-None-Match prevents an
 * existing current version from being replaced by concurrent publishers.
 */
export function createS3ObjectLockWormAdapter({
  client,
  commands,
  bucketName,
  prefix = 'sin/acceptance',
  environment = 'staging'
} = {}) {
  if (!client || !safeId(bucketName) || typeof prefix !== 'string' || !prefix ||
      prefix.startsWith('/') || prefix.includes('..')) {
    throw new TypeError('S3_OBJECT_LOCK_ADAPTER_CONFIGURATION_REQUIRED');
  }
  const basePrefix = prefix.replace(/\/+$/, '') + '/';
  const send = (name, input) => client.send(command(commands, name, input));
  const objectKey = acceptanceId => basePrefix + acceptanceId + '.json';

  async function readExactVersion(key, versionId) {
    const result = await send('GetObjectCommand', { Bucket: bucketName, Key: key, VersionId: versionId });
    const bytes = await bodyBytes(result.Body);
    const parsed = JSON.parse(bytes.toString('utf8'));
    return { parsed, bytes };
  }

  async function bucketConfiguration() {
    const [versioning, lock] = await Promise.all([
      send('GetBucketVersioningCommand', { Bucket: bucketName }),
      send('GetObjectLockConfigurationCommand', { Bucket: bucketName })
    ]);
    return {
      valid: versioning?.Status === 'Enabled' && lock?.ObjectLockConfiguration?.ObjectLockEnabled === 'Enabled',
      versioning: versioning?.Status,
      objectLockEnabled: lock?.ObjectLockConfiguration?.ObjectLockEnabled
    };
  }

  return Object.freeze({
    providerId: 'aws-s3-object-lock',
    environment,
    version: 'aws-sdk-v3-s3',
    retentionLockEnforced: true,

    async healthCheck() {
      const result = await bucketConfiguration();
      return { ok: result.valid };
    },

    async verifyBucketConfiguration() {
      return bucketConfiguration();
    },

    async appendOrGet({ acceptanceId, eventDigest, event } = {}) {
      if (!safeId(acceptanceId) || event?.acceptanceId !== acceptanceId ||
          typeof event?.requiredRetainUntil !== 'string' || !Number.isFinite(Date.parse(event.requiredRetainUntil)) ||
          !sameDigest(digest(Buffer.from(canonicalize(event), 'utf8')), eventDigest)) {
        throw new TypeError('WORM_EVENT_OR_RETENTION_BINDING_INVALID');
      }
      const key = objectKey(acceptanceId);
      const bytes = Buffer.from(canonicalize(event), 'utf8');
      let put;
      try {
        put = await send('PutObjectCommand', {
          Bucket: bucketName,
          Key: key,
          Body: bytes,
          ContentType: 'application/json',
          ChecksumSHA256: createHash('sha256').update(bytes).digest('base64'),
          IfNoneMatch: '*',
          ObjectLockMode: 'COMPLIANCE',
          ObjectLockRetainUntilDate: new Date(event.requiredRetainUntil)
        });
      } catch (error) {
        const status = error?.$metadata?.httpStatusCode;
        if (status !== 409 && status !== 412 && errorCode(error) !== 'PreconditionFailed' &&
            errorCode(error) !== 'ConditionalRequestConflict') throw error;
        const head = await send('HeadObjectCommand', { Bucket: bucketName, Key: key });
        if (typeof head?.VersionId !== 'string' || !head.VersionId) throw new Error('WORM_EXISTING_VERSION_UNAVAILABLE');
        const stored = await readExactVersion(key, head.VersionId);
        const storedDigest = digest(Buffer.from(canonicalize(stored.parsed), 'utf8'));
        if (!sameDigest(storedDigest, eventDigest) ||
            canonicalize(stored.parsed) !== canonicalize(event)) {
          throw new Error('WORM_IDEMPOTENCY_CONTENT_CONFLICT');
        }
        return {
          accepted: true, acceptanceId, eventDigest,
          objectVersionId: versionReference(acceptanceId, head.VersionId),
          idempotent: true
        };
      }
      if (typeof put?.VersionId !== 'string' || !put.VersionId) {
        throw new Error('S3_VERSION_ID_REQUIRED');
      }
      return {
        accepted: true,
        acceptanceId,
        eventDigest,
        objectVersionId: versionReference(acceptanceId, put.VersionId),
        idempotent: false
      };
    },

    async verifyRetention({ objectVersionId } = {}) {
      const { acceptanceId, versionId } = parseVersionReference(objectVersionId);
      const result = await send('GetObjectRetentionCommand', {
        Bucket: bucketName, Key: objectKey(acceptanceId), VersionId: versionId
      });
      const retention = result?.Retention;
      const retainUntil = retention?.RetainUntilDate instanceof Date
        ? retention.RetainUntilDate.toISOString()
        : typeof retention?.RetainUntilDate === 'string'
          ? new Date(retention.RetainUntilDate).toISOString()
          : null;
      return {
        valid: retention?.Mode === 'COMPLIANCE' && typeof retainUntil === 'string' &&
          Number.isFinite(Date.parse(retainUntil)),
        objectVersionId,
        mode: retention?.Mode,
        retainUntil
      };
    },

    async listAcceptanceEvents({ independentlyEnumerated } = {}) {
      if (independentlyEnumerated !== true) throw new Error('INDEPENDENT_WORM_ENUMERATION_REQUIRED');
      const events = [];
      let KeyMarker;
      let VersionIdMarker;
      do {
        const page = await send('ListObjectVersionsCommand', {
          Bucket: bucketName, Prefix: basePrefix,
          ...(KeyMarker ? { KeyMarker } : {}),
          ...(VersionIdMarker ? { VersionIdMarker } : {})
        });
        for (const marker of page?.DeleteMarkers || []) {
          if (typeof marker.Key === 'string' && marker.Key.startsWith(basePrefix)) {
            throw new Error('WORM_DELETE_MARKER_DETECTED');
          }
        }
        for (const version of page?.Versions || []) {
          const key = version.Key;
          if (typeof key !== 'string' || !key.startsWith(basePrefix) || !key.endsWith('.json')) continue;
          const acceptanceId = key.slice(basePrefix.length, -5);
          if (!safeId(acceptanceId) || typeof version.VersionId !== 'string' || !version.VersionId) continue;
          const stored = await readExactVersion(key, version.VersionId);
          const event = stored.parsed;
          if (!event || event.acceptanceId !== acceptanceId) throw new Error('WORM_ENUMERATED_EVENT_ID_MISMATCH');
          events.push({
            ...event,
            eventDigest: digest(Buffer.from(canonicalize(event), 'utf8')),
            objectVersionId: versionReference(acceptanceId, version.VersionId)
          });
        }
        KeyMarker = page?.IsTruncated ? page.NextKeyMarker : undefined;
        VersionIdMarker = page?.IsTruncated ? page.NextVersionIdMarker : undefined;
        if (page?.IsTruncated && (!KeyMarker || !VersionIdMarker)) {
          throw new Error('S3_VERSION_ENUMERATION_PAGINATION_INCOMPLETE');
        }
      } while (KeyMarker);
      return events;
    }
  });
}

/**
 * Read-only verifier for an already provisioned organization trail.
 * CloudTrail advanced selectors must capture S3 object writes/deletes and the
 * PutObjectLockRetention data event, plus management events for control-plane
 * changes. This function never edits selectors or creates a trail.
 */
export function createCloudTrailOrganizationCoverageAdapter({
  client,
  commands,
  trailArn,
  auditBucketName,
  homeRegion,
  environment = 'staging'
} = {}) {
  if (!client || typeof trailArn !== 'string' || !trailArn.startsWith('arn:aws:cloudtrail:') ||
      !safeId(auditBucketName) || !safeId(homeRegion)) {
    throw new TypeError('CLOUDTRAIL_ORGANIZATION_ADAPTER_CONFIGURATION_REQUIRED');
  }
  const send = (name, input) => client.send(command(commands, name, input));

  async function verifyOrganizationCoverage() {
    const described = await send('DescribeTrailsCommand', {
      trailNameList: [trailArn], includeShadowTrails: true
    });
    const trail = (described?.trailList || []).find(item => item.TrailARN === trailArn);
    if (!trail || trail.IsOrganizationTrail !== true || trail.IsMultiRegionTrail !== true ||
        trail.HomeRegion !== homeRegion || trail.LogFileValidationEnabled !== true) {
      return { valid: false, reason: 'ORGANIZATION_MULTI_REGION_TRAIL_NOT_CONFIRMED' };
    }
    const [status, selectors] = await Promise.all([
      send('GetTrailStatusCommand', { Name: trailArn }),
      send('GetEventSelectorsCommand', { TrailName: trailArn })
    ]);
    if (status?.IsLogging !== true || status?.LatestDeliveryError || status?.LatestDeliveryErrorMessage) {
      return { valid: false, reason: 'CLOUDTRAIL_DELIVERY_NOT_HEALTHY' };
    }
    const dataCovered = advancedDataSelectorsCover(selectors?.AdvancedEventSelectors, auditBucketName) ||
      basicSelectorsCover(selectors?.EventSelectors, auditBucketName);
    if (!dataCovered) return { valid: false, reason: 'CLOUDTRAIL_S3_OBJECT_DATA_COVERAGE_MISSING' };
    const hasManagement = Array.isArray(selectors?.AdvancedEventSelectors)
      ? selectors.AdvancedEventSelectors.some(managementSelectorCovers)
      : Array.isArray(selectors?.EventSelectors) &&
        selectors.EventSelectors.some(selector =>
          selector?.IncludeManagementEvents === true && selector?.ReadWriteType !== 'ReadOnly');
    if (!hasManagement) return { valid: false, reason: 'CLOUDTRAIL_MANAGEMENT_WRITE_COVERAGE_MISSING' };
    const evidence = {
      trailArn,
      homeRegion,
      organizationTrail: true,
      multiRegion: true,
      logging: true,
      logFileValidationEnabled: true,
      auditBucketName,
      dataEvents: ['PutObject', 'DeleteObject', 'PutObjectLockRetention'],
      managementEvents: true,
      checkedAt: new Date().toISOString()
    };
    return {
      valid: true,
      ...evidence,
      coverageDigest: digest(Buffer.from(canonicalize(evidence), 'utf8'))
    };
  }

  return Object.freeze({
    providerId: 'aws-cloudtrail-organization-trail',
    environment,
    version: 'aws-sdk-v3-cloudtrail',
    async healthCheck() {
      try {
        const result = await verifyOrganizationCoverage();
        return { ok: result.valid === true };
      } catch {
        return { ok: false };
      }
    },
    verifyOrganizationCoverage
  });
}
