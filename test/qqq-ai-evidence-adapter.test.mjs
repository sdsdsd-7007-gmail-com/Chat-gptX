import test from 'node:test';
import assert from 'node:assert/strict';
import { toQqqAiEvidenceRecord } from '../src/qqq-ai-evidence-adapter.mjs';

const record = {
  record_id: 'AI-REC-00000001',
  provider: 'openai',
  model_id: 'synthetic-model',
  model_version: 'test-v1',
  gateway_id: 'qqq-gateway',
  run_id: 'RUN-0001',
  environment_id: 'test',
  prompt_sha256: 'a'.repeat(64),
  response_sha256: 'b'.repeat(64),
  issued_at: '2026-11-14T10:00:00Z',
  signature_algorithm: 'Ed25519',
  key_id: 'key-test-v1',
  signature: 'A'.repeat(86) + '=='
};

test('maps a verified gateway attestation to unverified evidence with provenance', () => {
  const evidence = toQqqAiEvidenceRecord({
    record,
    attestationResult: {
      attestation_valid: true,
      verification_status: 'NOT_VERIFIED',
      record_id: record.record_id
    }
  });
  assert.equal(evidence.source_type, 'ai_model_output');
  assert.equal(evidence.verification_status, 'unverified');
  assert.equal(evidence.subject_id, record.run_id);
  assert.equal(evidence.run_id, record.run_id);
  assert.equal(evidence.environment_id, record.environment_id);
  assert.equal(evidence.content_digest, record.response_sha256);
  assert.equal(evidence.provenance.signature, record.signature);
  assert.equal(Object.hasOwn(evidence, 'verified_at'), false);
});

test('rejects a mismatched or semantically verified attestation result', () => {
  assert.throws(() => toQqqAiEvidenceRecord({
    record,
    attestationResult: { attestation_valid: true, verification_status: 'VERIFIED', record_id: record.record_id }
  }), /matching successful gateway attestation/);
  assert.throws(() => toQqqAiEvidenceRecord({
    record,
    attestationResult: { attestation_valid: true, verification_status: 'NOT_VERIFIED', record_id: 'AI-REC-OTHER' }
  }), /matching successful gateway attestation/);
});
