import test from 'node:test';
import assert from 'node:assert/strict';
import { createAcceptanceRecord, publishApprovalAcceptance, retryPendingAcceptance, reconcileAcceptanceEvidence, createApprovalAcceptanceCoordinator } from '../src/sin/approval-acceptance-ledger.mjs';

const retentionPolicy = Object.freeze({
  approved: true,
  policyId: 'SIN-STAGING-RETENTION-2026-01',
  nonceRetentionMs: 365 * 24 * 60 * 60 * 1000,
  maxOutboxLifetimeMs: 30 * 24 * 60 * 60 * 1000,
  maxClockSkewMs: 5 * 60 * 1000,
  maxFailoverUncertaintyMs: 2 * 24 * 60 * 60 * 1000,
  safetyMarginMs: 24 * 60 * 60 * 1000
});

const input = (overrides = {}) => ({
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
function createStores({ crashBeforeAppend = false, crashBeforeMark = false, crashAfterMarkResponse = false } = {}) {
  const records = new Map();
  const ledger = new Map();
  const consumedIssuerNonces = new Set();
  let crashAppend = crashBeforeAppend;
  let crashMark = crashBeforeMark;
  let loseMarkResponse = crashAfterMarkResponse;
  let fenced = false;
  const activeEpoch = 4;
  let ttlSuspended = false;
  const nonceOutboxStore = {
    async transactAcceptance(record, options) {
      if (options.atomic !== true || options.writerEpoch !== record.writerEpoch || options.writerEpoch !== activeEpoch || fenced) return { accepted: false };
      const issuerNonce = record.authenticatedIssuerId + ':' + record.nonce;
      if (records.has(record.acceptanceId) || consumedIssuerNonces.has(issuerNonce)) return { accepted: false };
      consumedIssuerNonces.add(issuerNonce);
      records.set(record.acceptanceId, {
        record,
        status: 'PENDING',
        retentionPolicyId: options.retentionPolicyId,
        requiredRetainUntil: options.requiredRetainUntil
      });
      return {
        accepted: true,
        acceptanceId: record.acceptanceId,
        retentionPolicyId: options.retentionPolicyId,
        requiredRetainUntil: options.requiredRetainUntil
      };
    },
    async getAcceptanceOutbox({ acceptanceId, consistent }) {
      assert.equal(consistent, true);
      const row = records.get(acceptanceId);
      return row ? { ...row } : null;
    },
    async markLedgerCommitted({ acceptanceId, eventDigest, objectVersionId, writerEpoch, retentionPolicyId, requiredRetainUntil }) {
      if (crashMark) { crashMark = false; throw new Error('simulated crash after WORM append'); }
      const row = records.get(acceptanceId);
      if (!row || row.status !== 'PENDING' || writerEpoch !== row.record.writerEpoch ||
          writerEpoch !== activeEpoch || fenced || row.retentionPolicyId !== retentionPolicyId ||
          row.requiredRetainUntil !== requiredRetainUntil) return { committed: false };
      row.status = 'LEDGER_COMMITTED';
      row.eventDigest = eventDigest;
      row.objectVersionId = objectVersionId;
      if (loseMarkResponse) {
        loseMarkResponse = false;
        throw new Error('simulated lost commit response');
      }
      return { committed: true, acceptanceId, objectVersionId };
    },
    async fenceAndDrainWriter({ expectedWriterEpoch }) {
      fenced = expectedWriterEpoch === activeEpoch;
      return {
        fenced,
        writerEpoch: activeEpoch,
        publishersDrained: fenced,
        retryWorkersDrained: fenced,
        commitTransitionsBlocked: fenced,
        pendingOutboxCount: 0,
        barrierEvidence: fenced ? {
          barrierId: 'barrier-staging-001',
          writerEpoch: activeEpoch,
          recordedAt: '2026-11-04T10:00:00.000Z',
          actorId: 'staging-operator-1'
        } : null
      };
    },
    async suspendTtlCleanup() {
      ttlSuspended = true;
      return { suspended: true, evidence: {
        barrierId: 'ttl-barrier-staging-001', actorId: 'staging-operator-1',
        recordedAt: '2026-11-04T10:00:00.000Z'
      } };
    },
    async listAcceptanceRecords({ consistent }) {
      assert.equal(consistent, true);
      assert.equal(ttlSuspended, true);
      return [...records.values()].map(row => ({
        record: row.record,
        status: row.status,
        objectVersionId: row.objectVersionId,
        eventDigest: row.eventDigest,
        retentionPolicyId: row.retentionPolicyId,
        requiredRetainUntil: row.requiredRetainUntil
      }));
    }
  };
  const wormAudit = {
    async appendOrGet({ acceptanceId, eventDigest, event }) {
      if (crashAppend) { crashAppend = false; throw new Error('simulated crash before WORM append'); }
      const prior = ledger.get(acceptanceId);
      if (prior && prior.eventDigest !== eventDigest) throw new Error('idempotency digest conflict');
      if (!prior) ledger.set(acceptanceId, {
        acceptanceId,
        requestDigest: event.requestDigest,
        retentionPolicyId: event.retentionPolicyId,
        requiredRetainUntil: event.requiredRetainUntil,
        eventDigest,
        record: event.record,
        objectVersionId: 'worm-version-' + acceptanceId.slice(0, 12)
      });
      const stored = ledger.get(acceptanceId);
      return { accepted: true, acceptanceId, eventDigest: stored.eventDigest, objectVersionId: stored.objectVersionId };
    },
    async verifyRetention({ objectVersionId }) {
      const exists = [...ledger.values()].some(event => event.objectVersionId === objectVersionId);
      return exists ? { valid: true, objectVersionId, mode: 'COMPLIANCE', retainUntil: '2035-01-01T00:00:00.000Z' } : { valid: false };
    },
    async listAcceptanceEvents() { return [...ledger.values()]; }
  };
  const trustedClock = { now: async () => '2026-11-04T10:00:00.000Z' };
  return { nonceOutboxStore, wormAudit, records, ledger, trustedClock };
}

test('acceptance binds authenticated issuer, nonce, complete request digest and writer epoch', () => {
  const a = createAcceptanceRecord(input());
  const b = createAcceptanceRecord(input({ nonce: 'nonce-unique-002' }));
  const c = createAcceptanceRecord(input({ writerEpoch: 5 }));
  assert.equal(a.valid, true);
  assert.equal(a.record.authenticatedIssuerId, 'approver-7');
  assert.equal(a.record.nonce, 'nonce-unique-001');
  assert.match(a.record.requestDigest, /^[a-f0-9]{64}$/);
  assert.notEqual(a.record.acceptanceId, b.record.acceptanceId);
  assert.notEqual(a.record.acceptanceId, c.record.acceptanceId);
  assert.equal(createAcceptanceRecord(input({ writerEpoch: 0 })).valid, false);
});

test('approval is valid only after atomic nonce+outbox, WORM append and exact-version Compliance retention', async () => {
  const built = createAcceptanceRecord(input());
  const stores = createStores();
  const result = await publishApprovalAcceptance({ record: built.record, ...stores, retentionPolicy });
  assert.equal(result.valid, true);
  assert.equal(result.ledgerCommitted, true);
  assert.equal(result.retentionVerified, true);
  assert.equal(stores.records.get(built.record.acceptanceId).status, 'LEDGER_COMMITTED');
});

test('crash after atomic nonce+outbox transaction leaves pending record and retry completes it', async () => {
  const built = createAcceptanceRecord(input());
  const stores = createStores({ crashBeforeAppend: true });
  const first = await publishApprovalAcceptance({ record: built.record, ...stores, retentionPolicy });
  assert.equal(first.valid, false);
  assert.equal(first.reason, 'ACCEPTANCE_PUBLICATION_PENDING_RETRY');
  assert.equal(stores.records.get(built.record.acceptanceId).status, 'PENDING');
  const retry = await retryPendingAcceptance({ record: built.record, ...stores, retentionPolicy });
  assert.equal(retry.valid, true);
});

test('crash after WORM append before outbox mark retries idempotently against the same object version', async () => {
  const built = createAcceptanceRecord(input());
  const stores = createStores({ crashBeforeMark: true });
  const first = await publishApprovalAcceptance({ record: built.record, ...stores, retentionPolicy });
  assert.equal(first.valid, false);
  assert.equal(stores.ledger.size, 1);
  const firstVersion = [...stores.ledger.values()][0].objectVersionId;
  const retry = await retryPendingAcceptance({ record: built.record, ...stores, retentionPolicy });
  assert.equal(retry.valid, true);
  assert.equal(retry.objectVersionId, firstVersion);
  assert.equal(stores.ledger.size, 1);
});

test('missing or incorrect exact-version retention blocks approval finality', async () => {
  const built = createAcceptanceRecord(input());
  const stores = createStores();
  stores.wormAudit.verifyRetention = async ({ objectVersionId }) => ({ valid: true, objectVersionId: objectVersionId + '-other', mode: 'COMPLIANCE', retainUntil: '2035-01-01T00:00:00.000Z' });
  const result = await publishApprovalAcceptance({ record: built.record, ...stores, retentionPolicy });
  assert.equal(result.valid, false);
  assert.equal(result.reason, 'WORM_EXACT_VERSION_RETENTION_NOT_VERIFIED');
});

test('reconciliation detects complete matching evidence and emits deterministic manifest digest', async () => {
  const built = createAcceptanceRecord(input());
  const stores = createStores();
  assert.equal((await publishApprovalAcceptance({ record: built.record, ...stores, retentionPolicy })).valid, true);
  const result = await reconcileAcceptanceEvidence({ ...stores, expectedWriterEpoch: 4, retentionPolicy });
  assert.equal(result.valid, true, JSON.stringify(result));
  assert.equal(result.reconciled, true);
  assert.equal(result.privilegedApprovalsMayResume, false);
  assert.match(result.manifestDigest, /^[a-f0-9]{64}$/);
});

test('reconciliation fails closed for missing, extra, duplicate, pending and mismatched ledger evidence', async () => {
  const built = createAcceptanceRecord(input());
  const stores = createStores();
  await publishApprovalAcceptance({ record: built.record, ...stores, retentionPolicy });
  const original = stores.wormAudit.listAcceptanceEvents;
  stores.wormAudit.listAcceptanceEvents = async () => [];
  assert.equal((await reconcileAcceptanceEvidence({ ...stores, expectedWriterEpoch: 4, retentionPolicy })).reason, 'ACCEPTANCE_LEDGER_MISSING_OR_MISMATCHED');
  stores.wormAudit.listAcceptanceEvents = async () => [...await original(), { ...[...stores.ledger.values()][0], acceptanceId: 'extra-event-id' }];
  assert.equal((await reconcileAcceptanceEvidence({ ...stores, expectedWriterEpoch: 4, retentionPolicy })).reason, 'LEDGER_HAS_EXTRA_ACCEPTANCE_EVENTS');
  stores.wormAudit.listAcceptanceEvents = async () => [...await original(), ...await original()];
  assert.equal((await reconcileAcceptanceEvidence({ ...stores, expectedWriterEpoch: 4, retentionPolicy })).reason, 'LEDGER_DUPLICATE_OR_INVALID_ACCEPTANCE_ID');
});

test('reconciliation blocks pending outbox and stale writer epoch', async () => {
  const built = createAcceptanceRecord(input());
  const stores = createStores({ crashBeforeAppend: true });
  await publishApprovalAcceptance({ record: built.record, ...stores, retentionPolicy });
  assert.equal((await reconcileAcceptanceEvidence({ ...stores, expectedWriterEpoch: 4, retentionPolicy })).reason, 'AUTHORITATIVE_ACCEPTANCE_PENDING_OR_STALE_EPOCH');
  assert.equal((await reconcileAcceptanceEvidence({ ...stores, expectedWriterEpoch: 5, retentionPolicy })).reason, 'WRITER_FENCE_NOT_CONFIRMED');
});

test('reconciliation independently re-verifies retention for every exact WORM object version', async () => {
  const built = createAcceptanceRecord(input());
  const stores = createStores();
  await publishApprovalAcceptance({ record: built.record, ...stores, retentionPolicy });
  stores.wormAudit.verifyRetention = async ({ objectVersionId }) => ({
    valid: true, objectVersionId: objectVersionId + '-wrong-version',
    mode: 'COMPLIANCE', retainUntil: '2035-01-01T00:00:00.000Z'
  });
  const result = await reconcileAcceptanceEvidence({ ...stores, expectedWriterEpoch: 4, retentionPolicy });
  assert.equal(result.valid, false);
  assert.equal(result.reason, 'RECONCILIATION_WORM_RETENTION_UNVERIFIED');
});


test('concurrent retries allow only one PENDING-to-LEDGER_COMMITTED transition', async () => {
  const built = createAcceptanceRecord(input());
  const stores = createStores({ crashBeforeAppend: true });
  await publishApprovalAcceptance({ record: built.record, ...stores, retentionPolicy });
  const [first, second] = await Promise.all([
    retryPendingAcceptance({ record: built.record, ...stores, retentionPolicy }),
    retryPendingAcceptance({ record: built.record, ...stores, retentionPolicy })
  ]);
  assert.equal([first, second].filter(result => result.valid === true).length, 1);
  assert.equal(stores.records.get(built.record.acceptanceId).status, 'LEDGER_COMMITTED');
});

test('acceptance rejects altered requestDigest and extra record fields', async () => {
  const built = createAcceptanceRecord(input());
  const stores = createStores();
  const badDigest = { ...built.record, requestDigest: '0'.repeat(64) };
  const extraField = { ...built.record, unbound: 'must-not-be-accepted' };
  assert.equal((await publishApprovalAcceptance({ record: badDigest, ...stores, retentionPolicy })).reason, 'ACCEPTANCE_RECORD_TAMPERED');
  assert.equal((await publishApprovalAcceptance({ record: extraField, ...stores, retentionPolicy })).reason, 'ACCEPTANCE_RECORD_TAMPERED');
  assert.equal(stores.records.size, 0);
});

test('reconciliation rejects an authoritative row claiming an epoch newer than the fenced epoch', async () => {
  const built = createAcceptanceRecord(input());
  const stores = createStores();
  await publishApprovalAcceptance({ record: built.record, ...stores, retentionPolicy });
  const row = stores.records.get(built.record.acceptanceId);
  row.record = createAcceptanceRecord(input({ writerEpoch: 5 })).record;
  const result = await reconcileAcceptanceEvidence({ ...stores, expectedWriterEpoch: 4, retentionPolicy });
  assert.equal(result.reason, 'AUTHORITATIVE_ACCEPTANCE_PENDING_OR_STALE_EPOCH');
});

test('reconciliation hashes the stored WORM payload rather than trusting eventDigest alone', async () => {
  const built = createAcceptanceRecord(input());
  const stores = createStores();
  await publishApprovalAcceptance({ record: built.record, ...stores, retentionPolicy });
  const original = stores.wormAudit.listAcceptanceEvents;
  stores.wormAudit.listAcceptanceEvents = async () => {
    const events = await original();
    return events.map(event => ({ ...event, record: { ...event.record, action: 'FORGED_ACTION' } }));
  };
  const result = await reconcileAcceptanceEvidence({ ...stores, expectedWriterEpoch: 4, retentionPolicy });
  assert.equal(result.reason, 'ACCEPTANCE_LEDGER_MISSING_OR_MISMATCHED');
});


test('atomic transaction rejects reuse of issuer-scoped nonce across changed request context', async () => {
  const stores = createStores();
  const firstRecord = createAcceptanceRecord(input()).record;
  const changedContext = createAcceptanceRecord(input({ action: 'ROTATE_KEY', resourceId: 'key-43' })).record;
  const first = await publishApprovalAcceptance({ record: firstRecord, ...stores, retentionPolicy });
  const second = await publishApprovalAcceptance({ record: changedContext, ...stores, retentionPolicy });
  assert.equal(first.valid, true);
  assert.equal(second.valid, false);
  assert.equal(second.reason, 'ATOMIC_NONCE_OUTBOX_TRANSACTION_REJECTED');
});

test('coordinator derives writer epoch from trusted server-side writer control', async () => {
  const stores = createStores();
  stores.nonceOutboxStore.getCurrentWriterEpoch = async ({ consistent }) => {
    assert.equal(consistent, true);
    return { trusted: true, writerEpoch: 4 };
  };
  const coordinator = createApprovalAcceptanceCoordinator({ ...stores, retentionPolicy });
  const result = await coordinator.acceptApproval({
    authenticatedIssuerId: 'approver-7', tenantId: 'tenant-1', subjectId: 'subject-9',
    action: 'RECOVER_KEY', resourceId: 'key-42', audience: 'sin-recovery',
    nonce: 'nonce-coordinator-1', issuedAt: '2026-11-04T10:00:00.000Z',
    expiresAt: '2026-11-04T10:05:00.000Z', attestationDigest: 'a'.repeat(64),
    writerEpoch: 999
  });
  assert.equal(result.valid, true);
  assert.equal([...stores.records.values()][0].record.writerEpoch, 4);
});


test('publication fails closed without an independently approved retention policy', async () => {
  const built = createAcceptanceRecord(input());
  const stores = createStores();
  const result = await publishApprovalAcceptance({ record: built.record, ...stores });
  assert.equal(result.valid, false);
  assert.equal(result.reason, 'APPROVED_RETENTION_POLICY_REQUIRED');
  assert.equal(stores.records.size, 0);
});

test('publication rejects Compliance retention shorter than the approved computed horizon', async () => {
  const built = createAcceptanceRecord(input());
  const stores = createStores();
  stores.wormAudit.verifyRetention = async ({ objectVersionId }) => ({
    valid: true, objectVersionId, mode: 'COMPLIANCE',
    retainUntil: '2026-12-01T00:00:00.000Z'
  });
  const result = await publishApprovalAcceptance({ record: built.record, ...stores, retentionPolicy });
  assert.equal(result.valid, false);
  assert.equal(result.reason, 'WORM_EXACT_VERSION_RETENTION_NOT_VERIFIED');
});

test('retention policy rejects unapproved, missing and unsafe duration configuration', async () => {
  const built = createAcceptanceRecord(input());
  const stores = createStores();
  const variants = [
    { ...retentionPolicy, approved: false },
    { ...retentionPolicy, maxClockSkewMs: -1 },
    { ...retentionPolicy, maxFailoverUncertaintyMs: Number.MAX_SAFE_INTEGER }
  ];
  for (const policy of variants) {
    const result = await publishApprovalAcceptance({ record: built.record, ...stores, retentionPolicy: policy });
    assert.equal(result.valid, false);
    assert.equal(result.reason, 'APPROVED_RETENTION_POLICY_REQUIRED');
  }
});


test('concurrent changed-context redemption of one issuer-scoped nonce succeeds exactly once', async () => {
  const stores = createStores();
  const first = createAcceptanceRecord(input()).record;
  const second = createAcceptanceRecord(input({ action: 'ROTATE_KEY', resourceId: 'key-43' })).record;
  const results = await Promise.all([
    publishApprovalAcceptance({ record: first, ...stores, retentionPolicy }),
    publishApprovalAcceptance({ record: second, ...stores, retentionPolicy })
  ]);
  assert.equal(results.filter(result => result.valid).length, 1);
  assert.equal(results.filter(result => result.reason === 'ATOMIC_NONCE_OUTBOX_TRANSACTION_REJECTED').length, 1);
  assert.equal(stores.records.size, 1);
});

test('atomic transaction rejects a stale writer epoch before nonce or outbox persistence', async () => {
  const stores = createStores();
  const stale = createAcceptanceRecord(input({ writerEpoch: 3 })).record;
  const result = await publishApprovalAcceptance({ record: stale, ...stores, retentionPolicy });
  assert.equal(result.valid, false);
  assert.equal(result.reason, 'ATOMIC_NONCE_OUTBOX_TRANSACTION_REJECTED');
  assert.equal(stores.records.size, 0);
});

test('reconciliation rejects altered enumerated WORM record content despite matching digest metadata', async () => {
  const built = createAcceptanceRecord(input());
  const stores = createStores();
  assert.equal((await publishApprovalAcceptance({ record: built.record, ...stores, retentionPolicy })).valid, true);
  const originalList = stores.wormAudit.listAcceptanceEvents;
  stores.wormAudit.listAcceptanceEvents = async () => {
    const events = await originalList();
    return events.map(event => ({ ...event, record: { ...event.record, resourceId: 'tampered-key' } }));
  };
  const result = await reconcileAcceptanceEvidence({ ...stores, expectedWriterEpoch: 4, retentionPolicy });
  assert.equal(result.valid, false);
  assert.equal(result.reason, 'ACCEPTANCE_LEDGER_MISSING_OR_MISMATCHED');
});

test('reconciliation rejects a WORM version different from the committed outbox version', async () => {
  const built = createAcceptanceRecord(input());
  const stores = createStores();
  assert.equal((await publishApprovalAcceptance({ record: built.record, ...stores, retentionPolicy })).valid, true);
  stores.records.get(built.record.acceptanceId).objectVersionId = 'uncommitted-version';
  const result = await reconcileAcceptanceEvidence({ ...stores, expectedWriterEpoch: 4, retentionPolicy });
  assert.equal(result.valid, false);
  assert.equal(result.reason, 'ACCEPTANCE_LEDGER_MISSING_OR_MISMATCHED');
});


test('publication and reconciliation fail closed when trusted time is unavailable', async () => {
  const built = createAcceptanceRecord(input());
  const stores = createStores();
  const withoutClock = { ...stores, trustedClock: undefined };
  const publish = await publishApprovalAcceptance({ record: built.record, ...withoutClock, retentionPolicy });
  assert.equal(publish.reason, 'TRUSTED_CLOCK_UNAVAILABLE');
  assert.equal(stores.records.size, 0);
  const reconcile = await reconcileAcceptanceEvidence({ ...withoutClock, expectedWriterEpoch: 4, retentionPolicy });
  assert.equal(reconcile.reason, 'TRUSTED_CLOCK_UNAVAILABLE');
});

test('retry fails closed when trusted time is unavailable', async () => {
  const built = createAcceptanceRecord(input());
  const stores = createStores({ crashBeforeAppend: true });
  await publishApprovalAcceptance({ record: built.record, ...stores, retentionPolicy });
  const retry = await retryPendingAcceptance({ record: built.record, ...stores, trustedClock: undefined, retentionPolicy });
  assert.equal(retry.reason, 'TRUSTED_CLOCK_UNAVAILABLE');
});


test('retry logs the failing phase and acceptance identity', async () => {
  const built = createAcceptanceRecord(input());
  const stores = createStores({ crashBeforeAppend: true });
  await publishApprovalAcceptance({ record: built.record, ...stores, retentionPolicy });
  const logs = [];
  const wormAudit = {
    ...stores.wormAudit,
    appendOrGet: async () => { throw new Error('simulated WORM outage'); }
  };
  const result = await retryPendingAcceptance({
    record: built.record, nonceOutboxStore: stores.nonceOutboxStore, wormAudit,
    retentionPolicy, trustedClock: stores.trustedClock,
    logger: { error: (message, metadata) => logs.push({ message, metadata }) }
  });
  assert.equal(result.valid, false);
  assert.equal(result.phase, 'WORM_APPEND');
  assert.equal(result.acceptanceId, built.record.acceptanceId);
  assert.equal(logs.length, 1);
  assert.equal(logs[0].metadata.phase, 'WORM_APPEND');
  assert.equal(logs[0].metadata.acceptanceId, built.record.acceptanceId);
});

test('retry confirms an already committed outbox row after the commit response is lost', async () => {
  const built = createAcceptanceRecord(input());
  const stores = createStores({ crashAfterMarkResponse: true });
  const first = await publishApprovalAcceptance({ record: built.record, ...stores, retentionPolicy });
  assert.equal(first.valid, false);
  assert.equal(first.reason, 'ACCEPTANCE_PUBLICATION_PENDING_RETRY');
  assert.equal(stores.records.get(built.record.acceptanceId).status, 'LEDGER_COMMITTED');
  const retry = await retryPendingAcceptance({ record: built.record, ...stores, retentionPolicy });
  assert.equal(retry.valid, true);
  assert.equal(retry.ledgerCommitted, true);
  assert.equal(retry.retried, true);
});


test('two concurrent retries can commit a pending outbox row exactly once', async () => {
  const built = createAcceptanceRecord(input());
  const stores = createStores({ crashBeforeAppend: true });
  const first = await publishApprovalAcceptance({ record: built.record, ...stores, retentionPolicy });
  assert.equal(first.reason, 'ACCEPTANCE_PUBLICATION_PENDING_RETRY');
  const results = await Promise.all([
    retryPendingAcceptance({ record: built.record, ...stores, retentionPolicy }),
    retryPendingAcceptance({ record: built.record, ...stores, retentionPolicy })
  ]);
  assert.equal(results.filter(result => result.valid === true).length, 1);
  assert.equal(stores.records.get(built.record.acceptanceId).status, 'LEDGER_COMMITTED');
});

test('retry refuses a retention-policy version change that could weaken the original horizon', async () => {
  const built = createAcceptanceRecord(input());
  const stores = createStores({ crashBeforeAppend: true });
  await publishApprovalAcceptance({ record: built.record, ...stores, retentionPolicy });
  const changedPolicy = { ...retentionPolicy, policyId: 'SIN-STAGING-RETENTION-2026-02', nonceRetentionMs: 1 };
  const result = await retryPendingAcceptance({ record: built.record, ...stores, retentionPolicy: changedPolicy });
  assert.equal(result.valid, false);
  assert.equal(result.reason, 'RETENTION_POLICY_VERSION_MISMATCH');
  assert.equal(stores.records.get(built.record.acceptanceId).status, 'PENDING');
});

test('publication re-reads trusted time after retention verification before final commit', async () => {
  const built = createAcceptanceRecord(input());
  const stores = createStores();
  let calls = 0;
  stores.trustedClock.now = async () => ++calls === 1
    ? '2026-11-04T10:00:00.000Z'
    : '2035-01-02T00:00:00.000Z';
  const result = await publishApprovalAcceptance({ record: built.record, ...stores, retentionPolicy });
  assert.equal(result.valid, false);
  assert.equal(result.reason, 'WORM_RETENTION_EXPIRED_AT_FINAL_CHECK');
  assert.equal(stores.records.get(built.record.acceptanceId).status, 'PENDING');
});

test('reconciliation fails closed when the publisher barrier lacks retry-worker drain evidence', async () => {
  const built = createAcceptanceRecord(input());
  const stores = createStores();
  await publishApprovalAcceptance({ record: built.record, ...stores, retentionPolicy });
  stores.nonceOutboxStore.fenceAndDrainWriter = async () => ({
    fenced: true,
    writerEpoch: 4,
    publishersDrained: true,
    retryWorkersDrained: false,
    commitTransitionsBlocked: true,
    barrierEvidence: { barrierId: 'barrier-staging-001', writerEpoch: 4,
      recordedAt: '2026-11-04T10:00:00.000Z', actorId: 'staging-operator-1' }
  });
  const result = await reconcileAcceptanceEvidence({ ...stores, expectedWriterEpoch: 4, retentionPolicy });
  assert.equal(result.valid, false);
  assert.equal(result.reason, 'WRITER_FENCE_NOT_CONFIRMED');
});


test('reconciliation refuses to fence while any pending outbox row remains', async () => {
  const built = createAcceptanceRecord(input());
  const stores = createStores();
  await publishApprovalAcceptance({ record: built.record, ...stores, retentionPolicy });
  stores.nonceOutboxStore.fenceAndDrainWriter = async () => ({
    fenced: true, writerEpoch: 4, publishersDrained: true, retryWorkersDrained: true,
    commitTransitionsBlocked: true, pendingOutboxCount: 1,
    barrierEvidence: { barrierId: 'barrier-staging-001', writerEpoch: 4,
      recordedAt: '2026-11-04T10:00:00.000Z', actorId: 'staging-operator-1' }
  });
  const result = await reconcileAcceptanceEvidence({ ...stores, expectedWriterEpoch: 4, retentionPolicy });
  assert.equal(result.valid, false);
  assert.equal(result.reason, 'WRITER_FENCE_NOT_CONFIRMED');
});

test('reconciliation rechecks every verified retention against the final trusted-clock reading', async () => {
  const built = createAcceptanceRecord(input());
  const stores = createStores();
  await publishApprovalAcceptance({ record: built.record, ...stores, retentionPolicy });
  let calls = 0;
  stores.trustedClock.now = async () => {
    calls += 1;
    return calls >= 3 ? '2036-01-01T00:00:00.000Z' : '2026-11-04T10:00:00.000Z';
  };
  const result = await reconcileAcceptanceEvidence({ ...stores, expectedWriterEpoch: 4, retentionPolicy });
  assert.equal(result.valid, false);
  assert.equal(result.reason, 'RECONCILIATION_FINAL_TRUSTED_TIME_CHECK_FAILED');
});
