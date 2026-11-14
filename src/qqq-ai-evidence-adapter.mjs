import { createHash } from 'node:crypto';
import { isVerifiedAiAttestationResult } from './qqq-ai-attestation.mjs';

function stableEvidenceId(recordId) {
  return 'EV-AI-' + createHash('sha256').update(recordId, 'utf8').digest('hex').slice(0, 32).toUpperCase();
}

/**
 * Map a successfully attested (but not semantically verified) AI output into
 * the QQQ Evidence Record contract. This adapter is not a signature verifier.
 */
export function toQqqAiEvidenceRecord({ record, attestationResult }) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) throw new TypeError('attestation record is required');
  if (!isVerifiedAiAttestationResult(attestationResult, record) ||
      attestationResult.verification_status !== 'NOT_VERIFIED') {
    throw new Error('a matching successful gateway attestation result is required');
  }
  if (typeof record.run_id !== 'string' || !record.run_id ||
      typeof record.environment_id !== 'string' || !record.environment_id ||
      typeof record.response_sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(record.response_sha256)) {
    throw new TypeError('AI attestation lacks required evidence provenance');
  }

  return {
    schema_version: '1.0.0',
    evidence_id: stableEvidenceId(record.record_id),
    subject_id: record.run_id,
    source_type: 'ai_model_output',
    source_reference: 'urn:qqq:ai-attestation:' + record.record_id,
    content_digest: record.response_sha256,
    captured_at: record.issued_at,
    verification_status: 'unverified',
    reviewer: 'pending-independent-review',
    limitations: [
      'gateway_attestation_valid=true',
      'semantic_verification=NOT_VERIFIED',
      'signature_validity_does_not_establish_model_output_truth'
    ],
    retention_class: 'standard',
    run_id: record.run_id,
    environment_id: record.environment_id,
    provenance: {
      provider: record.provider,
      model_id: record.model_id,
      model_version: record.model_version,
      gateway_id: record.gateway_id,
      key_id: record.key_id,
      signature_algorithm: record.signature_algorithm,
      attestation_record_id: record.record_id,
      prompt_sha256: record.prompt_sha256,
      response_sha256: record.response_sha256,
      signature: record.signature
    }
  };
}
