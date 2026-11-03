import { createHash } from 'node:crypto';
import { verifySignedEvidence } from './evidence-integrity.mjs';

const transitions = {
  REQUESTED: new Set(['ACTIVE', 'REJECTED']),
  ACTIVE: new Set(['SUSPENDED', 'REVOKED', 'EXPIRED']),
  SUSPENDED: new Set(['ACTIVE', 'REVOKED']),
  EXPIRED: new Set(['REVOKED']),
  REJECTED: new Set(),
  REVOKED: new Set()
};
const roles = new Set(['KEY_CUSTODIAN', 'SECURITY_APPROVER', 'INDEPENDENT_REVIEWER', 'AUDITOR']);
const iso = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v) && new Date(v).toISOString() === v;
const hash = (v) => createHash('sha256').update(JSON.stringify(v)).digest('hex');

function fail(reason) { return { valid: false, reason }; }

/** Pure policy transition. Persist returned records in an externally controlled, append-only store. */
export function transitionKey(record, request, policy = {}) {
  if (!record || !request || typeof request !== 'object') return fail('INVALID_INPUT');
  const { action, actorId, approvals = [], at } = request;
  if (!iso(at) || typeof actorId !== 'string' || !actorId) return fail('INVALID_ACTOR_OR_TIME');
  if (!transitions[record.status]?.has(action)) return fail('ILLEGAL_KEY_STATE_TRANSITION');
  const required = action === 'ACTIVE' ? 2 : 1;
  if (!Array.isArray(approvals) || approvals.length < required) return fail('INSUFFICIENT_APPROVALS');
  const identities = approvals.map((a) => a?.approverId);
  if (identities.some((id) => typeof id !== 'string' || !id) || new Set(identities).size !== identities.length) return fail('APPROVERS_MUST_BE_DISTINCT');
  if (identities.includes(record.subjectId)) return fail('KEY_SUBJECT_CANNOT_APPROVE_OWN_KEY');
  if (identities.includes(actorId) && policy.requireSeparationOfDuties !== false) return fail('REQUESTER_CANNOT_APPROVE_OWN_REQUEST');
  const requiredRole = action === 'ACTIVE' ? 'SECURITY_APPROVER' : 'KEY_CUSTODIAN';
  if (approvals.some((a) => a.role !== requiredRole || a.verified !== true)) return fail('APPROVAL_ROLE_OR_VERIFICATION_INVALID');
  if (action === 'ACTIVE') {
    if (!record.publicKeyFingerprint || !/^[a-f0-9]{64}$/.test(record.publicKeyFingerprint)) return fail('PUBLIC_KEY_FINGERPRINT_REQUIRED');
    if (!iso(record.validFrom) || !iso(record.validUntil) || record.validUntil <= record.validFrom || at < record.validFrom || at >= record.validUntil) return fail('INVALID_KEY_VALIDITY_WINDOW');
  }
  const next = { ...record, status: action, updatedAt: at, lastTransition: { action, actorId, approvals, at } };
  return { valid: true, record: next, transitionHash: hash(next) };
}

export function authorizeReviewer({ reviewer, evidence, scope, at } = {}) {
  if (!reviewer || !evidence || !iso(at) || typeof scope !== 'string' || !scope) return fail('INVALID_REVIEW_AUTHORIZATION_INPUT');
  if (reviewer.status !== 'ACTIVE' || reviewer.verified !== true) return fail('REVIEWER_NOT_ACTIVE_VERIFIED');
  if (!Array.isArray(reviewer.roles) || !reviewer.roles.includes('INDEPENDENT_REVIEWER')) return fail('REVIEWER_ROLE_MISSING');
  if (!Array.isArray(reviewer.scopes) || !reviewer.scopes.includes(scope)) return fail('REVIEWER_SCOPE_MISSING');
  if (reviewer.userId === evidence.ownerId) return fail('OWNER_CANNOT_REVIEW_OWN_EVIDENCE');
  if (!iso(reviewer.validFrom) || !iso(reviewer.validUntil) || at < reviewer.validFrom || at >= reviewer.validUntil) return fail('REVIEWER_AUTHORIZATION_OUTSIDE_VALIDITY');
  if (reviewer.revokedAt !== undefined && (!iso(reviewer.revokedAt) || reviewer.revokedAt <= at)) return fail('REVIEWER_AUTHORIZATION_REVOKED');
  return { valid: true, reason: 'REVIEWER_AUTHORIZED_FOR_DECLARED_SCOPE', reviewerId: reviewer.userId, scope };
}

export function decideEvidence({ evidence, reviewer, scope, at, envelope, artifactBytes, trustRegistry, decision, rationale } = {}) {
  const auth = authorizeReviewer({ reviewer, evidence, scope, at });
  if (!auth.valid) return auth;
  const integrityResult = verifySignedEvidence({ envelope, artifactBytes, trustRegistry, now: at });
  if (!integrityResult.valid) return fail('CRYPTOGRAPHIC_INTEGRITY_CHECK_FAILED:' + integrityResult.reason);
  if (!['APPROVE', 'REJECT', 'REQUEST_CHANGES'].includes(decision)) return fail('INVALID_EVIDENCE_DECISION');
  if (typeof rationale !== 'string' || rationale.trim().length < 12) return fail('REVIEW_RATIONALE_TOO_SHORT');
  return {
    valid: true,
    decision: {
      evidenceId: evidence.evidenceId,
      reviewerId: reviewer.userId,
      scope,
      decision,
      rationale: rationale.trim(),
      integrityArtifactSha256: integrityResult.artifactSha256,
      decidedAt: at,
      approvalScope: 'EVIDENCE_REVIEW_ONLY'
    }
  };
}
