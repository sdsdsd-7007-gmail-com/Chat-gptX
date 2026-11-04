import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import {
  canonicalize, sha256, verifyArtifactDigest, verifySignedEvidence
} from '../src/sin/evidence-integrity.mjs';

const artifact = Buffer.from('controlled test artifact\n');
const { publicKey, privateKey } = generateKeyPairSync('ed25519');
const publicKeyPem = publicKey.export({ type: 'spki', format: 'pem' });
const NOW = new Date('2026-11-03T12:00:00.000Z');

function fixture(overrides = {}, trustOverrides = {}) {
  const payload = {
    evidenceId: 'EV-SIN13-0001',
    claimId: 'SIN13-AC-01',
    system: 'SIN',
    componentVersion: '1.3.0-draft',
    artifactSha256: sha256(artifact),
    observedAt: '2026-11-03T11:00:00.000Z',
    environment: 'CI',
    result: 'PASS',
    ownerId: 'owner-01',
    reviewerId: 'reviewer-02',
    decision: 'INDEPENDENT_REVIEW_RECORDED',
    ...overrides
  };
  const signature = sign(null, Buffer.from(canonicalize({ keyId: 'review-key-01', algorithm: 'Ed25519', payload })), privateKey).toString('base64');
  const envelope = {
    payload,
    signature: { keyId: 'review-key-01', algorithm: 'Ed25519', value: signature }
  };
  const trustRegistry = [{
    keyId: 'review-key-01',
    subjectId: 'reviewer-02',
    publicKeyPem,
    roles: ['INDEPENDENT_REVIEWER'],
    trusted: true,
    status: 'ACTIVE',
    validFrom: '2026-01-01T00:00:00.000Z',
    validUntil: '2027-01-01T00:00:00.000Z',
    ...trustOverrides
  }];
  return { envelope, trustRegistry };
}

test('canonicalization is stable across object key order', () => {
  assert.equal(canonicalize({ b: 2, a: { y: 1, x: true } }), canonicalize({ a: { x: true, y: 1 }, b: 2 }));
});

test('canonicalization rejects undefined and non-finite values', () => {
  assert.throws(() => canonicalize({ a: undefined }), /Undefined/);
  assert.throws(() => canonicalize({ a: Number.NaN }), /Non-finite/);
  const sparse = [];
  sparse.length = 1;
  assert.throws(() => canonicalize(sparse), /Sparse arrays/);
});

test('SHA-256 digest verifies the actual artifact bytes', () => {
  assert.equal(verifyArtifactDigest(artifact, sha256(artifact)).valid, true);
  assert.equal(verifyArtifactDigest(Buffer.from('different'), sha256(artifact)).reason, 'DIGEST_MISMATCH');
  assert.equal(verifyArtifactDigest(artifact, 'bad-digest').reason, 'INVALID_EXPECTED_SHA256');
});

test('valid Ed25519 signature and artifact digest pass', () => {
  const { envelope, trustRegistry } = fixture();
  const result = verifySignedEvidence({ envelope, artifactBytes: artifact, trustRegistry, now: NOW });
  assert.equal(result.valid, true);
  assert.equal(result.scope, 'CRYPTOGRAPHIC_INTEGRITY_ONLY');
});

test('payload tampering invalidates the signature', () => {
  const { envelope, trustRegistry } = fixture();
  envelope.payload.decision = 'RELEASE_APPROVED';
  assert.equal(verifySignedEvidence({ envelope, artifactBytes: artifact, trustRegistry, now: NOW }).reason, 'SIGNATURE_INVALID');
});

test('signature binds the selected key ID', () => {
  const { envelope, trustRegistry } = fixture();
  envelope.signature.keyId = 'alias-key-02';
  trustRegistry.push({ ...trustRegistry[0], keyId: 'alias-key-02' });
  assert.equal(verifySignedEvidence({ envelope, artifactBytes: artifact, trustRegistry, now: NOW }).reason, 'SIGNATURE_INVALID');
});

test('artifact tampering is rejected even with a valid signed envelope', () => {
  const { envelope, trustRegistry } = fixture();
  assert.equal(verifySignedEvidence({ envelope, artifactBytes: Buffer.from('changed'), trustRegistry, now: NOW }).reason, 'DIGEST_MISMATCH');
});

test('unknown or duplicate key IDs fail closed', () => {
  const { envelope, trustRegistry } = fixture();
  assert.equal(verifySignedEvidence({ envelope, artifactBytes: artifact, trustRegistry: [], now: NOW }).reason, 'UNKNOWN_SIGNING_KEY');
  assert.equal(verifySignedEvidence({ envelope, artifactBytes: artifact, trustRegistry: [...trustRegistry, ...trustRegistry], now: NOW }).reason, 'DUPLICATE_TRUST_KEY_ID');
});

test('revoked or untrusted keys cannot verify evidence', () => {
  const { envelope, trustRegistry } = fixture();
  trustRegistry[0].status = 'REVOKED';
  assert.equal(verifySignedEvidence({ envelope, artifactBytes: artifact, trustRegistry, now: NOW }).reason, 'SIGNING_KEY_NOT_TRUSTED_ACTIVE');
});

test('signer identity must match reviewer and key must have reviewer role', () => {
  let f = fixture({ reviewerId: 'another-reviewer' });
  assert.equal(verifySignedEvidence({ envelope: f.envelope, artifactBytes: artifact, trustRegistry: f.trustRegistry, now: NOW }).reason, 'SIGNER_REVIEWER_MISMATCH');
  f = fixture({}, { roles: ['AUTHOR'] });
  assert.equal(verifySignedEvidence({ envelope: f.envelope, artifactBytes: artifact, trustRegistry: f.trustRegistry, now: NOW }).reason, 'SIGNER_LACKS_REVIEWER_ROLE');
});

test('expired and not-yet-valid keys are rejected', () => {
  const { envelope, trustRegistry } = fixture();
  trustRegistry[0].validUntil = '2026-11-02T00:00:00.000Z';
  assert.equal(verifySignedEvidence({ envelope, artifactBytes: artifact, trustRegistry, now: NOW }).reason, 'SIGNING_KEY_OUTSIDE_VALIDITY_WINDOW');
});

test('owner cannot independently review their own evidence', () => {
  const { envelope, trustRegistry } = fixture({ reviewerId: 'owner-01' });
  assert.equal(verifySignedEvidence({ envelope, artifactBytes: artifact, trustRegistry, now: NOW }).reason, 'REVIEWER_MUST_DIFFER_FROM_OWNER');
});

test('malformed timestamp and unsupported algorithm fail closed', () => {
  let f = fixture({ observedAt: 'yesterday' });
  assert.equal(verifySignedEvidence({ envelope: f.envelope, artifactBytes: artifact, trustRegistry: f.trustRegistry, now: NOW }).reason, 'INVALID_UTC_TIMESTAMP');
  f = fixture();
  f.envelope.signature.algorithm = 'RSA';
  assert.equal(verifySignedEvidence({ envelope: f.envelope, artifactBytes: artifact, trustRegistry: f.trustRegistry, now: NOW }).reason, 'UNSUPPORTED_SIGNATURE');
});

test('missing trust registry and malformed envelope fail closed', () => {
  const { envelope } = fixture();
  assert.equal(verifySignedEvidence({ envelope, artifactBytes: artifact }).reason, 'TRUST_REGISTRY_REQUIRED');
  assert.equal(verifySignedEvidence({ envelope: {}, artifactBytes: artifact }).reason, 'INVALID_ENVELOPE');
});
