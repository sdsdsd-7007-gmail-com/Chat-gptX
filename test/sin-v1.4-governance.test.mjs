import test from 'node:test';
import { generateKeyPairSync, sign } from 'node:crypto';
import { canonicalize, sha256 } from '../src/sin/evidence-integrity.mjs';
import assert from 'node:assert/strict';
import { transitionKey, authorizeReviewer, decideEvidence } from '../src/sin/trust-governance.mjs';
import { appendAuditEvent, verifyAuditChain } from '../src/sin/audit-chain.mjs';

const at = '2026-11-03T12:00:00.000Z';
const key = { keyId: 'k1', subjectId: 'person-k', status: 'REQUESTED', publicKeyFingerprint: 'a'.repeat(64), validFrom: '2026-11-03T00:00:00.000Z', validUntil: '2027-11-03T00:00:00.000Z' };
const approvals = [
  { approverId: 'security-1', role: 'SECURITY_APPROVER', verified: true },
  { approverId: 'security-2', role: 'SECURITY_APPROVER', verified: true }
];

test('key activation requires two distinct verified approvers', () => {
  assert.equal(transitionKey(key, { action: 'ACTIVE', actorId: 'requester', approvals: approvals.slice(0,1), at }).reason, 'INSUFFICIENT_APPROVALS');
  assert.equal(transitionKey(key, { action: 'ACTIVE', actorId: 'requester', approvals, at }).valid, true);
});
test('key activation rejects requester self-approval and key-subject approval', () => {
  assert.equal(transitionKey(key, { action: 'ACTIVE', actorId: 'security-1', approvals, at }).reason, 'REQUESTER_CANNOT_APPROVE_OWN_REQUEST');
  const own = [{ ...approvals[0], approverId: 'person-k' }, approvals[1]];
  assert.equal(transitionKey(key, { action: 'ACTIVE', actorId: 'requester', approvals: own, at }).reason, 'KEY_SUBJECT_CANNOT_APPROVE_OWN_KEY');
});
test('key activation rejects malformed validity and invalid approval role', () => {
  assert.equal(transitionKey({ ...key, validUntil: key.validFrom }, { action: 'ACTIVE', actorId: 'requester', approvals, at }).reason, 'INVALID_KEY_VALIDITY_WINDOW');
  const bad = [{ ...approvals[0], role: 'AUDITOR' }, approvals[1]];
  assert.equal(transitionKey(key, { action: 'ACTIVE', actorId: 'requester', approvals: bad, at }).reason, 'APPROVAL_ROLE_OR_VERIFICATION_INVALID');
});
test('revocation is terminal and suspended keys require controlled reactivation', () => {
  const active = { ...key, status: 'ACTIVE' };
  const revoked = transitionKey(active, { action: 'REVOKED', actorId: 'custodian', approvals: [{ approverId: 'custodian-2', role: 'KEY_CUSTODIAN', verified: true }], at });
  assert.equal(revoked.valid, true);
  assert.equal(transitionKey(revoked.record, { action: 'ACTIVE', actorId: 'requester', approvals, at }).reason, 'ILLEGAL_KEY_STATE_TRANSITION');
  assert.equal(transitionKey({ ...active, status: 'SUSPENDED' }, { action: 'ACTIVE', actorId: 'requester', approvals, at }).valid, true);
});
test('unknown transitions and duplicate approvers fail closed', () => {
  assert.equal(transitionKey(key, { action: 'PURGE', actorId: 'x', approvals, at }).reason, 'ILLEGAL_KEY_STATE_TRANSITION');
  const dup = [approvals[0], { ...approvals[1], approverId: approvals[0].approverId }];
  assert.equal(transitionKey(key, { action: 'ACTIVE', actorId: 'requester', approvals: dup, at }).reason, 'APPROVERS_MUST_BE_DISTINCT');
});
const evidence = { evidenceId: 'ev1', ownerId: 'author1' };
const reviewer = { userId: 'reviewer1', status: 'ACTIVE', verified: true, roles: ['INDEPENDENT_REVIEWER'], scopes: ['SIN'], validFrom: '2026-01-01T00:00:00.000Z', validUntil: '2027-01-01T00:00:00.000Z' };
const artifactBytes = Buffer.from('signed evidence artifact');
const { publicKey, privateKey } = generateKeyPairSync('ed25519');
const publicKeyPem = publicKey.export({ type: 'spki', format: 'pem' });
const signedPayload = {
  evidenceId: 'ev1', claimId: 'claim1', system: 'SIN', componentVersion: '1.4.0-draft',
  artifactSha256: sha256(artifactBytes), observedAt: at, environment: 'CI', result: 'PASS',
  ownerId: 'author1', reviewerId: 'reviewer1', decision: 'REVIEW_RECORDED'
};
const keyId = 'reviewer-key-1';
const algorithm = 'Ed25519';
const envelope = { payload: signedPayload, signature: { keyId, algorithm,
  value: sign(null, Buffer.from(canonicalize({ keyId, algorithm, payload: signedPayload })), privateKey).toString('base64') } };
const trustRegistry = [{ keyId, subjectId: 'reviewer1', publicKeyPem, roles: ['INDEPENDENT_REVIEWER'],
  trusted: true, status: 'ACTIVE', validFrom: '2026-01-01T00:00:00.000Z', validUntil: '2027-01-01T00:00:00.000Z' }];
test('reviewer must be active, verified, independent, in scope and within validity', () => {
  assert.equal(authorizeReviewer({ reviewer, evidence, scope: 'SIN', at }).valid, true);
  assert.equal(authorizeReviewer({ reviewer: { ...reviewer, userId: 'author1' }, evidence, scope: 'SIN', at }).reason, 'OWNER_CANNOT_REVIEW_OWN_EVIDENCE');
  assert.equal(authorizeReviewer({ reviewer: { ...reviewer, scopes: ['OTHER'] }, evidence, scope: 'SIN', at }).reason, 'REVIEWER_SCOPE_MISSING');
  assert.equal(authorizeReviewer({ reviewer: { ...reviewer, status: 'REVOKED' }, evidence, scope: 'SIN', at }).reason, 'REVIEWER_NOT_ACTIVE_VERIFIED');
});
test('evidence decision requires integrity pass and meaningful rationale', () => {
  const signed = { envelope, artifactBytes, trustRegistry };
  assert.equal(decideEvidence({ evidence, reviewer, scope: 'SIN', at, ...signed, decision: 'APPROVE', rationale: 'All evidence checks were reviewed.' }).valid, true);
  const altered = structuredClone(envelope);
  altered.payload.decision = 'PRODUCTION_RELEASE';
  assert.equal(decideEvidence({ evidence, reviewer, scope: 'SIN', at, ...signed, envelope: altered, decision: 'APPROVE', rationale: 'All evidence checks were reviewed.' }).reason, 'CRYPTOGRAPHIC_INTEGRITY_CHECK_FAILED:SIGNATURE_INVALID');
  assert.equal(decideEvidence({ evidence, reviewer, scope: 'SIN', at, ...signed, decision: 'APPROVE', rationale: 'ok' }).reason, 'REVIEW_RATIONALE_TOO_SHORT');
});
test('audit chain validates empty and appended ledgers', () => {
  let events = [];
  let result = appendAuditEvent(events, { type: 'KEY_REQUESTED', actor: 'operator', at });
  assert.equal(result.valid, true);
  events = result.events;
  result = appendAuditEvent(events, { type: 'EVIDENCE_REVIEWED', actor: 'reviewer', at });
  events = result.events;
  assert.equal(verifyAuditChain(events).valid, true);
  assert.equal(verifyAuditChain(events).count, 2);
});
test('audit chain detects tampering, reordering and missing links', () => {
  let r = appendAuditEvent([], { type: 'A', at });
  r = appendAuditEvent(r.events, { type: 'B', at });
  const altered = structuredClone(r.events);
  altered[0].event.type = 'ALTERED';
  assert.equal(verifyAuditChain(altered).reason, 'AUDIT_EVENT_TAMPERED');
  assert.equal(verifyAuditChain([r.events[1], r.events[0]]).reason, 'AUDIT_CHAIN_LINK_INVALID');
  assert.equal(verifyAuditChain([r.events[0]]).valid, true);
});
test('append refuses to extend a corrupted ledger', () => {
  const r = appendAuditEvent([], { type: 'A', at });
  const altered = structuredClone(r.events);
  altered[0].event.type = 'B';
  assert.equal(appendAuditEvent(altered, { type: 'C', at }).reason, 'EXISTING_AUDIT_CHAIN_INVALID');
});
