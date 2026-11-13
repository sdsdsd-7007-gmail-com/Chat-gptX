import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateAuditAssignment, evaluateApproval, evaluateCapaClosure, evaluateRelease, validateEvidenceRecord } from '../src/qgs/policy.mjs';

const digest = 'a'.repeat(64);
const baseApproval = {
  requestId: 'REQ-1', actionDigest: digest, scope: 'engagement:ENG-1', requestedBy: 'requester',
  requestedAt: '2026-11-10T09:00:00Z', executeAt: '2026-11-10T10:00:00Z',
  expiresAt: '2026-11-10T11:00:00Z', requiredRole: 'RELEASE_AUTHORITY', requiredApprovals: 1,
  approvals: [{ principalId: 'approver', role: 'RELEASE_AUTHORITY', active: true, verified: true,
    decision: 'APPROVE', approvedAt: '2026-11-10T09:30:00Z', requestId: 'REQ-1', actionDigest: digest, scope: 'engagement:ENG-1' }]
};
const verifications = ['ROOT_CAUSE_VERIFIED','ACTION_IMPLEMENTED','EVIDENCE_VERIFIED','EFFECTIVENESS_CONFIRMED'].map((kind) => ({
  kind, result: 'PASS', verifiedBy: 'independent', verifiedAt: '2026-11-10T09:00:00Z', evidenceRef: `evidence:${kind}`
}));

test('audit assignment rejects auditor/control-owner self-review', () => {
  assert.equal(evaluateAuditAssignment({ auditorId:'a', controlOwnerId:'a', independentReviewerId:'r' }).allowed, false);
});
test('audit assignment accepts distinct roles with no conflicts', () => {
  assert.deepEqual(evaluateAuditAssignment({ auditorId:'a', controlOwnerId:'o', independentReviewerId:'r' }), { allowed:true, reasons:[] });
});
test('audit assignment rejects an unresolved reviewer conflict', () => {
  const result = evaluateAuditAssignment({ auditorId:'a', controlOwnerId:'o', independentReviewerId:'r', conflicts:[{principalId:'r',status:'DECLARED'}] });
  assert.equal(result.allowed, false);
});
test('mitigated conflict requires evidence and independent approval', () => {
  const result = evaluateAuditAssignment({ auditorId:'a', controlOwnerId:'o', independentReviewerId:'r', conflicts:[{principalId:'a',status:'MITIGATED',mitigationEvidenceRef:'EV-1',approvedBy:'o'}] });
  assert.equal(result.allowed, false);
});
test('approval passes only when exact action/scope is approved in advance', () => {
  assert.equal(evaluateApproval(baseApproval).allowed, true);
});
test('approval rejects self-approval', () => {
  const result = evaluateApproval({...baseApproval, approvals:[{...baseApproval.approvals[0],principalId:'requester'}]});
  assert.equal(result.allowed, false);
});
test('approval rejects stale action digest', () => {
  const result = evaluateApproval({...baseApproval, approvals:[{...baseApproval.approvals[0],actionDigest:'b'.repeat(64)}]});
  assert.equal(result.allowed, false);
});
test('approval rejects execution before approval', () => {
  const result = evaluateApproval({...baseApproval, executeAt:'2026-11-10T09:15:00Z'});
  assert.equal(result.allowed, false);
});
test('approval rejects an approval timestamp before the request', () => {
  const result = evaluateApproval({...baseApproval, approvals:[{...baseApproval.approvals[0], approvedAt:'2026-11-10T08:30:00Z'}]});
  assert.equal(result.allowed, false);
});
test('any explicit rejection blocks the approval bundle', () => {
  const result = evaluateApproval({...baseApproval, approvals:[{...baseApproval.approvals[0], decision:'REJECT'}]});
  assert.equal(result.allowed, false);
});
test('two-person approval requires two distinct authorized principals', () => {
  const result = evaluateApproval({...baseApproval, requiredApprovals:2});
  assert.equal(result.allowed, false);
});
test('duplicate approval by same principal does not satisfy two-person control', () => {
  const two = {...baseApproval.approvals[0], approvedAt:'2026-11-10T09:35:00Z'};
  const result = evaluateApproval({...baseApproval, requiredApprovals:2, approvals:[baseApproval.approvals[0],two]});
  assert.equal(result.allowed, false);
});
test('CAPA closure passes only with all four verified conditions and an independent reviewer', () => {
  const result = evaluateCapaClosure({ ownerId:'owner', implementerId:'implementer', findingOwnerId:'finding-owner', controlOwnerId:'control-owner', verifierId:'independent', verifierRole:'INDEPENDENT_REVIEWER', verifierActive:true, verifications, closureEvidenceRef:'EV-CLOSE-1' });
  assert.equal(result.allowed, true);
});
test('CAPA closure rejects missing effectiveness confirmation', () => {
  const result = evaluateCapaClosure({ ownerId:'owner', implementerId:'implementer', findingOwnerId:'finding-owner', controlOwnerId:'control-owner', verifierId:'independent', verifierRole:'INDEPENDENT_REVIEWER', verifierActive:true, verifications:verifications.filter(x=>x.kind!=='EFFECTIVENESS_CONFIRMED'), closureEvidenceRef:'EV-CLOSE-1' });
  assert.equal(result.allowed, false);
});
test('CAPA closure rejects owner self-verification', () => {
  const result = evaluateCapaClosure({ ownerId:'owner', implementerId:'implementer', findingOwnerId:'finding-owner', controlOwnerId:'control-owner', verifierId:'owner', verifierRole:'INDEPENDENT_REVIEWER', verifierActive:true, verifications:verifications.map(x=>({...x,verifiedBy:'owner'})), closureEvidenceRef:'EV-CLOSE-1' });
  assert.equal(result.allowed, false);
});
test('CAPA closure uses latest verification result; later failure blocks closure', () => {
  const newerFailure = {...verifications[3], result:'FAIL', verifiedAt:'2026-11-10T10:00:00Z'};
  const result = evaluateCapaClosure({ ownerId:'owner', implementerId:'implementer', findingOwnerId:'finding-owner', controlOwnerId:'control-owner', verifierId:'independent', verifierRole:'INDEPENDENT_REVIEWER', verifierActive:true, verifications:[...verifications,newerFailure], closureEvidenceRef:'EV-CLOSE-1' });
  assert.equal(result.allowed, false);
});
test('CAPA closure rejects invalid verification timestamps', () => {
  const malformed = verifications.map((item, index) => index === 3 ? {...item, verifiedAt:'not-a-date'} : item);
  const result = evaluateCapaClosure({ ownerId:'owner', implementerId:'implementer', findingOwnerId:'finding-owner', controlOwnerId:'control-owner', verifierId:'independent', verifierRole:'INDEPENDENT_REVIEWER', verifierActive:true, verifications:malformed, closureEvidenceRef:'EV-CLOSE-1' });
  assert.equal(result.allowed, false);
});
test('CAPA closure rejects a failing result tied with a passing result', () => {
  const tiedFailure = {...verifications[3], result:'FAIL'};
  const result = evaluateCapaClosure({ ownerId:'owner', implementerId:'implementer', findingOwnerId:'finding-owner', controlOwnerId:'control-owner', verifierId:'independent', verifierRole:'INDEPENDENT_REVIEWER', verifierActive:true, verifications:[...verifications,tiedFailure], closureEvidenceRef:'EV-CLOSE-1' });
  assert.equal(result.allowed, false);
});
test('release remains HOLD with missing evidence-backed gates', () => {
  assert.equal(evaluateRelease({}).decision, 'HOLD');
});
test('release rejects even a green checklist when a high finding remains open', () => {
  const input = Object.fromEntries(['databaseMigrationReviewed','databaseIntegrationTestsPassed','tenantIsolationTestPassed','leastPrivilegeReviewed','auditIntegrityTestPassed','externalEvidenceRetentionVerified','trustedIdentityGatewayVerified','backupRestoreTestPassed','privacyReviewCompleted','independentTechnicalReviewPassed','independentGovernanceReviewPassed','controlledPilotAccepted','operationalOwnerApprovalRecorded'].flatMap(k => [[k,true],[`${k}EvidenceRef`,`EV:${k}`]]));
  Object.assign(input,{openHighFindings:1,openCriticalFindings:0,releaseAuthorityVerified:true,releaseDecisionEvidenceRef:'EV:GO'});
  assert.equal(evaluateRelease(input).decision, 'HOLD');
});
test('release only becomes eligible when every hard gate has evidence and no high/critical findings remain', () => {
  const input = Object.fromEntries(['databaseMigrationReviewed','databaseIntegrationTestsPassed','tenantIsolationTestPassed','leastPrivilegeReviewed','auditIntegrityTestPassed','externalEvidenceRetentionVerified','trustedIdentityGatewayVerified','backupRestoreTestPassed','privacyReviewCompleted','independentTechnicalReviewPassed','independentGovernanceReviewPassed','controlledPilotAccepted','operationalOwnerApprovalRecorded'].flatMap(k => [[k,true],[`${k}EvidenceRef`,`EV:${k}`]]));
  Object.assign(input,{openHighFindings:0,openCriticalFindings:0,releaseAuthorityVerified:true,releaseDecisionEvidenceRef:'EV:GO'});
  assert.equal(evaluateRelease(input).decision, 'ELIGIBLE_FOR_AUTHORIZED_GO_DECISION');
});
test('evidence validation requires provenance, SHA-256, UTC time and retention', () => {
  const result = validateEvidenceRecord({ evidenceId:'E-1', engagementId:'ENG-1', sourceId:'SRC-1', sourceLocator:'https://example.invalid/source', collectorId:'C-1', collectedAt:'2026-11-10T09:00:00Z', objectVersion:'v1', sha256:digest, classification:'INTERNAL', retentionRuleId:'RET-1' });
  assert.equal(result.allowed, true);
});
test('evidence validation rejects personal data without lawful basis and malformed digest', () => {
  const result = validateEvidenceRecord({ evidenceId:'E-1', engagementId:'ENG-1', sourceId:'SRC-1', sourceLocator:'source', collectorId:'C-1', collectedAt:'2026-11-10T09:00:00Z', objectVersion:'v1', sha256:'bad', classification:'RESTRICTED', retentionRuleId:'RET-1', personalData:true });
  assert.equal(result.allowed, false);
});
test('evidence validation rejects unknown classification values', () => {
  const result = validateEvidenceRecord({ evidenceId:'E-1', engagementId:'ENG-1', sourceId:'SRC-1', sourceLocator:'source', collectorId:'C-1', collectedAt:'2026-11-10T09:00:00Z', objectVersion:'v1', sha256:digest, classification:'FOO', retentionRuleId:'RET-1' });
  assert.equal(result.allowed, false);
});
test('evidence validation rejects non-boolean personalData values', () => {
  const result = validateEvidenceRecord({ evidenceId:'E-1', engagementId:'ENG-1', sourceId:'SRC-1', sourceLocator:'source', collectorId:'C-1', collectedAt:'2026-11-10T09:00:00Z', objectVersion:'v1', sha256:digest, classification:'RESTRICTED', retentionRuleId:'RET-1', personalData:'true' });
  assert.equal(result.allowed, false);
});
