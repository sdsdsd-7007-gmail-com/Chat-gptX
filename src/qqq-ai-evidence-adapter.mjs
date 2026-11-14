import { createHash } from 'node:crypto';
import { isVerifiedAiAttestationResult, snapshotAiAttestationRecord } from './qqq-ai-attestation.mjs';

function stableEvidenceId(recordId) {
  return 'EV-AI-' + createHash('sha256').update(recordId, 'utf8').digest('hex').slice(0, 32).toUpperCase();
}

/**
 * Map a successfully attested (but not semantically verified) AI output into
 * the QQQ Evidence Record contract. This adapter is not a signature verifier.
 */
export function toQqqAiEvidenceRecord({ record, attestationResult }) {
  const snapshot = snapshotAiAttestationRecord(record);
  if (!isVerifiedAiAttestationResult(attestationResult, snapshot) ||
      attestationResult.verification_status !== 'NOT_VERIFIED') {
    throw new Error('a matching successful gateway attestation result is required');
  }
  if (typeof snapshot.run_id !== 'string' || !snapshot.run_id ||
      typeof snapshot.environment_id !== 'string' || !snapshot.environment_id ||
      typeof snapshot.response_sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(snapshot.response_sha256)) {
    throw new TypeError('AI attestation lacks required evidence provenance');
  }

  return {
    schema_version: '1.0.0',
    evidence_id: stableEvidenceId(snapshot.record_id),
    subject_id: snapshot.run_id,
    source_type: 'ai_model_output',
    source_reference: 'urn:qqq:ai-attestation:' + snapshot.record_id,
    content_digest: snapshot.response_sha256,
    captured_at: snapshot.issued_at,
    verification_status: 'unverified',
    reviewer: 'pending-independent-review',
    limitations: [
      'gateway_attestation_valid=true',
      'semantic_verification=NOT_VERIFIED',
      'signature_validity_does_not_establish_model_output_truth'
    ],
    retention_class: 'standard',
    run_id: snapshot.run_id,
    environment_id: snapshot.environment_id,
    provenance: {
      provider: snapshot.provider,
      model_id: snapshot.model_id,
      model_version: snapshot.model_version,
      gateway_id: snapshot.gateway_id,
      key_id: snapshot.key_id,
      signature_algorithm: snapshot.signature_algorithm,
      attestation_record_id: snapshot.record_id,
      prompt_sha256: snapshot.prompt_sha256,
      response_sha256: snapshot.response_sha256,
      signature: snapshot.signature
    }
  };
}
