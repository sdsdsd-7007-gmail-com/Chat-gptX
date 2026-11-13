import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { createApprovalVerifier, canonicalApprovalPayload } from '../src/approval-verifier.mjs';

const now = Date.now();
const { privateKey, publicKey } = generateKeyPairSync('ed25519');

function payload(overrides = {}) {
  return {
    version: 1, approvalId: 'approval-0001', proposalId: 'proposal-0001',
    proposalFingerprint: 'a'.repeat(64), baseConfigVersion: 7,
    repository: 'owner/project', environment: 'staging',
    operation: 'config.update', scope: 'routing.confidenceThreshold',
    reviewerSubject: 'reviewer:42', issuedAt: new Date(now - 60_000).toISOString(),
    expiresAt: new Date(now + 300_000).toISOString(), keyId: 'key-2026-01', ...overrides
  };
}
function envelope(p = payload(), key = privateKey) {
  return { payload: p, signature: sign(null, Buffer.from(canonicalApprovalPayload(p)), key).toString('base64url') };
}
function adapters(overrides = {}) {
  const consumed = new Set(), events = [], calls = [];
  return {
    events, calls,
    clock: { now: () => Date.now() },
    keyRegistry: { getKey: async () => ({ publicKey, algorithm: 'Ed25519', revoked: false, subject: 'reviewer:42' }) },
    proposalStore: { getProposal: async (proposalId) => ({
      proposalId, fingerprint: 'a'.repeat(64), baseConfigVersion: 7,
      repository: 'owner/project', environment: 'staging',
      operation: 'config.update', scope: 'routing.confidenceThreshold',
      requestedBy: 'requester:17'
    }) },
    identityProvider: { resolveSubject: async (subject) => ({ subject, active: true }) },
    policy: { authorize: async () => true },
    approvalStore: { consumeOnce: async ({ approvalId }) => {
      if (consumed.has(approvalId)) return false;
      consumed.add(approvalId); return true;
    } },
    audit: { append: async (event) => { events.push(event); } },
    applyUpdate: async (p, context) => { calls.push({ p, context }); return { version: p.baseConfigVersion + 1 }; },
    ...overrides
  };
}

test('snapshots the signed payload before awaited adapters can mutate the caller-owned object', async () => {
  const signed = envelope();
  const originalPayload = signed.payload;
  const deps = adapters({
    keyRegistry: { getKey: async () => {
      originalPayload.scope = 'production.unapprovedScope';
      originalPayload.approvalId = 'approval-mutated';
      return { publicKey, algorithm: 'Ed25519', revoked: false, subject: 'reviewer:42' };
    } }
  });
  const result = await createApprovalVerifier(deps)(signed);
  assert.equal(result.approvalId, 'approval-0001');
  assert.equal(deps.calls.length, 1);
  assert.equal(deps.calls[0].p.scope, 'routing.confidenceThreshold');
  assert.equal(deps.calls[0].context.idempotencyKey, 'approval-0001');
});

test('rechecks approval expiry immediately before the writer call', async () => {
  let clockCalls = 0;
  let writerCalled = false;
  const deps = adapters({
    clock: { now: () => (++clockCalls === 1 ? now : now + 500_000) },
    applyUpdate: async () => { writerCalled = true; return { version: 8 }; }
  });
  await assert.rejects(createApprovalVerifier(deps)(envelope()), /expired/);
  assert.equal(writerCalled, false);
  assert.equal(clockCalls, 2);
});

test('executes only after signature, identity, policy, consume-once and write-ahead audit gates', async () => {
  const deps = adapters();
  const result = await createApprovalVerifier(deps)(envelope());
  assert.equal(result.approved, true);
  assert.equal(result.result.version, 8);
  assert.equal(deps.calls.length, 1);
  assert.equal(deps.calls[0].context.idempotencyKey, 'approval-0001');
  assert.equal(deps.events[0].event, 'approval.execution_authorized');
  assert.equal(deps.events[1].event, 'approval.execution_succeeded');
});

test('rejects a non-Ed25519 key even when the trusted registry labels it Ed25519', async () => {
  const { publicKey: rsaPublicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const deps = adapters({
    keyRegistry: { getKey: async () => ({ publicKey: rsaPublicKey, algorithm: 'Ed25519', revoked: false }) }
  });
  await assert.rejects(createApprovalVerifier(deps)(envelope()), /key must be Ed25519/);
  assert.equal(deps.calls.length, 0);
});

test('rejects a valid signing key registered to a different reviewer subject', async () => {
  const deps = adapters({
    keyRegistry: { getKey: async () => ({
      publicKey, algorithm: 'Ed25519', revoked: false, subject: 'reviewer:other'
    }) }
  });
  await assert.rejects(
    createApprovalVerifier(deps)(envelope()),
    /approval signing key is not registered to the reviewer subject/
  );
  assert.equal(deps.calls.length, 0);
  assert.equal(deps.events.length, 0);
});

test('requires the trusted clock adapter during initialization', () => {
  const deps = adapters();
  delete deps.clock;
  assert.throws(() => createApprovalVerifier(deps), /missing trusted adapter: clock/);
});

test('rejects a forged or modified signed payload without executing', async () => {
  const signed = envelope(); signed.payload.environment = 'production';
  const deps = adapters();
  await assert.rejects(createApprovalVerifier(deps)(signed), /signature verification failed/);
  assert.equal(deps.calls.length, 0);
});

test('rejects incomplete trusted adapters during verifier initialization', () => {
  assert.throws(() => createApprovalVerifier({}), /missing trusted adapter/);
  assert.throws(() => createApprovalVerifier({ clock: {}, keyRegistry: {}, proposalStore: {}, identityProvider: {}, policy: {}, approvalStore: {}, audit: {}, applyUpdate: () => {} }), /adapter contract is incomplete/);
});

test('request callers cannot override the verifier clock or supply alternate adapters', async () => {
  const p = payload({ issuedAt: new Date(now - 600_000).toISOString(), expiresAt: new Date(now - 60_000).toISOString() });
  const deps = adapters();
  const verifyRequest = createApprovalVerifier(deps);
  deps.clock.now = () => now - 1_000_000;
  await assert.rejects(
    verifyRequest(envelope(p), { now: now - 1_000_000, approvalStore: { consumeOnce: async () => true } }),
    /expired/
  );
  assert.equal(deps.calls.length, 0);
});

test('rejects expired approvals before consuming or executing', async () => {
  const p = payload({ issuedAt: new Date(now - 600_000).toISOString(), expiresAt: new Date(now - 60_000).toISOString() });
  const deps = adapters();
  await assert.rejects(createApprovalVerifier(deps)(envelope(p)), /expired/);
  assert.equal(deps.calls.length, 0);
});

test('rejects inactive reviewer identity and never executes', async () => {
  const deps = adapters({ identityProvider: { resolveSubject: async (subject) => ({ subject, active: false }) } });
  await assert.rejects(createApprovalVerifier(deps)(envelope()), /inactive/);
  assert.equal(deps.calls.length, 0);
});

test('rejects unauthorized reviewer and never consumes approval', async () => {
  let consumed = false;
  const deps = adapters({
    policy: { authorize: async () => false },
    approvalStore: { consumeOnce: async () => { consumed = true; return true; } }
  });
  await assert.rejects(createApprovalVerifier(deps)(envelope()), /not authorized/);
  assert.equal(consumed, false);
  assert.equal(deps.calls.length, 0);
});

test('rejects an approval that does not match the immutable stored proposal', async () => {
  const deps = adapters({
    proposalStore: { getProposal: async (proposalId) => ({
      proposalId, fingerprint: 'b'.repeat(64), baseConfigVersion: 7,
      repository: 'owner/project', environment: 'staging',
      operation: 'config.update', scope: 'routing.confidenceThreshold',
      requestedBy: 'requester:17'
    }) }
  });
  await assert.rejects(createApprovalVerifier(deps)(envelope()), /does not match the immutable stored proposal/);
  assert.equal(deps.calls.length, 0);
});

test('rejects requester self-approval', async () => {
  const deps = adapters({
    proposalStore: { getProposal: async (proposalId) => ({
      proposalId, fingerprint: 'a'.repeat(64), baseConfigVersion: 7,
      repository: 'owner/project', environment: 'staging',
      operation: 'config.update', scope: 'routing.confidenceThreshold',
      requestedBy: 'reviewer:42'
    }) }
  });
  await assert.rejects(createApprovalVerifier(deps)(envelope()), /must be different/);
  assert.equal(deps.calls.length, 0);
});

test('rejects revoked signing keys', async () => {
  const deps = adapters({ keyRegistry: { getKey: async () => ({ publicKey, algorithm: 'Ed25519', revoked: true }) } });
  await assert.rejects(createApprovalVerifier(deps)(envelope()), /unknown, revoked, or unsupported/);
  assert.equal(deps.calls.length, 0);
});

test('rejects approvals issued in the future', async () => {
  const p = payload({ issuedAt: new Date(now + 600_000).toISOString(), expiresAt: new Date(now + 840_000).toISOString() });
  const deps = adapters();
  await assert.rejects(createApprovalVerifier(deps)(envelope(p)), /future/);
  assert.equal(deps.calls.length, 0);
});

test('concurrent duplicate submissions result in only one execution with an atomic store', async () => {
  const deps = adapters();
  const results = await Promise.allSettled([
    createApprovalVerifier(deps)(envelope()),
    createApprovalVerifier(deps)(envelope())
  ]);
  assert.equal(results.filter((item) => item.status === 'fulfilled').length, 1);
  assert.equal(results.filter((item) => item.status === 'rejected').length, 1);
  assert.equal(deps.calls.length, 1);
});

test('rejects replayed approval IDs', async () => {
  const deps = adapters();
  await createApprovalVerifier(deps)(envelope());
  await assert.rejects(createApprovalVerifier(deps)(envelope()), /already been consumed/);
  assert.equal(deps.calls.length, 1);
});

test('fails closed when write-ahead audit is unavailable', async () => {
  const deps = adapters({ audit: { append: async () => { throw new Error('audit unavailable'); } } });
  await assert.rejects(createApprovalVerifier(deps)(envelope()), /audit unavailable/);
  assert.equal(deps.calls.length, 0);
});

test('rejects unexpected outer envelope fields', async () => {
  const signed = envelope();
  signed.untrustedFlag = true;
  const deps = adapters();
  await assert.rejects(createApprovalVerifier(deps)(signed), /signed approval envelope is required/);
  assert.equal(deps.calls.length, 0);
});

test('records execution failure and never reports success when writer rejects', async () => {
  let called = false;
  const deps = adapters({ applyUpdate: async () => { called = true; throw new Error('writer unavailable'); } });
  await assert.rejects(createApprovalVerifier(deps)(envelope()), /writer unavailable/);
  assert.equal(called, true);
  assert.equal(deps.events.at(-1).event, 'approval.execution_failed');
});

test('does not emit a false failure event if success-audit append fails after a successful write', async () => {
  const events = [];
  let count = 0;
  let writerCalled = false;
  const deps = adapters({
    applyUpdate: async () => { writerCalled = true; return { version: 8 }; },
    audit: { append: async (event) => {
      count += 1;
      if (count === 2) throw new Error('success audit unavailable');
      events.push(event);
    } }
  });
  await assert.rejects(createApprovalVerifier(deps)(envelope()), /success audit unavailable/);
  assert.equal(writerCalled, true);
  assert.equal(events[0].event, 'approval.execution_authorized');
  assert.equal(events.some((event) => event.event === 'approval.execution_failed'), false);
});

test('rejects unsupported payload fields and envelope versions', async () => {
  const deps = adapters();
  assert.throws(() => canonicalApprovalPayload(payload({ injected: true })), /unsupported fields/);
  await assert.rejects(createApprovalVerifier(deps)(envelope(payload({ version: 2 }))), /unsupported approval envelope version/);
  assert.equal(deps.calls.length, 0);
});
