import test from 'node:test';
import assert from 'node:assert/strict';
import { validateIndependentReviewRecord } from '../src/qqq-independent-review.mjs';

function makeReview(overrides = {}) {
  return {
    schema_version: '1.0',
    review_id: 'REV-001',
    decision_id: 'WD-001',
    artifact_ref: 'git:docs/decision.md',
    artifact_version: 'v1.0',
    artifact_sha256: 'a'.repeat(64),
    impact_class: 'HIGH',
    reviewed_at: '2026-11-09T10:00:00Z',
    author_principal_id: 'principal:author-1',
    reviewer_principal_id: 'principal:reviewer-2',
    reviewer_kind: 'HUMAN',
    reviewer_role: 'INDEPENDENT_REVIEWER',
    review_scope: ['CLAIM_ACCURACY', 'SOURCE_PROVENANCE', 'LOGIC_AND_ASSUMPTIONS', 'SAFETY', 'LEGAL_AND_RIGHTS'],
    identity_check: { status: 'VERIFIED', verification_ref: 'identity-check:001' },
    independence_check: { status: 'PASS', assessment_ref: 'independence-check:001' },
    conflict_of_interest: { status: 'NONE' },
    findings: [
      { finding_id: 'F-001', severity: 'LOW', status: 'ADDRESSED', summary: 'A minor wording issue was corrected.', evidence_refs: ['EV-001'] }
    ],
    outcome: 'PASS',
    attestation: 'I reviewed the exact artifact digest and recorded the findings and limitations.',
    ...overrides
  };
}

test('accepts a complete PASS review bound to an exact artifact and distinct human reviewer', () => {
  const review = makeReview();
  const result = validateIndependentReviewRecord(review, {
    expectedArtifactSha256: 'a'.repeat(64),
    expectedDecisionId: 'WD-001',
    knownEvidenceIds: new Set(['EV-001'])
  });
  assert.equal(result.valid, true, result.errors.join('\n'));
  assert.equal(result.canCountAsIndependentReview, true);
});

test('rejects reviewer identity equal to the author identity', () => {
  const result = validateIndependentReviewRecord(makeReview({ reviewer_principal_id: 'principal:author-1' }));
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.includes('must be different')));
});

test('rejects an AI reviewer as a substitute for human review', () => {
  const result = validateIndependentReviewRecord(makeReview({ reviewer_kind: 'AI_AGENT' }));
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.includes('must be HUMAN')));
});

test('binds review to the expected artifact digest', () => {
  const result = validateIndependentReviewRecord(makeReview(), { expectedArtifactSha256: 'b'.repeat(64) });
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.includes('does not match the expected artifact')));
});

test('binds review to the expected decision ID', () => {
  const result = validateIndependentReviewRecord(makeReview(), { expectedDecisionId: 'WD-OTHER' });
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.includes('does not match expected decision')));
});

test('PASS requires a verified identity-check reference', () => {
  const review = makeReview({ identity_check: { status: 'UNKNOWN', verification_ref: 'identity-check:001' } });
  const result = validateIndependentReviewRecord(review);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.includes('VERIFIED identity-check')));
});

test('PASS requires a passing independence assessment', () => {
  const review = makeReview({ independence_check: { status: 'UNKNOWN', assessment_ref: 'independence-check:001' } });
  const result = validateIndependentReviewRecord(review);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.includes('PASS independence assessment')));
});

test('PASS is blocked by declared or unresolved conflict of interest', () => {
  const review = makeReview({ conflict_of_interest: { status: 'DISCLOSED', details: 'Reviewer has a material prior involvement.' } });
  const result = validateIndependentReviewRecord(review);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.includes('no unresolved or disclosed conflict')));
});

test('PASS cannot hide an open HIGH finding', () => {
  const review = makeReview({
    findings: [{ finding_id: 'F-HIGH', severity: 'HIGH', status: 'OPEN', summary: 'A material issue remains unresolved.', evidence_refs: ['EV-001'] }]
  });
  const result = validateIndependentReviewRecord(review);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.includes('OPEN HIGH or CRITICAL findings')));
});

test('PASS_WITH_FINDINGS may retain non-high open findings but is not an unconditional PASS', () => {
  const review = makeReview({
    outcome: 'PASS_WITH_FINDINGS',
    findings: [{ finding_id: 'F-MED', severity: 'MEDIUM', status: 'OPEN', summary: 'A non-blocking issue remains tracked.', evidence_refs: ['EV-001'] }]
  });
  const result = validateIndependentReviewRecord(review);
  assert.equal(result.valid, true, result.errors.join('\n'));
  assert.equal(result.canCountAsIndependentReview, false);
});

test('rejects a finding reference not present in the supplied evidence registry', () => {
  const result = validateIndependentReviewRecord(makeReview(), { knownEvidenceIds: new Set(['EV-OTHER']) });
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.includes('unknown evidence EV-001')));
});

test('requires disposition references for accepted risk findings', () => {
  const review = makeReview({
    findings: [{ finding_id: 'F-RISK', severity: 'MEDIUM', status: 'ACCEPTED_RISK', summary: 'A residual risk is accepted.', evidence_refs: ['EV-001'] }]
  });
  const result = validateIndependentReviewRecord(review);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.includes('disposition_ref')));
});

test('rejects duplicate finding identifiers', () => {
  const review = makeReview({
    findings: [
      { finding_id: 'F-1', severity: 'LOW', status: 'ADDRESSED', summary: 'First.', evidence_refs: [] },
      { finding_id: 'F-1', severity: 'INFO', status: 'ADDRESSED', summary: 'Duplicate.', evidence_refs: [] }
    ]
  });
  const result = validateIndependentReviewRecord(review);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.includes('finding_id duplicates F-1')));
});

test('REQUEST_CHANGES can record open high-severity findings without claiming a pass', () => {
  const review = makeReview({
    outcome: 'REQUEST_CHANGES',
    findings: [{ finding_id: 'F-CRIT', severity: 'CRITICAL', status: 'OPEN', summary: 'A critical requirement is not met.', evidence_refs: [] }]
  });
  const result = validateIndependentReviewRecord(review);
  assert.equal(result.valid, true, result.errors.join('\n'));
  assert.equal(result.canCountAsIndependentReview, false);
});

test('does not claim identity or reviewer independence was verified by this structural validator', () => {
  const result = validateIndependentReviewRecord(makeReview());
  assert.equal(result.valid, true);
  assert.ok(result.assuranceScope.includes('REQUIRE_EXTERNAL_VERIFICATION'));
});

test('accepts a UTC reviewed_at timestamp with fractional seconds', () => {
  const result = validateIndependentReviewRecord(makeReview({ reviewed_at: '2026-11-09T10:00:00.123Z' }));
  assert.equal(result.valid, true, result.errors.join('\\n'));
});

test('accepts a UTC reviewed_at timestamp with fractional seconds', () => {
  const result = validateIndependentReviewRecord(makeReview({ reviewed_at: '2026-11-09T10:00:00.123Z' }));
  assert.equal(result.valid, true, result.errors.join('\n'));
});

test('rejects impossible calendar dates in reviewed_at', () => {
  const result = validateIndependentReviewRecord(makeReview({ reviewed_at: '2026-02-30T00:00:00Z' }));
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.includes('valid UTC ISO-8601 timestamp')));
});
