import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { toQqqAiEvidenceRecord } from '../src/qqq-ai-evidence-adapter.mjs';
import { canonicalizeAiAttestation, sha256Hex, verifyAiOutputAttestation } from '../src/qqq-ai-attestation.mjs';

const prompt = 'synthetic prompt';
const response = 'synthetic model response';
const { privateKey, publicKey } = generateKeyPairSync('ed25519');
const now = Date.parse('2026-11-14T10:00:00.000Z');
const record = {
  schema_version: '1.0.0',
  record_id: 'AI-REC-00000001',
  provider: 'openai',
  model_id: 'synthetic-model',
  model_version: 'test-v1',
  gateway_id: 'qqq-gateway',
  run_id: 'RUN-0001',
  environment_id: 'test',
  prompt_sha256: sha256Hex(prompt),
  response_sha256: sha256Hex(response),
  issued_at: new Date(now).toISOString(),
  expires_at: new Date(now + 60_000).toISOString(),
  signature_algorithm: 'Ed25519',
  key_id: 'key-test-v1'
};
record.signature = sign(null, Buffer.from(canonicalizeAiAttestation(record)), privateKey).toString('base64');

async function validAttestation() {
  return verifyAiOutputAttestation({
    record, prompt, response, now,
    keyResolver: async () => ({ publicKey, status: 'active' }),
    replayStore: { consume: async () => true }
  });
}

test('maps only a verifier-issued attestation capability to unverified evidence', async () => {
  const attestationResult = await validAttestation();
  const evidence = toQqqAiEvidenceRecord({ record, attestationResult });
  assert.equal(evidence.source_type, 'ai_model_output');
  assert.equal(evidence.verification_status, 'unverified');
  assert.equal(evidence.subject_id, record.run_id);
  assert.equal(evidence.run_id, record.run_id);
  assert.equal(evidence.environment_id, record.environment_id);
  assert.equal(evidence.content_digest, record.response_sha256);
  assert.equal(evidence.provenance.signature, record.signature);
  assert.equal(Object.hasOwn(evidence, 'verified_at'), false);
});

test('rejects caller-forged attestation result', () => {
  assert.throws(() => toQqqAiEvidenceRecord({
    record,
    attestationResult: {
      attestation_valid: true,
      verification_status: 'NOT_VERIFIED',
      record_id: record.record_id
    }
  }), /matching successful gateway attestation/);
});

test('rejects a valid attestation capability paired with a changed record', async () => {
  const attestationResult = await validAttestation();
  const changedRecord = { ...record, model_version: 'tampered-after-verification' };
  assert.throws(() => toQqqAiEvidenceRecord({
    record: changedRecord,
    attestationResult
  }), /matching successful gateway attestation/);
});

test('maps only the descriptor snapshot validated by the attestation capability', async () => {
  const attestationResult = await validAttestation();
  const proxiedRecord = new Proxy(record, {
    get(target, key, receiver) {
      if (key === 'response_sha256') return 'c'.repeat(64);
      return Reflect.get(target, key, receiver);
    }
  });
  const evidence = toQqqAiEvidenceRecord({ record: proxiedRecord, attestationResult });
  assert.equal(evidence.content_digest, record.response_sha256);
  assert.equal(evidence.provenance.response_sha256, record.response_sha256);
  assert.notEqual(evidence.content_digest, 'c'.repeat(64));
});
