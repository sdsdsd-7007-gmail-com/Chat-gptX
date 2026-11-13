const POLICIES = Object.freeze({
  '1.0.0': Object.freeze({
    policyVersion: '1.0.0',
    requiredEvidence: Object.freeze({
      analysis: Object.freeze([]),
      staging: Object.freeze(['exactHeadCi', 'securityScan', 'signedProvenance']),
      production: Object.freeze([
        'exactHeadCi',
        'securityScan',
        'signedProvenance',
        'sbom',
        'independentReview',
        'ownerApproval',
        'stagingAcceptance',
        'rollbackPlanVerified'
      ])
    })
  })
});

export function evaluateReleasePolicy(candidate = {}) {
  const errors = [];
  const targetEnvironment = candidate.targetEnvironment;
  const validEnvironment = ['analysis', 'staging', 'production'].includes(targetEnvironment);

  if (!validEnvironment) {
    errors.push('targetEnvironment must be analysis, staging, or production');
  }

  if (typeof candidate.commitSha !== 'string' || !/^[a-f0-9]{40}$/i.test(candidate.commitSha)) {
    errors.push('commitSha must be a full 40-character commit SHA');
  }

  const requestedPolicyVersion = candidate.policyVersion;
  const hasSupportedPolicy = typeof requestedPolicyVersion === 'string' &&
    Object.prototype.hasOwnProperty.call(POLICIES, requestedPolicyVersion);
  const policy = hasSupportedPolicy ? POLICIES[requestedPolicyVersion] : undefined;

  if (!policy) {
    errors.push('policyVersion must identify a supported release policy');
  }

  const requiredEvidence = validEnvironment && policy
    ? policy.requiredEvidence[targetEnvironment]
    : [];

  const evidence = candidate.evidence;
  if (requiredEvidence.length > 0 &&
      (!evidence || typeof evidence !== 'object' || Array.isArray(evidence))) {
    errors.push('evidence object is required for this target environment');
  }

  const evidenceObject = evidence && typeof evidence === 'object' && !Array.isArray(evidence)
    ? evidence
    : {};

  const missingEvidence = requiredEvidence.filter(field => evidenceObject[field] !== true);

  for (const field of requiredEvidence) {
    if (typeof evidenceObject[field] !== 'boolean') {
      errors.push('evidence.' + field + ' must be an explicit boolean');
    }
  }

  if (missingEvidence.length > 0 && targetEnvironment !== 'analysis') {
    errors.push(targetEnvironment + ' promotion blocked; missing verified evidence: ' + missingEvidence.join(', '));
  }

  if (candidate.emergencyException === true) {
    errors.push('emergency exceptions require a separate documented human approval workflow');
  }

  return {
    allowed: errors.length === 0,
    targetEnvironment: targetEnvironment ?? null,
    requestedPolicyVersion: requestedPolicyVersion ?? null,
    policyVersion: policy?.policyVersion ?? null,
    missingEvidence,
    errors
  };
}
