const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const hasText = (value) => typeof value === 'string' && value.trim().length > 0;
const fail = (...reasons) => ({ allowed: false, reasons });
const pass = () => ({ allowed: true, reasons: [] });

/**
 * Fail-closed QGS governance policy primitives.
 * These functions evaluate supplied, already-authenticated records. They are
 * not an identity provider, authorization gateway, database, or audit store.
 */
export function evaluateAuditAssignment(input) {
  if (!isObject(input)) return fail('assignment must be an object');
  const { auditorId, controlOwnerId, independentReviewerId, conflicts = [] } = input;
  const reasons = [];
  if (!hasText(auditorId) || !hasText(controlOwnerId) || !hasText(independentReviewerId)) {
    reasons.push('auditor, control owner, and independent reviewer are required');
  }
  if (auditorId && controlOwnerId && auditorId === controlOwnerId) {
    reasons.push('auditor must not be the control owner');
  }
  if (independentReviewerId && [auditorId, controlOwnerId].includes(independentReviewerId)) {
    reasons.push('independent reviewer must be separate from auditor and control owner');
  }
  if (!Array.isArray(conflicts)) reasons.push('conflicts must be an array');
  else {
    for (const conflict of conflicts) {
      if (!isObject(conflict) || !hasText(conflict.principalId) || !hasText(conflict.status)) {
        reasons.push('each conflict requires principalId and status');
        continue;
      }
      if (![auditorId, independentReviewerId].includes(conflict.principalId)) continue;
      if (conflict.status === 'CLEARED') continue;
      if (conflict.status === 'MITIGATED' &&
          hasText(conflict.mitigationEvidenceRef) &&
          hasText(conflict.approvedBy) &&
          ![conflict.principalId, controlOwnerId].includes(conflict.approvedBy)) continue;
      reasons.push(`unresolved or inadequately managed conflict for ${conflict.principalId}`);
    }
  }
  return reasons.length ? { allowed: false, reasons } : pass();
}

/** Verify an approval bundle bound to one exact action and scope. */
export function evaluateApproval(input) {
  if (!isObject(input)) return fail('approval request must be an object');
  const reasons = [];
  const { requestId, actionDigest, scope, requestedBy, requestedAt, executeAt,
    expiresAt, requiredRole, requiredApprovals = 1, approvals, conflicts = [] } = input;
  if (!hasText(requestId) || !/^[a-f0-9]{64}$/i.test(actionDigest ?? '')) {
    reasons.push('request ID and SHA-256 action digest are required');
  }
  if (!hasText(scope)) reasons.push('approval scope is required');
  if (!hasText(requestedBy) || !hasText(requiredRole)) reasons.push('requester and required role are required');
  if (!Number.isInteger(requiredApprovals) || requiredApprovals < 1 || requiredApprovals > 2) {
    reasons.push('requiredApprovals must be 1 or 2');
  }
  const requestTime = Date.parse(requestedAt);
  const actionTime = Date.parse(executeAt);
  const expiryTime = Date.parse(expiresAt);
  if (![requestTime, actionTime, expiryTime].every(Number.isFinite)) reasons.push('request, execution, and expiry timestamps must be valid');
  else {
    if (requestTime >= actionTime) reasons.push('approval must be requested before action execution');
    if (actionTime >= expiryTime) reasons.push('approval must remain valid at action execution');
  }
  if (!Array.isArray(approvals)) reasons.push('approvals must be an array');
  else {
    const accepted = new Set();
    for (const approval of approvals) {
      if (!isObject(approval) || !hasText(approval.principalId)) {
        reasons.push('each approval requires a principal ID');
        continue;
      }
      if (approval.decision === 'REJECT') {
        reasons.push(`approval from ${approval.principalId} was rejected`);
        continue;
      }
      if (approval.decision !== 'APPROVE') continue;
      if (approval.principalId === requestedBy) {
        reasons.push('requester cannot approve their own action');
        continue;
      }
      if (approval.role !== requiredRole || approval.active !== true || approval.verified !== true) {
        reasons.push(`approver ${approval.principalId} lacks an active, verified ${requiredRole} assignment`);
        continue;
      }
      const approvedAt = Date.parse(approval.approvedAt);
      if (!Number.isFinite(approvedAt) || !Number.isFinite(actionTime) || approvedAt < requestTime || approvedAt >= actionTime || approvedAt >= expiryTime) {
        reasons.push(`approval from ${approval.principalId} is not valid before execution`);
        continue;
      }
      if (approval.requestId !== requestId || approval.actionDigest !== actionDigest || approval.scope !== scope) {
        reasons.push(`approval from ${approval.principalId} is not bound to the exact request, action, and scope`);
        continue;
      }
      if (accepted.has(approval.principalId)) {
        reasons.push(`duplicate approval from ${approval.principalId}`);
        continue;
      }
      const conflict = conflicts.find((item) => item?.principalId === approval.principalId && item.status !== 'CLEARED');
      if (conflict) {
        reasons.push(`approver ${approval.principalId} has an unresolved conflict`);
        continue;
      }
      accepted.add(approval.principalId);
    }
    if (accepted.size < requiredApprovals) reasons.push(`requires ${requiredApprovals} distinct eligible approval(s); found ${accepted.size}`);
  }
  return reasons.length ? { allowed: false, reasons } : pass();
}

/** CAPA closure is impossible until all four source-manual conditions pass. */
export function evaluateCapaClosure(input) {
  if (!isObject(input)) return fail('CAPA record must be an object');
  const reasons = [];
  const { ownerId, implementerId, findingOwnerId, controlOwnerId, verifierId,
    verifierRole, verifierActive, verifications, closureEvidenceRef } = input;
  for (const [name, value] of Object.entries({ ownerId, implementerId, findingOwnerId, controlOwnerId, verifierId })) {
    if (!hasText(value)) reasons.push(`${name} is required`);
  }
  if (verifierRole !== 'INDEPENDENT_REVIEWER' || verifierActive !== true) {
    reasons.push('effectiveness verifier must have an active INDEPENDENT_REVIEWER assignment');
  }
  if (verifierId && [ownerId, implementerId, findingOwnerId, controlOwnerId].includes(verifierId)) {
    reasons.push('effectiveness verifier must be independent of CAPA, implementation, finding, and control ownership');
  }
  if (!hasText(closureEvidenceRef)) reasons.push('closure evidence reference is required');
  const required = ['ROOT_CAUSE_VERIFIED', 'ACTION_IMPLEMENTED', 'EVIDENCE_VERIFIED', 'EFFECTIVENESS_CONFIRMED'];
  if (!Array.isArray(verifications)) reasons.push('verifications must be an array');
  else {
    for (const kind of required) {
      const matching = verifications.filter((item) => item?.kind === kind);
      if (matching.some((item) => !Number.isFinite(Date.parse(item?.verifiedAt)))) {
        reasons.push(`${kind} has a verification with an invalid verifiedAt`);
        continue;
      }
      const newest = Math.max(...matching.map((item) => Date.parse(item.verifiedAt)));
      const newestSet = matching.filter((item) => Date.parse(item.verifiedAt) === newest);
      const latest = newestSet.find((item) => item.result !== 'PASS') ?? newestSet[0];
      if (!latest || latest.result !== 'PASS' || !hasText(latest.evidenceRef)) {
        reasons.push(`missing passing, evidence-backed verification: ${kind}`);
      }
      if (latest && latest.verifiedBy !== verifierId) {
        reasons.push(`${kind} must be verified by the assigned independent verifier`);
      }
    }
  }
  return reasons.length ? { allowed: false, reasons } : pass();
}

/** Hard release gate. A failed or missing item is a HOLD, never a warning. */
export function evaluateRelease(input) {
  if (!isObject(input)) return { decision: 'HOLD', reasons: ['release package must be an object'] };
  const reasons = [];
  const gates = [
    'databaseMigrationReviewed', 'databaseIntegrationTestsPassed', 'tenantIsolationTestPassed',
    'leastPrivilegeReviewed', 'auditIntegrityTestPassed', 'externalEvidenceRetentionVerified',
    'trustedIdentityGatewayVerified', 'backupRestoreTestPassed', 'privacyReviewCompleted',
    'independentTechnicalReviewPassed', 'independentGovernanceReviewPassed',
    'controlledPilotAccepted', 'operationalOwnerApprovalRecorded'
  ];
  for (const gate of gates) {
    const evidenceKey = `${gate}EvidenceRef`;
    if (input[gate] !== true || !hasText(input[evidenceKey])) {
      reasons.push(`${gate} is not PASS with a supporting evidence reference`);
    }
  }
  if (input.openHighFindings !== 0) reasons.push('open high-severity findings must be zero');
  if (input.openCriticalFindings !== 0) reasons.push('open critical findings must be zero');
  if (input.releaseAuthorityVerified !== true || !hasText(input.releaseDecisionEvidenceRef)) {
    reasons.push('a verified release authority and recorded decision are required');
  }
  return reasons.length ? { decision: 'HOLD', reasons } : { decision: 'ELIGIBLE_FOR_AUTHORIZED_GO_DECISION', reasons: [] };
}

export function validateEvidenceRecord(record) {
  if (!isObject(record)) return fail('evidence record must be an object');
  const reasons = [];
  for (const key of ['evidenceId','engagementId','sourceId','sourceLocator','collectorId','collectedAt','objectVersion','sha256','classification','retentionRuleId']) {
    if (!hasText(record[key])) reasons.push(`${key} is required`);
  }
  if (record.sha256 !== undefined && !/^[a-f0-9]{64}$/i.test(record.sha256)) reasons.push('sha256 must be a 64-character hexadecimal digest');
  if (record.collectedAt !== undefined && (!hasText(record.collectedAt) || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(record.collectedAt) || !Number.isFinite(Date.parse(record.collectedAt)))) {
    reasons.push('collectedAt must be a UTC ISO timestamp ending in Z');
  }
  const allowedClassifications = ['PUBLIC', 'INTERNAL', 'CONFIDENTIAL', 'RESTRICTED'];
  if (record.classification !== undefined && !allowedClassifications.includes(record.classification)) reasons.push('classification is not an allowed value');
  if (record.personalData !== undefined && typeof record.personalData !== 'boolean') reasons.push('personalData must be a boolean');
  if (record.personalData === true && !hasText(record.lawfulBasis)) reasons.push('personal-data evidence requires a recorded lawfulBasis');
  if (record.reviewerId && record.collectorId && record.reviewerId === record.collectorId) reasons.push('evidence collector cannot be its sole reviewer');
  return reasons.length ? { allowed: false, reasons } : pass();
}
