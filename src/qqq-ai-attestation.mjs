import { createHash, verify as verifySignature } from 'node:crypto';
import { assertJsonCompatible, canonicalizeJson } from './qqq-canonical-json.mjs';

const REQUIRED = [
  'schema_version', 'record_id', 'provider', 'model_id', 'model_version',
  'gateway_id', 'run_id', 'environment_id', 'prompt_sha256',
  'response_sha256', 'issued_at', 'expires_at', 'signature_algorithm',
  'key_id', 'signature'
];
const OPTIONAL = ['provider_request_id'];
const HEX_256 = /^[a-f0-9]{64}$/;
const BASE64_ED25519 = /^[A-Za-z0-9+/]{86}==$/;
const verifiedAttestationCapabilities = new WeakSet();

export function canonicalizeAiAttestation(value) {
  return canonicalizeJson(value);
}

function bytes(value, label) {
  if (typeof value === 'string') return Buffer.from(value, 'utf8');
  if (Buffer.isBuffer(value) || value instanceof Uint8Array) return Buffer.from(value);
  throw new TypeError(label + ' must be a UTF-8 string, Buffer, or Uint8Array');
}

function parseTime(value, label) {
  const match = typeof value === 'string' &&
    /^(\d{4})-(\d{2})-(\d{2})T([01]\d|2[0-3]):([0-5]\d):([0-5]\d)(?:\.\d+)?(Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.exec(value);
  if (!match) throw new TypeError(label + ' must be a complete ISO date-time with timezone');

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const monthDays = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (month < 1 || month > 12 || day < 1 || day > monthDays[month - 1]) {
    throw new TypeError(label + ' must contain a valid calendar date');
  }

  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) throw new TypeError(label + ' must be a valid ISO date-time');
  return parsed;
}

function snapshotRecord(record) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    throw new TypeError('record must be an object');
  }
  const prototype = Object.getPrototypeOf(record);
  if (prototype !== Object.prototype && prototype !== null) {
    throw new TypeError('record must be a plain object');
  }

  const snapshot = Object.create(null);
  for (const key of Reflect.ownKeys(record)) {
    if (typeof key !== 'string') throw new TypeError('record contains a symbol property');
    assertJsonCompatible(key);
    const descriptor = Object.getOwnPropertyDescriptor(record, key);
    if (!descriptor || !('value' in descriptor) || !descriptor.enumerable) {
      throw new TypeError('record properties must be enumerable data properties');
    }
    snapshot[key] = descriptor.value;
  }
  assertJsonCompatible(snapshot);
  return Object.freeze(snapshot);
}

function validateRecord(record) {
  const keys = Object.keys(record);
  for (const key of REQUIRED) {
    if (!Object.prototype.hasOwnProperty.call(record, key)) {
      throw new TypeError('missing required field: ' + key);
    }
  }
  for (const key of keys) {
    if (![...REQUIRED, ...OPTIONAL].includes(key)) {
      throw new TypeError('unexpected field: ' + key);
    }
  }
  if (record.schema_version !== '1.0.0') throw new TypeError('unsupported schema_version');
  if (!['openai', 'google', 'other'].includes(record.provider)) {
    throw new TypeError('unsupported provider');
  }

  const limits = {
    record_id: 128, model_id: 256, model_version: 128,
    gateway_id: 128, run_id: 128, environment_id: 128, key_id: 128
  };
  for (const [field, maxLength] of Object.entries(limits)) {
    if (typeof record[field] !== 'string' || !record[field].trim() ||
        record[field].length > maxLength) {
      throw new TypeError(field + ' must be a bounded non-empty string');
    }
  }
  if (record.record_id.length < 12 || !/^[A-Za-z0-9._:-]+$/.test(record.record_id)) {
    throw new TypeError('record_id has an invalid format');
  }
  if (record.signature_algorithm !== 'Ed25519') throw new TypeError('unsupported signature algorithm');
  if (!HEX_256.test(record.prompt_sha256) || !HEX_256.test(record.response_sha256)) {
    throw new TypeError('content digests must be lowercase SHA-256 hex');
  }
  if (typeof record.signature !== 'string' || !BASE64_ED25519.test(record.signature)) {
    throw new TypeError('signature must be a base64 Ed25519 signature');
  }

  const issued = parseTime(record.issued_at, 'issued_at');
  const expires = parseTime(record.expires_at, 'expires_at');
  if (expires <= issued) throw new TypeError('expires_at must be later than issued_at');
  if (record.provider_request_id !== undefined &&
      (typeof record.provider_request_id !== 'string' || record.provider_request_id.length > 256)) {
    throw new TypeError('provider_request_id must be a string of at most 256 characters');
  }
  return { issued, expires };
}

export function snapshotAiAttestationRecord(record) {
  return snapshotRecord(record);
}

export function sha256Hex(value) {
  return createHash('sha256').update(bytes(value, 'content')).digest('hex');
}

export function isVerifiedAiAttestationResult(result, record) {
  if (!result || typeof result !== 'object' || !verifiedAttestationCapabilities.has(result)) {
    return false;
  }
  try {
    const snapshot = snapshotRecord(record);
    const digest = sha256Hex(Buffer.from(canonicalizeAiAttestation(snapshot), 'utf8'));
    return result.attestation_record_sha256 === digest &&
      result.record_id === snapshot.record_id;
  } catch {
    return false;
  }
}

export function createAiAttestationPayload(record) {
  const snapshot = snapshotRecord(record);
  validateRecord(snapshot);
  const { signature, ...payload } = snapshot;
  return payload;
}

/**
 * Verify gateway attestation and content binding.
 * keyResolver(keyId) -> { publicKey, status: 'active'|'revoked'|'disabled', notBefore?, notAfter? }
 * replayStore.consume(recordId, expiresAt) must be a durable, atomic, single-use operation.
 * The function never upgrades semantic verification_status: signature validity is not truth validation.
 */
export async function verifyAiOutputAttestation({
  record, prompt, response, keyResolver, replayStore,
  now = Date.now(), maxTtlMs = 15 * 60 * 1000, clockSkewMs = 30 * 1000
}) {
  // Snapshot all caller-controlled record fields before the first await.
  const snapshot = snapshotRecord(record);
  const { issued, expires } = validateRecord(snapshot);

  if (!Number.isFinite(now) || !Number.isFinite(maxTtlMs) || maxTtlMs <= 0 ||
      !Number.isFinite(clockSkewMs) || clockSkewMs < 0) {
    throw new TypeError('clock and attestation policy limits must be finite and non-negative');
  }
  if (typeof keyResolver !== 'function') throw new TypeError('keyResolver is required');
  if (!replayStore || typeof replayStore.consume !== 'function') {
    throw new TypeError('atomic replayStore.consume is required');
  }

  const promptBytes = bytes(prompt, 'prompt');
  const responseBytes = bytes(response, 'response');
  if (sha256Hex(promptBytes) !== snapshot.prompt_sha256) throw new Error('prompt digest mismatch');
  if (sha256Hex(responseBytes) !== snapshot.response_sha256) throw new Error('response digest mismatch');
  if (issued > now + clockSkewMs) throw new Error('attestation issued_at is in the future');
  if (expires <= now) throw new Error('attestation has expired');
  if (expires - issued > maxTtlMs) throw new Error('attestation lifetime exceeds policy');

  const key = await keyResolver(snapshot.key_id);
  if (!key || key.status !== 'active' || !key.publicKey) {
    throw new Error('signing key is unknown, inactive, or revoked');
  }
  if (key.notBefore && issued < parseTime(key.notBefore, 'key.notBefore')) {
    throw new Error('attestation predates key validity');
  }
  if (key.notAfter && expires > parseTime(key.notAfter, 'key.notAfter')) {
    throw new Error('attestation expires outside key validity');
  }

  const signature = Buffer.from(snapshot.signature, 'base64');
  const payloadBytes = Buffer.from(canonicalizeAiAttestation(createAiAttestationPayload(snapshot)), 'utf8');
  if (!verifySignature(null, payloadBytes, key.publicKey, signature)) {
    throw new Error('Ed25519 signature verification failed');
  }

  const consumed = await replayStore.consume(snapshot.record_id, snapshot.expires_at);
  if (consumed !== true) throw new Error('attestation replay detected or durable consumption failed');

  const result = Object.freeze({
    attestation_valid: true,
    verification_status: 'NOT_VERIFIED',
    record_id: snapshot.record_id,
    key_id: snapshot.key_id,
    attestation_record_sha256: sha256Hex(Buffer.from(canonicalizeAiAttestation(snapshot), 'utf8')),
    content_digests_valid: true,
    replay_protected: true
  });
  verifiedAttestationCapabilities.add(result);
  return result;
}
