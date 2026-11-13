import { createPublicKey, verify } from 'node:crypto';

const PAYLOAD_FIELDS = Object.freeze([
  'version', 'approvalId', 'proposalId', 'proposalFingerprint',
  'baseConfigVersion', 'repository', 'environment', 'operation',
  'scope', 'reviewerSubject', 'issuedAt', 'expiresAt', 'keyId'
]);
const SHA256_HEX = /^[a-f0-9]{64}$/;
const BASE64URL = /^[A-Za-z0-9_-]+$/;
const DEFAULT_MAX_TTL_MS = 15 * 60 * 1000;
const DEFAULT_CLOCK_SKEW_MS = 60 * 1000;

function record(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function requireString(value, name, max = 512) {
  if (typeof value !== 'string' || value.trim() === '' || value.trim() !== value || value.length > max) {
    throw new Error(`invalid approval field: ${name}`);
  }
}

function parseUtc(value, name) {
  requireString(value, name, 40);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(value)) {
    throw new Error(`invalid approval timestamp: ${name}`);
  }
  const ms = Date.parse(value);
  if (!Number.isFinite(ms) || new Date(ms).toISOString().replace('.000Z', 'Z') !== value.replace(/\.000Z$/, 'Z')) {
    throw new Error(`invalid approval timestamp: ${name}`);
  }
  return ms;
}

export function canonicalApprovalPayload(payload) {
  if (!record(payload)) throw new Error('approval payload must be an object');
  const keys = Object.keys(payload).sort();
  const expected = [...PAYLOAD_FIELDS].sort();
  if (keys.length !== expected.length || keys.some((key, index) => key !== expected[index])) {
    throw new Error('approval payload has missing or unsupported fields');
  }
  return JSON.stringify(Object.fromEntries(PAYLOAD_FIELDS.map((field) => [field, payload[field]])));
}

function validatePayload(payload, now, maxTtlMs, clockSkewMs) {
  canonicalApprovalPayload(payload);
  if (payload.version !== 1) throw new Error('unsupported approval envelope version');
  for (const field of ['approvalId', 'proposalId', 'repository', 'environment', 'operation', 'scope', 'reviewerSubject', 'keyId']) {
    requireString(payload[field], field);
  }
  if (typeof payload.proposalFingerprint !== 'string' || !SHA256_HEX.test(payload.proposalFingerprint)) {
    throw new Error('invalid proposal fingerprint');
  }
  if (!Number.isSafeInteger(payload.baseConfigVersion) || payload.baseConfigVersion < 1) {
    throw new Error('invalid base configuration version');
  }
  const issuedAt = parseUtc(payload.issuedAt, 'issuedAt');
  const expiresAt = parseUtc(payload.expiresAt, 'expiresAt');
  if (issuedAt > now + clockSkewMs) throw new Error('approval was issued in the future');
  if (expiresAt <= now - clockSkewMs) throw new Error('approval has expired');
  if (expiresAt <= issuedAt || expiresAt - issuedAt > maxTtlMs) throw new Error('approval lifetime is invalid');
}

function decodeSignature(signature) {
  requireString(signature, 'signature', 256);
  if (!BASE64URL.test(signature)) throw new Error('signature must be base64url encoded');
  const bytes = Buffer.from(signature, 'base64url');
  if (bytes.length !== 64 || bytes.toString('base64url') !== signature) {
    throw new Error('invalid Ed25519 signature encoding');
  }
  return bytes;
}

/**
 * Verify and execute one signed approval.
 * Adapters must be trusted, server-side and durable where specified.
 * approvalStore.consumeOnce MUST be atomic across concurrent callers/processes.
 * applyUpdate MUST be an idempotent server-side allowlisted operation.
 */
async function verifyAndExecute(envelope, adapters) {
  if (!record(envelope) || !record(envelope.payload) || Object.keys(envelope).sort().join(',') !== 'payload,signature') throw new Error('signed approval envelope is required');
  const { payload: callerPayload, signature } = envelope;
  // The signed payload contains only primitive schema fields. Snapshot it before
  // the first await so caller mutation cannot change what is later authorized,
  // consumed, audited or executed (TOCTOU protection).
  const payload = Object.freeze({ ...callerPayload });
  const now = adapters.clock.now();
  if (!Number.isFinite(now)) throw new Error('trusted clock returned an invalid timestamp');
  validatePayload(payload, now, DEFAULT_MAX_TTL_MS, DEFAULT_CLOCK_SKEW_MS);
  const signedBytes = Buffer.from(canonicalApprovalPayload(payload), 'utf8');
  const signatureBytes = decodeSignature(signature);

  const required = ['clock', 'keyRegistry', 'proposalStore', 'identityProvider', 'policy', 'approvalStore', 'audit', 'applyUpdate'];
  if (!record(adapters)) throw new Error('trusted adapters are required');
  for (const name of required) {
    if (adapters[name] === null || adapters[name] === undefined) throw new Error(`missing trusted adapter: ${name}`);
  }
  if (typeof adapters.keyRegistry.getKey !== 'function' ||
      typeof adapters.proposalStore.getProposal !== 'function' ||
      typeof adapters.identityProvider.resolveSubject !== 'function' ||
      typeof adapters.policy.authorize !== 'function' ||
      typeof adapters.approvalStore.consumeOnce !== 'function' ||
      typeof adapters.audit.append !== 'function' ||
      typeof adapters.applyUpdate !== 'function') throw new Error('trusted adapter contract is incomplete');

  const keyRecord = await adapters.keyRegistry.getKey(payload.keyId);
  if (!record(keyRecord) || keyRecord.algorithm !== 'Ed25519' || keyRecord.revoked !== false || !keyRecord.publicKey) {
    throw new Error('approval signing key is unknown, revoked, or unsupported');
  }
  const publicKey = keyRecord.publicKey?.type === 'public'
    ? keyRecord.publicKey
    : createPublicKey(keyRecord.publicKey);
  if (publicKey.asymmetricKeyType !== 'ed25519') throw new Error('approval key must be Ed25519');
  // The trusted key registry must bind each key to one authenticated subject.
  // Otherwise a valid key holder could sign an approval while naming another
  // active reviewer in the signed payload (reviewer/key-subject substitution).
  if (keyRecord.subject !== payload.reviewerSubject) {
    throw new Error('approval signing key is not registered to the reviewer subject');
  }
  if (!verify(null, signedBytes, publicKey, signatureBytes)) throw new Error('approval signature verification failed');

  const proposal = await adapters.proposalStore.getProposal(payload.proposalId);
  if (!record(proposal) ||
      proposal.proposalId !== payload.proposalId ||
      proposal.fingerprint !== payload.proposalFingerprint ||
      proposal.baseConfigVersion !== payload.baseConfigVersion ||
      proposal.repository !== payload.repository ||
      proposal.environment !== payload.environment ||
      proposal.operation !== payload.operation ||
      proposal.scope !== payload.scope) {
    throw new Error('approval does not match the immutable stored proposal');
  }
  if (typeof proposal.requestedBy !== 'string' || proposal.requestedBy === payload.reviewerSubject) {
    throw new Error('requester and reviewer must be different authenticated subjects');
  }

  const identity = await adapters.identityProvider.resolveSubject(payload.reviewerSubject);
  if (!record(identity) || identity.active !== true || identity.subject !== payload.reviewerSubject) {
    throw new Error('reviewer identity is inactive or does not match the signed subject');
  }
  if (await adapters.policy.authorize(identity, payload) !== true) {
    throw new Error('reviewer is not authorized for this operation and scope');
  }

  const consumed = await adapters.approvalStore.consumeOnce({
    approvalId: payload.approvalId,
    proposalFingerprint: payload.proposalFingerprint,
    expiresAt: payload.expiresAt
  });
  if (consumed !== true) throw new Error('approval has already been consumed or could not be reserved');

  await adapters.audit.append({
    event: 'approval.execution_authorized',
    approvalId: payload.approvalId,
    proposalId: payload.proposalId,
    proposalFingerprint: payload.proposalFingerprint,
    reviewerSubject: payload.reviewerSubject,
    keyId: payload.keyId,
    repository: payload.repository,
    environment: payload.environment,
    operation: payload.operation,
    scope: payload.scope,
    recordedAt: new Date(now).toISOString()
  });

  let result;
  try {
    // Re-check trusted time immediately before the irreversible writer call.
    // This prevents a slow key/identity/policy/audit adapter from carrying an
    // otherwise valid approval beyond its validity window.
    const executionNow = adapters.clock.now();
    if (!Number.isFinite(executionNow)) throw new Error('trusted clock returned an invalid timestamp');
    validatePayload(payload, executionNow, DEFAULT_MAX_TTL_MS, DEFAULT_CLOCK_SKEW_MS);
    result = await adapters.applyUpdate(payload, { idempotencyKey: payload.approvalId });
  } catch (error) {
    try {
      await adapters.audit.append({
        event: 'approval.execution_failed',
        approvalId: payload.approvalId,
        proposalFingerprint: payload.proposalFingerprint,
        errorCode: 'EXECUTION_FAILED',
        recordedAt: new Date().toISOString()
      });
    } catch {
      // The write-ahead authorization event remains the minimum durable audit evidence.
    }
    throw error;
  }
  // Do not mislabel a successful write as failed if the result-audit append fails.
  await adapters.audit.append({
    event: 'approval.execution_succeeded',
    approvalId: payload.approvalId,
    proposalFingerprint: payload.proposalFingerprint,
    recordedAt: new Date().toISOString()
  });
  return { approved: true, approvalId: payload.approvalId, result };
}


/**
 * Create once during trusted server startup. Keep the returned function private
 * to the service boundary; never construct adapters from request data.
 * Request handlers should receive only the signed envelope.
 */
export function createApprovalVerifier(trustedAdapters) {
  if (!record(trustedAdapters)) throw new Error('trusted adapters are required at service initialization');
  const required = ['clock', 'keyRegistry', 'proposalStore', 'identityProvider', 'policy', 'approvalStore', 'audit', 'applyUpdate'];
  for (const name of required) {
    if (trustedAdapters[name] === null || trustedAdapters[name] === undefined) {
      throw new Error(`missing trusted adapter: ${name}`);
    }
  }
  if (typeof trustedAdapters.clock.now !== 'function' ||
      typeof trustedAdapters.keyRegistry.getKey !== 'function' ||
      typeof trustedAdapters.proposalStore.getProposal !== 'function' ||
      typeof trustedAdapters.identityProvider.resolveSubject !== 'function' ||
      typeof trustedAdapters.policy.authorize !== 'function' ||
      typeof trustedAdapters.approvalStore.consumeOnce !== 'function' ||
      typeof trustedAdapters.audit.append !== 'function' ||
      typeof trustedAdapters.applyUpdate !== 'function') {
    throw new Error('trusted adapter contract is incomplete');
  }
  // Snapshot and bind adapter methods once so request-time mutation of the
  // original dependency object cannot replace the trusted implementations.
  const dependencies = Object.freeze({
    clock: Object.freeze({ now: trustedAdapters.clock.now.bind(trustedAdapters.clock) }),
    keyRegistry: Object.freeze({ getKey: trustedAdapters.keyRegistry.getKey.bind(trustedAdapters.keyRegistry) }),
    proposalStore: Object.freeze({ getProposal: trustedAdapters.proposalStore.getProposal.bind(trustedAdapters.proposalStore) }),
    identityProvider: Object.freeze({ resolveSubject: trustedAdapters.identityProvider.resolveSubject.bind(trustedAdapters.identityProvider) }),
    policy: Object.freeze({ authorize: trustedAdapters.policy.authorize.bind(trustedAdapters.policy) }),
    approvalStore: Object.freeze({ consumeOnce: trustedAdapters.approvalStore.consumeOnce.bind(trustedAdapters.approvalStore) }),
    audit: Object.freeze({ append: trustedAdapters.audit.append.bind(trustedAdapters.audit) }),
    applyUpdate: trustedAdapters.applyUpdate.bind(trustedAdapters)
  });
  return async function verifyApprovalRequest(envelope) {
    return verifyAndExecute(envelope, dependencies);
  };
}
