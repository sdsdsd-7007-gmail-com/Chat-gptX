const STATUSES = new Set(['PASS', 'FAIL', 'UNKNOWN']);
const DECISIONS = new Set(['PROPOSE', 'REJECT', 'ABSTAIN']);

function strings(value) {
  return Array.isArray(value)
    ? [...new Set(value.filter((item) => typeof item === 'string' && item.trim()).map((item) => item.trim()))]
    : [];
}

/**
 * Deterministic, fail-closed comparison of two independently produced assessments.
 * This module evaluates proposals only; it never executes or authorizes changes.
 */
export function evaluateDualCore({ builder, verifier, registeredEvidence = [] } = {}) {
  const evidenceRegistry = new Set(strings(registeredEvidence));
  const issues = [];

  if (!builder || !verifier || typeof builder !== 'object' || typeof verifier !== 'object') {
    return { status: 'UNKNOWN', decision: 'HOLD', issues: ['Both engine assessments are required.'], findings: [] };
  }
  if (!builder.engineId || !verifier.engineId || builder.engineId === verifier.engineId) {
    issues.push('Builder and verifier must have distinct engine identities.');
  }
  if (!DECISIONS.has(builder.decision) || !DECISIONS.has(verifier.decision)) {
    issues.push('Both engines must provide a supported decision.');
  }

  const builderFindings = Array.isArray(builder.findings) ? builder.findings : [];
  const verifierFindings = Array.isArray(verifier.findings) ? verifier.findings : [];
  const verifiedById = new Map(verifierFindings.filter((x) => x && typeof x.id === 'string').map((x) => [x.id, x]));
  const findings = builderFindings.map((finding) => {
    if (!finding || typeof finding.id !== 'string' || !STATUSES.has(finding.status)) {
      issues.push('Builder supplied a malformed finding.');
      return { id: finding?.id ?? null, status: 'UNKNOWN', decision: 'HOLD', evidenceReferences: [] };
    }
    const review = verifiedById.get(finding.id);
    if (!review || review.status !== finding.status) {
      issues.push('Verifier did not independently confirm finding: ' + finding.id);
      return { id: finding.id, status: 'UNKNOWN', decision: 'HOLD', evidenceReferences: [] };
    }
    const refs = strings(finding.evidenceReferences);
    const reviewRefs = strings(review.evidenceReferences);
    const unregistered = refs.filter((ref) => !evidenceRegistry.has(ref));
    const independentlyMissing = refs.filter((ref) => !reviewRefs.includes(ref));
    if (refs.length === 0 || unregistered.length > 0 || independentlyMissing.length > 0) {
      issues.push('Finding evidence is missing, unregistered, or not independently corroborated: ' + finding.id);
      return { id: finding.id, status: 'UNKNOWN', decision: 'HOLD', evidenceReferences: [] };
    }
    return {
      id: finding.id,
      status: finding.status,
      decision: finding.status === 'PASS' ? 'ELIGIBLE_FOR_REVIEW' : 'HOLD',
      evidenceReferences: refs
    };
  });

  if (verifierFindings.some((finding) => !builderFindings.some((candidate) => candidate?.id === finding?.id))) {
    issues.push('Verifier supplied findings that are not present in the builder assessment.');
  }
  if (builder.decision !== verifier.decision) issues.push('Builder and verifier decisions conflict.');
  if (builder.decision !== 'PROPOSE' || verifier.decision !== 'PROPOSE') {
    issues.push('Both engines must propose before a finding can proceed to human review.');
  }
  const hasUnknown = findings.some((finding) => finding.status === 'UNKNOWN');
  const hasFailure = findings.some((finding) => finding.status === 'FAIL');
  const status = issues.length || hasUnknown ? 'UNKNOWN' : hasFailure ? 'FAIL' : 'PASS';
  return {
    status,
    decision: status === 'PASS' ? 'HUMAN_REVIEW_REQUIRED' : 'HOLD',
    issues: [...new Set(issues)],
    findings,
    executionAuthorized: false,
    selfClaimedOk: false
  };
}
