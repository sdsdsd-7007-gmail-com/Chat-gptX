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
  policyVersion: '1.0.0',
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

test('allows a minimal staging candidate with only staging evidence', () => {
  const result = evaluateReleasePolicy(candidate({
    targetEnvironment: 'staging',
    evidence: {
      exactHeadCi: true,
      securityScan: true,
      signedProvenance: true
    }
  }));
  assert.equal(result.allowed, true);
  assert.deepEqual(result.missingEvidence, []);
  assert.equal(result.policyVersion, '1.0.0');
});

test('allows an analysis candidate without evidence', () => {
  const result = evaluateReleasePolicy(candidate({
    targetEnvironment: 'analysis',
    evidence: undefined
  }));
  assert.equal(result.allowed, true);
  assert.deepEqual(result.missingEvidence, []);
  assert.equal(result.policyVersion, '1.0.0');
});

test('rejects unsupported policy versions even when all evidence is present', () => {
  const result = evaluateReleasePolicy(candidate({ policyVersion: 'unknown' }));
  assert.equal(result.allowed, false);
  assert.equal(result.policyVersion, null);
  assert.ok(result.errors.some(error => error.includes('supported release policy')));
});

test('rejects inherited object property names without throwing', () => {
  for (const policyVersion of ['constructor', 'toString', '__proto__']) {
    assert.doesNotThrow(() => {
      const result = evaluateReleasePolicy(candidate({ policyVersion }));
      assert.equal(result.allowed, false);
      assert.equal(result.policyVersion, null);
      assert.ok(result.errors.some(error => error.includes('supported release policy')));
    });
  }
});

test('requires exact-head CI, security scan and provenance for staging', () => {
  const input = candidate({
    targetEnvironment: 'staging',
    evidence: {
      exactHeadCi: true,
      securityScan: false,
      signedProvenance: true
    }
  });
  const result = evaluateReleasePolicy(input);
  assert.equal(result.allowed, false);
  assert.ok(result.missingEvidence.includes('securityScan'));
});

test('does not treat absent production evidence as success', () => {
  const result = evaluateReleasePolicy({
    targetEnvironment: 'production',
    commitSha: 'a'.repeat(40),
    policyVersion: '1.0.0'
  });
  assert.equal(result.allowed, false);
  assert.ok(result.errors.some(error => error.includes('evidence object is required')));
});

test('rejects incomplete commit identifiers', () => {
  const result = evaluateReleasePolicy(candidate({ commitSha: 'main' }));
  assert.equal(result.allowed, false);
});

test('requires explicit exception workflow rather than bypassing the gate', () => {
  const result = evaluateReleasePolicy(candidate({ emergencyException: true }));
  assert.equal(result.allowed, false);
});
