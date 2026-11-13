const REQUIRED_EVIDENCE = [
  'exactHeadCi',
  'securityScan',
  'signedProvenance',
  'sbom',
  'independentReview',
  'ownerApproval',
  'stagingAcceptance',
  'rollbackPlanVerified'
];

export function evaluateReleasePolicy(candidate = {}) {
  const errors = [];
  if (!['analysis', 'staging', 'production'].includes(candidate.targetEnvironment)) {
    errors.push('targetEnvironment must be analysis, staging, or production');
  }
  if (typeof candidate.commitSha !== 'string' || !/^[a-f0-9]{40}$/i.test(candidate.commitSha)) {
    errors.push('commitSha must be a full 40-character commit SHA');
  }
  if (typeof candidate.policyVersion !== 'string' || !candidate.policyVersion) {
    errors.push('policyVersion is required');
  }
  if (!candidate.evidence || typeof candidate.evidence !== 'object' || Array.isArray(candidate.evidence)) {
    errors.push('evidence object is required');
  } else {
    for (const field of REQUIRED_EVIDENCE) {
      if (typeof candidate.evidence[field] !== 'boolean') {
        errors.push('evidence.' + field + ' must be an explicit boolean');
      }
    }
  }

  const evidence = candidate.evidence ?? {};
  const failed = REQUIRED_EVIDENCE.filter(field => evidence[field] !== true);
  if (candidate.targetEnvironment === 'production' && failed.length) {
    errors.push('production promotion blocked; missing verified evidence: ' + failed.join(', '));
  }
  if (candidate.targetEnvironment === 'staging' &&
      (evidence.exactHeadCi !== true || evidence.securityScan !== true || evidence.signedProvenance !== true)) {
    errors.push('staging promotion requires exact-head CI, security scan and signed provenance');
  }
  if (candidate.emergencyException === true) {
    errors.push('emergency exceptions require a separate documented human approval workflow');
  }

  return {
    allowed: errors.length === 0,
    targetEnvironment: candidate.targetEnvironment ?? null,
    policyVersion: candidate.policyVersion ?? null,
    missingEvidence: failed,
    errors
  };
}
