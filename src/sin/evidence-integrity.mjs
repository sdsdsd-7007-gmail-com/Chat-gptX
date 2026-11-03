import { createHash, timingSafeEqual, verify as verifySignature, createPublicKey } from 'node:crypto';

const HEX_SHA256 = /^[a-f0-9]{64}$/;
const BASE64 = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;
const REQUIRED_FIELDS = [
  'evidenceId', 'claimId', 'system', 'componentVersion', 'artifactSha256',
  'observedAt', 'environment', 'result', 'ownerId', 'reviewerId', 'decision'
];

function isPlainObject(value) {
  if (value === null || typeof value !== 'object') return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/** Deterministic JSON for signing. Rejects values JSON would silently erase or alter. */
export function canonicalize(value) {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') {
    return JSON.stringify(value);
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new TypeError('Non-finite numbers are not canonical evidence values');
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    for (let index = 0; index < value.length; index += 1) {
      if (!Object.prototype.hasOwnProperty.call(value, index)) throw new TypeError('Sparse arrays are not canonical evidence values');
    }
    if (Object.keys(value).some((key) => !/^(0|[1-9]\d*)$/.test(key) || Number(key) >= value.length)) {
      throw new TypeError('Arrays must not contain custom enumerable properties');
    }
    const ownKeys = Reflect.ownKeys(value);
    if (ownKeys.some((key) => typeof key === 'symbol')) throw new TypeError('Symbol keys are not canonical evidence values');
    for (const key of ownKeys) {
      if (key === 'length') continue;
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || descriptor.get || descriptor.set) throw new TypeError('Accessor properties are not canonical evidence values');
    }
    return '[' + value.map(canonicalize).join(',') + ']';
  }
  if (!isPlainObject(value)) throw new TypeError('Evidence must contain only plain JSON objects and arrays');
  if (Reflect.ownKeys(value).some((key) => typeof key === 'symbol')) throw new TypeError('Symbol keys are not canonical evidence values');
  const keys = Object.keys(value).sort();
  for (const key of keys) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || descriptor.get || descriptor.set) throw new TypeError('Accessor properties are not canonical evidence values');
  }
  return '{' + keys.map((key) => {
    if (value[key] === undefined) throw new TypeError('Undefined evidence fields are not permitted');
    return JSON.stringify(key) + ':' + canonicalize(value[key]);
  }).join(',') + '}';
}

export function sha256(bytes) {
  if (!(typeof bytes === 'string' || Buffer.isBuffer(bytes) || bytes instanceof Uint8Array)) {
    throw new TypeError('Artifact content must be a string, Buffer, or Uint8Array');
  }
  return createHash('sha256').update(bytes).digest('hex');
}

export function verifyArtifactDigest(artifactBytes, expectedDigest) {
  if (typeof expectedDigest !== 'string' || !HEX_SHA256.test(expectedDigest)) {
    return { valid: false, reason: 'INVALID_EXPECTED_SHA256' };
  }
  const actualDigest = sha256(artifactBytes);
  const expected = Buffer.from(expectedDigest, 'hex');
  const actual = Buffer.from(actualDigest, 'hex');
  const valid = timingSafeEqual(expected, actual);
  return {
    valid,
    reason: valid ? 'DIGEST_MATCH' : 'DIGEST_MISMATCH',
    actualDigest
  };
}

function validUtcTimestamp(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)) return false;
  const parsed = new Date(value);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString() === value;
}
function validatePayload(payload) {
  if (!isPlainObject(payload)) return 'INVALID_PAYLOAD';
  for (const field of REQUIRED_FIELDS) {
    if (typeof payload[field] !== 'string' || payload[field].trim() === '') return 'MISSING_OR_INVALID_' + field.toUpperCase();
  }
  if (!HEX_SHA256.test(payload.artifactSha256)) return 'INVALID_ARTIFACT_SHA256';
  if (!validUtcTimestamp(payload.observedAt)) return 'INVALID_UTC_TIMESTAMP';
  if (payload.ownerId === payload.reviewerId) return 'REVIEWER_MUST_DIFFER_FROM_OWNER';
  if (!['PASS', 'FAIL', 'BLOCKED', 'NOT_RUN', 'NOT_APPLICABLE'].includes(payload.result)) return 'INVALID_RESULT';
  if (!['OFFLINE', 'CI', 'STAGING', 'PRODUCTION'].includes(payload.environment)) return 'INVALID_ENVIRONMENT';
  return null;
}

function decodeSignature(signature) {
  if (typeof signature !== 'string' || !BASE64.test(signature)) return null;
  const decoded = Buffer.from(signature, 'base64');
  return decoded.length === 64 ? decoded : null;
}

/**
 * Verify a signed evidence envelope against an externally governed trust registry.
 * Trust registry provisioning and real-world identity proof are intentionally outside this module.
 */
export function verifySignedEvidence({ envelope, artifactBytes, trustRegistry, now = new Date() } = {}) {
  if (!isPlainObject(envelope) || !isPlainObject(envelope.payload) || !isPlainObject(envelope.signature)) {
    return { valid: false, reason: 'INVALID_ENVELOPE' };
  }
  const payloadError = validatePayload(envelope.payload);
  if (payloadError) return { valid: false, reason: payloadError };

  const { keyId, algorithm, value } = envelope.signature;
  if (typeof keyId !== 'string' || algorithm !== 'Ed25519') return { valid: false, reason: 'UNSUPPORTED_SIGNATURE' };
  if (!Array.isArray(trustRegistry)) return { valid: false, reason: 'TRUST_REGISTRY_REQUIRED' };
  const matches = trustRegistry.filter((entry) => entry && entry.keyId === keyId);
  if (matches.length !== 1) return { valid: false, reason: matches.length ? 'DUPLICATE_TRUST_KEY_ID' : 'UNKNOWN_SIGNING_KEY' };
  const key = matches[0];
  if (key.status !== 'ACTIVE' || key.trusted !== true) return { valid: false, reason: 'SIGNING_KEY_NOT_TRUSTED_ACTIVE' };
  if (key.subjectId !== envelope.payload.reviewerId) return { valid: false, reason: 'SIGNER_REVIEWER_MISMATCH' };
  if (!Array.isArray(key.roles) || !key.roles.includes('INDEPENDENT_REVIEWER')) {
    return { valid: false, reason: 'SIGNER_LACKS_REVIEWER_ROLE' };
  }
  const current = now instanceof Date ? now : new Date(now);
  const from = new Date(key.validFrom);
  const until = new Date(key.validUntil);
  if (!Number.isFinite(current.getTime()) || !Number.isFinite(from.getTime()) || !Number.isFinite(until.getTime()) ||
      current < from || current > until) return { valid: false, reason: 'SIGNING_KEY_OUTSIDE_VALIDITY_WINDOW' };

  const signatureBytes = decodeSignature(value);
  if (!signatureBytes) return { valid: false, reason: 'INVALID_SIGNATURE_ENCODING' };
  let publicKey;
  let verified;
  try {
    publicKey = createPublicKey(key.publicKeyPem);
    if (publicKey.asymmetricKeyType !== 'ed25519') return { valid: false, reason: 'TRUST_KEY_NOT_ED25519' };
    verified = verifySignature(null, Buffer.from(canonicalize({ keyId, algorithm, payload: envelope.payload }), 'utf8'), publicKey, signatureBytes);
  } catch {
    return { valid: false, reason: 'SIGNATURE_VERIFICATION_ERROR' };
  }
  if (!verified) return { valid: false, reason: 'SIGNATURE_INVALID' };

  let digest;
  try {
    digest = verifyArtifactDigest(artifactBytes, envelope.payload.artifactSha256);
  } catch {
    return { valid: false, reason: 'ARTIFACT_CONTENT_UNAVAILABLE' };
  }
  if (!digest.valid) return { valid: false, reason: digest.reason, actualDigest: digest.actualDigest };

  return {
    valid: true,
    reason: 'SIGNATURE_AND_ARTIFACT_VERIFIED',
    keyId,
    reviewerId: key.subjectId,
    artifactSha256: digest.actualDigest,
    scope: 'CRYPTOGRAPHIC_INTEGRITY_ONLY'
  };
}
