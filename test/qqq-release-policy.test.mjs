import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateReleasePolicy } from '../src/qqq-release-policy.mjs';

const completeEvidence = {
  exactHeadCi: true,
  securityScan: true,
  signedProvenance: true,
  sbom: true,
  independentReview: true,
  ownerApproval: true,
  stagingAcceptance: true,
  rollbackPlanVerified: true
};
const candidate = (overrides = {}) => ({
  targetEnvironment: 'production',
  commitSha: 'a'.repeat(40),
  policyVersion: 'release-policy-v1',
  evidence: { ...completeEvidence },
  ...overrides
});

test('allows a production candidate only when every evidence gate is true', () => {
  assert.equal(evaluateReleasePolicy(candidate()).allowed, true);
});

test('fails closed when production evidence is missing', () => {
  const input = candidate();
  input.evidence.ownerApproval = false;
  const result = evaluateReleasePolicy(input);
  assert.equal(result.allowed, false);
  assert.ok(result.missingEvidence.includes('ownerApproval'));
});

test('requires exact-head CI, security scan and provenance for staging', () => {
  const input = candidate({ targetEnvironment: 'staging' });
  input.evidence.securityScan = false;
  const result = evaluateReleasePolicy(input);
  assert.equal(result.allowed, false);
});

test('does not treat absent evidence as success', () => {
  const result = evaluateReleasePolicy({
    targetEnvironment: 'production',
    commitSha: 'a'.repeat(40),
    policyVersion: 'v1',
    evidence: {}
  });
  assert.equal(result.allowed, false);
});

test('rejects incomplete commit identifiers', () => {
  const result = evaluateReleasePolicy(candidate({ commitSha: 'main' }));
  assert.equal(result.allowed, false);
});

test('requires explicit exception workflow rather than bypassing the gate', () => {
  const result = evaluateReleasePolicy(candidate({ emergencyException: true }));
  assert.equal(result.allowed, false);
});
