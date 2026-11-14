import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import {
  canonicalizeAiAttestation, createAiAttestationPayload,
  sha256Hex, verifyAiOutputAttestation
} from '../src/qqq-ai-attestation.mjs';

const prompt = 'synthetic prompt';
const response = 'synthetic model response';
const { privateKey, publicKey } = generateKeyPairSync('ed25519');
const now = Date.parse('2026-11-14T10:00:00.000Z');

function makeRecord(overrides = {}) {
  const payload = {
    schema_version: '1.0.0',
    record_id: 'AI-REC-00000001',
    provider: 'openai',
    model_id: 'synthetic-model',
    model_version: '2026-11-test',
    gateway_id: 'qqq-ingestion-gateway',
    run_id: 'RUN-000001',
    environment_id: 'test',
    prompt_sha256: sha256Hex(prompt),
    response_sha256: sha256Hex(response),
    issued_at: new Date(now).toISOString(),
    expires_at: new Date(now + 5 * 60 * 1000).toISOString(),
    signature_algorithm: 'Ed25519',
    key_id: 'test-key-v1',
    ...overrides
  };
  const signature = sign(null, Buffer.from(canonicalizeAiAttestation(payload)), privateKey).toString('base64');
  return { ...payload, signature };
}

function dependencies() {
  const consumed = new Set();
  return {
    keyResolver: async (keyId) => keyId === 'test-key-v1' ? { publicKey, status: 'active' } : null,
    replayStore: { consume: async (id) => { if (consumed.has(id)) return false; consumed.add(id); return true; } }
  };
}

test('accepts a valid gateway signature but leaves semantic status NOT_VERIFIED', async () => {
  const record = makeRecord();
  const result = await verifyAiOutputAttestation({ record, prompt, response, ...dependencies(), now });
  assert.equal(result.attestation_valid, true);
  assert.equal(result.verification_status, 'NOT_VERIFIED');
});

test('rejects an unsigned or malformed signature', async () => {
  const record = makeRecord();
  record.signature = 'not-a-signature';
  await assert.rejects(() => verifyAiOutputAttestation({ record, prompt, response, ...dependencies(), now }), /base64 Ed25519/);
});

test('rejects tampered prompt and response content', async () => {
  const record = makeRecord();
  await assert.rejects(() => verifyAiOutputAttestation({ record, prompt: 'changed', response, ...dependencies(), now }), /prompt digest mismatch/);
  await assert.rejects(() => verifyAiOutputAttestation({ record, prompt, response: 'changed', ...dependencies(), now }), /response digest mismatch/);
});

test('rejects modified signed metadata', async () => {
  const record = makeRecord();
  record.model_version = 'tampered-version';
  await assert.rejects(() => verifyAiOutputAttestation({ record, prompt, response, ...dependencies(), now }), /signature verification failed/);
});

test('rejects unknown, revoked, or inactive keys', async () => {
  const record = makeRecord();
  const deps = dependencies();
  await assert.rejects(() => verifyAiOutputAttestation({
    record, prompt, response, now, replayStore: deps.replayStore,
    keyResolver: async () => ({ publicKey, status: 'revoked' })
  }), /inactive, or revoked/);
  const unknown = makeRecord({ key_id: 'unknown-key' });
  await assert.rejects(() => verifyAiOutputAttestation({ record: unknown, prompt, response, ...dependencies(), now }), /unknown, inactive, or revoked/);
});

test('rejects expired and overlong attestations', async () => {
  const expired = makeRecord({ issued_at: new Date(now - 10_000).toISOString(), expires_at: new Date(now - 1000).toISOString() });
  await assert.rejects(() => verifyAiOutputAttestation({ record: expired, prompt, response, ...dependencies(), now }), /expired/);
  const longLived = makeRecord({ expires_at: new Date(now + 60 * 60 * 1000).toISOString() });
  await assert.rejects(() => verifyAiOutputAttestation({ record: longLived, prompt, response, ...dependencies(), now }), /lifetime exceeds/);
});

test('rejects replay when atomic consumption says record was already used', async () => {
  const record = makeRecord();
  const deps = dependencies();
  const args = { record, prompt, response, ...deps, now };
  await verifyAiOutputAttestation(args);
  await assert.rejects(() => verifyAiOutputAttestation(args), /replay detected/);
});

test('rejects producer-supplied verification status and unknown properties', async () => {
  const record = makeRecord();
  record.verification_status = 'VERIFIED';
  await assert.rejects(() => verifyAiOutputAttestation({ record, prompt, response, ...dependencies(), now }), /unexpected field/);
});

test('canonicalizer rejects accessors instead of executing them', () => {
  const value = {};
  Object.defineProperty(value, 'secret', { enumerable: true, get() { throw new Error('getter executed'); } });
  assert.throws(() => canonicalizeAiAttestation(value), /accessors/);
});

test('payload excludes only signature from signed data', () => {
  const record = makeRecord();
  const payload = createAiAttestationPayload(record);
  assert.equal(Object.hasOwn(payload, 'signature'), false);
  assert.equal(payload.record_id, record.record_id);
});

test('rejects accessor-backed records without executing getters', async () => {
  const record = makeRecord();
  Object.defineProperty(record, 'untrusted', {
    enumerable: true,
    get() { throw new Error('record getter must not execute'); }
  });
  await assert.rejects(
    () => verifyAiOutputAttestation({ record, prompt, response, ...dependencies(), now }),
    /accessors are not valid JCS input/
  );
});

test('rejects date-only and impossible calendar timestamps', async () => {
  const dateOnly = makeRecord({ issued_at: '2026-11-14', expires_at: '2026-11-14T00:05:00Z' });
  await assert.rejects(() => verifyAiOutputAttestation({
    record: dateOnly, prompt, response, ...dependencies(), now: Date.parse('2026-11-14T00:01:00Z')
  }), /complete ISO date-time/);
  const impossibleDate = makeRecord({ issued_at: '2026-02-30T00:00:00Z' });
  await assert.rejects(() => verifyAiOutputAttestation({
    record: impossibleDate, prompt, response, ...dependencies(), now
  }), /valid calendar date/);
});

test('snapshots the signed record before asynchronous key and replay dependencies', async () => {
  const record = makeRecord();
  let releaseKey;
  const keyWait = new Promise(resolve => { releaseKey = resolve; });
  const consumed = [];
  const pending = verifyAiOutputAttestation({
    record, prompt, response, now,
    keyResolver: async () => { await keyWait; return { publicKey, status: 'active' }; },
    replayStore: { consume: async (id, expiry) => { consumed.push([id, expiry]); return true; } }
  });
  record.record_id = 'AI-REC-TAMPERED';
  record.response_sha256 = 'c'.repeat(64);
  releaseKey();
  const result = await pending;
  assert.equal(result.record_id, 'AI-REC-00000001');
  assert.equal(consumed[0][0], 'AI-REC-00000001');
  assert.equal(result.attestation_record_sha256, sha256Hex(Buffer.from(canonicalizeAiAttestation(makeRecord()), 'utf8')));
});

test('rejects expiry earlier than issue time at runtime', async () => {
  const inverted = makeRecord({
    issued_at: new Date(now).toISOString(),
    expires_at: new Date(now - 1000).toISOString()
  });
  await assert.rejects(() => verifyAiOutputAttestation({
    record: inverted, prompt, response, ...dependencies(), now
  }), /expires_at must be later than issued_at/);
});
