import { createHash, verify as verifySignature } from 'node:crypto';

const REQUIRED = [
  'schema_version', 'record_id', 'provider', 'model_id', 'model_version',
  'gateway_id', 'run_id', 'environment_id', 'prompt_sha256',
  'response_sha256', 'issued_at', 'expires_at', 'signature_algorithm',
  'key_id', 'signature'
];
const OPTIONAL = ['provider_request_id'];
const HEX_256 = /^[a-f0-9]{64}$/;
const BASE64_ED25519 = /^[A-Za-z0-9+/]{86}==$/;

function assertJsonValue(value, seen = new Set()) {
  if (typeof value === 'string') {
    for (let i = 0; i < value.length; i += 1) {
      const code = value.charCodeAt(i);
      if (code >= 0xD800 && code <= 0xDBFF) {
        const next = value.charCodeAt(i + 1);
        if (!(next >= 0xDC00 && next <= 0xDFFF)) throw new TypeError('lone surrogate is not canonical JSON');
        i += 1;
      } else if (code >= 0xDC00 && code <= 0xDFFF) {
        throw new TypeError('lone surrogate is not canonical JSON');
      }
    }
    return;
  }
  if (value === null || typeof value === 'boolean') return;
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new TypeError('non-finite number is not canonical JSON');
    return;
  }
  if (typeof value !== 'object') throw new TypeError('unsupported canonical JSON value');
  if (seen.has(value)) throw new TypeError('cyclic canonical JSON value');
  seen.add(value);
  if (Array.isArray(value)) {
    const keys = Reflect.ownKeys(value);
    if (keys.some((key) => typeof key !== 'string' || (key !== 'length' && !/^(0|[1-9][0-9]*)$/.test(key)))) {
      throw new TypeError('array has non-JSON properties');
    }
    for (let i = 0; i < value.length; i += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(i));
      if (!descriptor || !('value' in descriptor)) throw new TypeError('sparse arrays and accessors are not canonical JSON');
      assertJsonValue(descriptor.value, seen);
    }
  } else {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) throw new TypeError('only plain objects are canonical JSON');
    const keys = Reflect.ownKeys(value);
    if (keys.some((key) => typeof key !== 'string') || keys.length !== Object.keys(value).length) {
      throw new TypeError('symbol or non-enumerable properties are not canonical JSON');
    }
    for (const key of keys) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !('value' in descriptor)) throw new TypeError('accessors are not canonical JSON');
      assertJsonValue(descriptor.value, seen);
    }
  }
  seen.delete(value);
}

// QQQ-CJ-1: restricted canonical JSON profile using ECMAScript JSON number/string
// serialization and UTF-16 code-unit key ordering. Keep this profile versioned.
export function canonicalizeAiAttestation(value) {
  assertJsonValue(value);
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(canonicalizeAiAttestation).join(',') + ']';
  return '{' + Object.keys(value).sort().map((key) =>
    JSON.stringify(key) + ':' + canonicalizeAiAttestation(value[key])
  ).join(',') + '}';
}

function bytes(value, label) {
  if (typeof value === 'string') return Buffer.from(value, 'utf8');
  if (Buffer.isBuffer(value) || value instanceof Uint8Array) return Buffer.from(value);
  throw new TypeError(label + ' must be a UTF-8 string, Buffer, or Uint8Array');
}

function parseTime(value, label) {
  if (typeof value !== 'string' || Number.isNaN(Date.parse(value))) throw new TypeError(label + ' must be an ISO date-time');
  return Date.parse(value);
}

function validateRecord(record) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) throw new TypeError('record must be an object');
  const keys = Object.keys(record);
  for (const key of REQUIRED) if (!Object.prototype.hasOwnProperty.call(record, key)) throw new TypeError('missing required field: ' + key);
  for (const key of keys) if (![...REQUIRED, ...OPTIONAL].includes(key)) throw new TypeError('unexpected field: ' + key);
  if (record.schema_version !== '1.0.0') throw new TypeError('unsupported schema_version');
  if (!['openai', 'google', 'other'].includes(record.provider)) throw new TypeError('unsupported provider');
  for (const field of ['record_id', 'model_id', 'model_version', 'gateway_id', 'run_id', 'environment_id', 'key_id']) {
    if (typeof record[field] !== 'string' || !record[field].trim()) throw new TypeError(field + ' must be a non-empty string');
  }
  if (record.record_id.length < 12 || record.record_id.length > 128 || !/^[A-Za-z0-9._:-]+$/.test(record.record_id)) {
    throw new TypeError('record_id has an invalid format');
  }
  if (record.signature_algorithm !== 'Ed25519') throw new TypeError('unsupported signature algorithm');
  if (!HEX_256.test(record.prompt_sha256) || !HEX_256.test(record.response_sha256)) throw new TypeError('content digests must be lowercase SHA-256 hex');
  if (typeof record.signature !== 'string' || !BASE64_ED25519.test(record.signature)) throw new TypeError('signature must be a base64 Ed25519 signature');
  const issued = parseTime(record.issued_at, 'issued_at');
  const expires = parseTime(record.expires_at, 'expires_at');
  if (expires <= issued) throw new TypeError('expires_at must be later than issued_at');
  if (record.provider_request_id !== undefined && typeof record.provider_request_id !== 'string') throw new TypeError('provider_request_id must be a string');
  return { issued, expires };
}

export function sha256Hex(value) {
  return createHash('sha256').update(bytes(value, 'content')).digest('hex');
}

export function createAiAttestationPayload(record) {
  validateRecord(record);
  const { signature, ...payload } = record;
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
  const { issued, expires } = validateRecord(record);
  if (typeof keyResolver !== 'function') throw new TypeError('keyResolver is required');
  if (!replayStore || typeof replayStore.consume !== 'function') throw new TypeError('atomic replayStore.consume is required');
  const promptBytes = bytes(prompt, 'prompt');
  const responseBytes = bytes(response, 'response');
  if (sha256Hex(promptBytes) !== record.prompt_sha256) throw new Error('prompt digest mismatch');
  if (sha256Hex(responseBytes) !== record.response_sha256) throw new Error('response digest mismatch');
  if (issued > now + clockSkewMs) throw new Error('attestation issued_at is in the future');
  if (expires <= now) throw new Error('attestation has expired');
  if (expires - issued > maxTtlMs) throw new Error('attestation lifetime exceeds policy');

  const key = await keyResolver(record.key_id);
  if (!key || key.status !== 'active' || !key.publicKey) throw new Error('signing key is unknown, inactive, or revoked');
  if (key.notBefore && issued < parseTime(key.notBefore, 'key.notBefore')) throw new Error('attestation predates key validity');
  if (key.notAfter && expires > parseTime(key.notAfter, 'key.notAfter')) throw new Error('attestation expires outside key validity');

  const signature = Buffer.from(record.signature, 'base64');
  const payloadBytes = Buffer.from(canonicalizeAiAttestation(createAiAttestationPayload(record)), 'utf8');
  if (!verifySignature(null, payloadBytes, key.publicKey, signature)) throw new Error('Ed25519 signature verification failed');

  const consumed = await replayStore.consume(record.record_id, record.expires_at);
  if (consumed !== true) throw new Error('attestation replay detected or durable consumption failed');

  return {
    attestation_valid: true,
    verification_status: 'NOT_VERIFIED',
    record_id: record.record_id,
    key_id: record.key_id,
    content_digests_valid: true,
    replay_protected: true
  };
}
