import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { buildEvidenceLedgerSnapshot, canonicalEvidenceJson } from '../src/qqq-evidence-ledger.mjs';
import { buildTrustedEvidenceManifest } from '../src/qqq-wisdom-evidence-manifest.mjs';

const manifestSchema = JSON.parse(readFileSync(new URL('../schemas/qqq-trusted-evidence-manifest.v1.schema.json', import.meta.url), 'utf8'));
const manifestAjv = new Ajv2020({ allErrors: true, strict: false });
addFormats(manifestAjv);
const validateManifest = manifestAjv.compile(manifestSchema);

const NOW = '2026-11-09T12:00:00Z';
const bytesById = new Map([
  ['SRC-1', Buffer.from('captured evidence one')],
  ['SRC-2', Buffer.from('captured evidence two')]
]);
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const ledgerSnapshotDigest = ledger => digest(Buffer.from(canonicalEvidenceJson(ledger), 'utf8'));

function source(id, origin, bytes) {
  return {
    source_id: id,
    publisher: 'Publisher ' + id,
    canonical_url: 'https://example.org/' + id,
    source_type: 'OFFICIAL_STATEMENT',
    observed_at: '2026-11-09T11:40:00Z',
    retrieved_at: '2026-11-09T11:50:00Z',
    source_origin_id: origin,
    dependency_status: 'ORIGINAL',
    derived_from: [],
    content_sha256: digest(bytes),
    capture_ref: 'capture:' + id,
    independence: {
      status: 'INDEPENDENT',
      review_status: 'PASS',
      reviewer_role: 'SOURCE_REVIEWER',
      review_reference: 'source-review:' + id
    }
  };
}

function makeLedger() {
  const entry = {
    entry_id: 'ENTRY-1',
    claim_id: 'CLAIM-1',
    entry_type: 'OBSERVATION',
    recorded_at: '2026-11-09T11:55:00Z',
    recorded_by_role: 'ANALYST',
    statement: 'Two sources support the recorded statement.',
    epistemic_class: 'OBSERVED_FACT',
    supporting_source_ids: ['SRC-1', 'SRC-2'],
    contradicting_source_ids: [],
    verification_status: 'CORROBORATED',
    confidence_notes: 'Two distinct source origins are used in this synthetic test.',
    verification_review: {
      status: 'PASS',
      reviewer_role: 'EVIDENCE_REVIEWER',
      review_reference: 'evidence-review:1'
    },
    supersedes_entry_ids: []
  };
  return buildEvidenceLedgerSnapshot({
    ledger_id: 'LEDGER-1',
    created_at: '2026-11-09T11:55:00Z',
    sources: [
      source('SRC-1', 'ORIGIN-1', bytesById.get('SRC-1')),
      source('SRC-2', 'ORIGIN-2', bytesById.get('SRC-2'))
    ],
    entries: [entry]
  });
}

function makeDecision() {
  const options = [
    { option_id: 'OPT-1', title: 'Proceed with a limited review', option_kind: 'PROPOSED_ACTION', description: 'Use a bounded review-only step.', benefits: ['Produces a review record'], harms: [], reversibility: 'HIGH', dependencies: [], evidence_refs: ['SRC-1', 'SRC-2'] },
    { option_id: 'OPT-2', title: 'Defer', option_kind: 'DEFER', description: 'Keep the current state while evidence is gathered.', benefits: ['Avoids premature action'], harms: [], reversibility: 'HIGH', dependencies: [], evidence_refs: ['SRC-1'] }
  ];
  const hard_gates = ['LEGAL','SAFETY','HUMAN_DIGNITY','RIGHTS_PRIVACY','FAIRNESS','AUTHORIZATION','ACCOUNTABILITY','SUSTAINABILITY','PROPORTIONALITY','REVERSIBILITY']
    .map((category, index) => ({ gate_id: 'G-' + index, category, outcome: 'PASS', rationale: 'The contract test fixture records a pass.', evidence_refs: ['SRC-1'] }));
  return {
    schema_version: '1.0',
    decision_id: 'DECISION-1',
    created_at: NOW,
    decision_question: 'May the evidence package proceed to human review?',
    impact_class: 'MEDIUM',
    owner_role: 'DECISION_OWNER',
    evidence: [
      { evidence_id: 'SRC-1', epistemic_class: 'FACT', summary: 'Captured evidence one.', source_ref: 'capture:SRC-1', observed_at: '2026-11-09T11:40:00Z', retrieved_at: '2026-11-09T11:50:00Z' },
      { evidence_id: 'SRC-2', epistemic_class: 'FACT', summary: 'Captured evidence two.', source_ref: 'capture:SRC-2', observed_at: '2026-11-09T11:40:00Z', retrieved_at: '2026-11-09T11:50:00Z' }
    ],
    assumptions: [{ assumption_id: 'A-1', statement: 'The test clock is trusted.', impact_if_wrong: 'The adapter blocks manifest creation.' }],
    stakeholders: [{ stakeholder_group: 'Reviewers', impact_summary: 'Review the evidence package.', consultation_status: 'CONSULTED' }],
    options,
    hard_gates,
    review: { independent_review_status: 'PASS', reviewer_role: 'INDEPENDENT_REVIEWER', review_reference: 'review:1' },
    recommendation: { disposition: 'READY_FOR_HUMAN_REVIEW', selected_option_id: 'OPT-1', rationale: 'The contract fixture is internally consistent.', confidence_statement: 'Synthetic test only.' }
  };
}

function makeReview(decision) {
  const decisionDigest = digest(Buffer.from(canonicalEvidenceJson(decision)));
  return {
    schema_version: '1.0',
    review_id: 'REVIEW-1',
    decision_id: decision.decision_id,
    artifact_ref: 'decision:DECISION-1',
    artifact_version: '1.0',
    artifact_sha256: decisionDigest,
    impact_class: 'MEDIUM',
    reviewed_at: NOW,
    author_principal_id: 'principal:author',
    reviewer_principal_id: 'principal:reviewer',
    reviewer_kind: 'HUMAN',
    reviewer_role: 'INDEPENDENT_REVIEWER',
    review_scope: ['CLAIM_ACCURACY','SOURCE_PROVENANCE','LOGIC_AND_ASSUMPTIONS','SAFETY','LEGAL_AND_RIGHTS'],
    identity_check: { status: 'VERIFIED', verification_ref: 'identity:reviewer' },
    independence_check: { status: 'PASS', assessment_ref: 'independence:reviewer' },
    conflict_of_interest: { status: 'NONE' },
    findings: [],
    outcome: 'PASS',
    attestation: 'Synthetic contract-test attestation.'
  };
}

function fixture(overrides = {}) {
  const ledger = makeLedger();
  const decision = makeDecision();
  const review = makeReview(decision);
  const retentionCalls = [];
  const artifactStore = {
    async readImmutableCapture({ sourceId }) {
      return { sourceId, captureRef: 'capture:' + sourceId, bytes: bytesById.get(sourceId), immutableVersionId: 'object-version-' + sourceId };
    },
    async verifyComplianceRetention(input) {
      const { immutableVersionId } = input;
      retentionCalls.push({ immutableVersionId, sourceId: input.sourceId, captureRef: input.captureRef });
      return {
        valid: true,
        objectVersionId: immutableVersionId,
        mode: 'COMPLIANCE',
        retainUntil: '2027-11-09T12:00:00Z'
      };
    }
  };
  const trustedClock = { async now() { return NOW; } };
  const anchorCalls = [];
  const ledgerAnchorVerifier = {
    async verifySnapshot(input) {
      anchorCalls.push({ ...input });
      const valid = input.expectedSnapshotSha256 === input.observedSnapshotSha256;
      return { valid, ledgerId: input.ledgerId, headHash: input.expectedLedgerHeadHash, snapshotSha256: valid ? input.observedSnapshotSha256 : '0'.repeat(64) };
    }
  };
  const identityVerifier = {
    async verifyIndependentReviewer(input) {
      return {
        verified: true,
        principalId: input.reviewerPrincipalId,
        authorPrincipalId: input.authorPrincipalId,
        decisionId: input.decisionId,
        artifactSha256: input.artifactSha256,
        independence: 'PASS',
        conflictOfInterest: 'NONE'
      };
    }
  };
  return {
    ledger,
    decision,
    review,
    expectedLedgerHeadHash: ledger.head_hash,
    expectedLedgerSnapshotSha256: ledgerSnapshotDigest(ledger),
    proposalAuthorPrincipalId: 'principal:author',
    artifactStore,
    retentionCalls,
    trustedClock,
    identityVerifier,
    ledgerAnchorVerifier,
    anchorCalls,
    validityPolicy: { policyId: 'EV-POLICY-1', maxSourceAgeMs: 86400000, maxReviewAgeMs: 86400000, validityMs: 3600000, maxValidityMs: 86400000 },
    ...overrides
  };
}

test('builds the exact six-field trusted manifest from anchored, byte-verified immutable captures', async () => {
  const input = fixture();
  const result = await buildTrustedEvidenceManifest(input);
  assert.equal(result.valid, true, result.errors?.join('\n') ?? result.reason);
  assert.equal(result.status, 'MANIFEST_READY_FOR_TRUSTED_EXECUTION_VERIFIER');
  assert.equal(result.manifest.length, 2);
  assert.deepEqual(Object.keys(result.manifest[0]).sort(), [
    'contentSha256','evidenceId','expiresAt','immutableVersionId','observedAt','provenanceSha256'
  ]);
  assert.equal(result.manifest[0].contentSha256, digest(bytesById.get('SRC-1')));
  assert.equal(result.manifest[0].observedAt, '2026-11-09T12:00:00.000Z');
  assert.equal(result.manifest[0].expiresAt, '2026-11-09T13:00:00.000Z');
  assert.equal(result.manifestDigest.length, 64);
  assert.equal(input.anchorCalls.length, 1);
  assert.equal(input.anchorCalls[0].ledgerId, input.ledger.ledger_id);
  assert.equal(input.anchorCalls[0].expectedSnapshotSha256, input.expectedLedgerSnapshotSha256);
  assert.equal(input.anchorCalls[0].observedSnapshotSha256, input.expectedLedgerSnapshotSha256);
  assert.equal(validateManifest(result.manifest), true, JSON.stringify(validateManifest.errors));
  assert.equal(input.artifactStore.verifyComplianceRetention instanceof Function, true);
  assert.equal(input.retentionCalls.length, 4);
  assert.ok(input.retentionCalls.every(call => call.captureRef === 'capture:' + call.sourceId));
});

test('keeps opaque S3 VersionId values unchanged in the manifest', async () => {
  const input = fixture();
  const versionId = '版本/3sL4kqtJlcpXroDTDdM+rmSpXd3dIbrHY+MTRCxf3vjVBH40Nr8X8gdRQBpUMLUo==';
  input.artifactStore.readImmutableCapture = async ({ sourceId }) => ({
    sourceId,
    captureRef: 'capture:' + sourceId,
    bytes: bytesById.get(sourceId),
    immutableVersionId: versionId
  });
  input.artifactStore.verifyComplianceRetention = async ({ immutableVersionId }) => ({
    valid: true, objectVersionId: immutableVersionId, mode: 'COMPLIANCE', retainUntil: '2027-11-09T12:00:00Z'
  });
  const result = await buildTrustedEvidenceManifest(input);
  assert.equal(result.valid, true, result.reason);
  assert.equal(result.manifest[0].immutableVersionId, versionId);
  assert.equal(validateManifest(result.manifest), true, JSON.stringify(validateManifest.errors));
});

test('accepts an S3 VersionId of exactly 1,024 UTF-8 bytes', async () => {
  const input = fixture();
  const versionId = 'é'.repeat(512);
  input.artifactStore.readImmutableCapture = async ({ sourceId }) => ({
    sourceId,
    captureRef: 'capture:' + sourceId,
    bytes: bytesById.get(sourceId),
    immutableVersionId: versionId
  });
  const result = await buildTrustedEvidenceManifest(input);
  assert.equal(result.valid, true, result.reason);
  assert.equal(Buffer.byteLength(result.manifest[0].immutableVersionId, 'utf8'), 1024);
  assert.equal(result.manifest[0].immutableVersionId, versionId);
});

test('rejects an S3 VersionId above 1,024 UTF-8 bytes', async () => {
  const input = fixture();
  input.artifactStore.readImmutableCapture = async ({ sourceId }) => ({
    sourceId,
    captureRef: 'capture:' + sourceId,
    bytes: bytesById.get(sourceId),
    immutableVersionId: 'é'.repeat(513)
  });
  const result = await buildTrustedEvidenceManifest(input);
  assert.equal(result.valid, false);
  assert.equal(result.reason, 'IMMUTABLE_CAPTURE_BINDING_INVALID');
});

test('orders manifest evidence IDs by the same ordinal rule as PR39', async () => {
  const input = fixture();
  bytesById.set('a-src', bytesById.get('SRC-1'));
  bytesById.set('B-src', bytesById.get('SRC-2'));
  const { entry_hash, previous_entry_hash, ...entry } = input.ledger.entries[0];
  input.ledger = buildEvidenceLedgerSnapshot({
    ledger_id: input.ledger.ledger_id,
    created_at: input.ledger.created_at,
    sources: [
      source('a-src', 'ORIGIN-1', bytesById.get('a-src')),
      source('B-src', 'ORIGIN-2', bytesById.get('B-src'))
    ],
    entries: [{
      ...entry,
      supporting_source_ids: ['a-src', 'B-src']
    }]
  });
  input.expectedLedgerHeadHash = input.ledger.head_hash;
  input.expectedLedgerSnapshotSha256 = ledgerSnapshotDigest(input.ledger);
  input.decision.evidence[0].evidence_id = 'a-src';
  input.decision.evidence[0].source_ref = 'capture:a-src';
  input.decision.evidence[1].evidence_id = 'B-src';
  input.decision.evidence[1].source_ref = 'capture:B-src';
  for (const record of [...input.decision.options, ...input.decision.hard_gates]) {
    record.evidence_refs = record.evidence_refs.map(id => id === 'SRC-1' ? 'a-src' : 'B-src');
  }
  input.review = makeReview(input.decision);
  const result = await buildTrustedEvidenceManifest(input);
  assert.equal(result.valid, true, result.reason);
  assert.deepEqual(result.manifest.map(item => item.evidenceId), ['B-src', 'a-src']);
});

test('rejects an impossible trusted-clock calendar date', async () => {
  const input = fixture();
  input.trustedClock.now = async () => '2026-02-30T12:00:00Z';
  const result = await buildTrustedEvidenceManifest(input);
  assert.equal(result.valid, false);
  assert.equal(result.reason, 'TRUSTED_CLOCK_INVALID');
});

test('requires the externally anchored full ledger snapshot digest', async () => {
  const input = fixture({ expectedLedgerSnapshotSha256: undefined });
  const result = await buildTrustedEvidenceManifest(input);
  assert.equal(result.valid, false);
  assert.equal(result.reason, 'EXTERNAL_LEDGER_SNAPSHOT_COMMITMENT_REQUIRED');
});

test('fails closed when an external ledger head anchor is absent or mismatched', async () => {
  const input = fixture({ expectedLedgerHeadHash: undefined });
  const result = await buildTrustedEvidenceManifest(input);
  assert.equal(result.valid, false);
  assert.equal(result.reason, 'EXTERNAL_LEDGER_HEAD_ANCHOR_REQUIRED');
});

test('requires an external system to authenticate the ledger-head anchor', async () => {
  const input = fixture();
  delete input.ledgerAnchorVerifier;
  const result = await buildTrustedEvidenceManifest(input);
  assert.equal(result.valid, false);
  assert.equal(result.reason, 'EXTERNAL_LEDGER_ANCHOR_VERIFIER_REQUIRED');
});

test('rejects an external anchor verifier that returns a different ledger snapshot commitment', async () => {
  const input = fixture();
  input.ledgerAnchorVerifier.verifySnapshot = async ({ ledgerId, expectedLedgerHeadHash }) => ({
    valid: true, ledgerId, headHash: expectedLedgerHeadHash, snapshotSha256: '0'.repeat(64)
  });
  const result = await buildTrustedEvidenceManifest(input);
  assert.equal(result.valid, false);
  assert.equal(result.reason, 'EXTERNAL_LEDGER_SNAPSHOT_COMMITMENT_NOT_VERIFIED');
});

test('rejects substituted source records before any immutable capture read', async () => {
  const input = fixture();
  let captureReads = 0;
  const readImmutableCapture = input.artifactStore.readImmutableCapture;
  input.artifactStore.readImmutableCapture = async args => {
    captureReads += 1;
    return readImmutableCapture(args);
  };
  input.ledger.sources[0].capture_ref = 'capture:substituted-source';
  const result = await buildTrustedEvidenceManifest(input);
  assert.equal(result.valid, false);
  assert.equal(result.reason, 'EXTERNAL_LEDGER_SNAPSHOT_COMMITMENT_NOT_VERIFIED');
  assert.equal(captureReads, 0);
});

test('rejects bytes that do not match the source content digest', async () => {
  const input = fixture();
  input.artifactStore.readImmutableCapture = async ({ sourceId }) => ({
    sourceId,
    captureRef: 'capture:' + sourceId,
    bytes: Buffer.from('tampered'),
    immutableVersionId: 'object-version-' + sourceId
  });
  const result = await buildTrustedEvidenceManifest(input);
  assert.equal(result.valid, false);
  assert.equal(result.reason, 'CAPTURE_BYTES_DO_NOT_MATCH_LEDGER_DIGEST');
});

test('rejects an immutable version without exact-version Compliance retention', async () => {
  const input = fixture();
  input.artifactStore.verifyComplianceRetention = async ({ immutableVersionId }) => ({
    valid: true, objectVersionId: immutableVersionId, mode: 'GOVERNANCE', retainUntil: '2027-11-09T12:00:00Z'
  });
  const result = await buildTrustedEvidenceManifest(input);
  assert.equal(result.valid, false);
  assert.equal(result.reason, 'EXACT_VERSION_COMPLIANCE_RETENTION_NOT_VERIFIED');
});

test('rejects retention that does not cover the manifest validity horizon', async () => {
  const input = fixture();
  input.artifactStore.verifyComplianceRetention = async ({ immutableVersionId }) => ({
    valid: true, objectVersionId: immutableVersionId, mode: 'COMPLIANCE', retainUntil: '2026-11-09T12:30:00Z'
  });
  const result = await buildTrustedEvidenceManifest(input);
  assert.equal(result.valid, false);
  assert.equal(result.reason, 'EXACT_VERSION_RETENTION_DOES_NOT_COVER_MANIFEST_VALIDITY');
});

test('rejects a source whose retrieval timestamp is stale under the approved policy', async () => {
  const input = fixture();
  input.validityPolicy = { ...input.validityPolicy, maxSourceAgeMs: 1000 };
  const result = await buildTrustedEvidenceManifest(input);
  assert.equal(result.valid, false);
  assert.equal(result.reason, 'SOURCE_RETRIEVAL_TIME_OUTSIDE_APPROVED_WINDOW');
});

test('fails closed when the evidence expiry calculation exceeds the Date range', async () => {
  const input = fixture();
  input.validityPolicy = {
    ...input.validityPolicy,
    validityMs: 8_000_000_000_000_000,
    maxValidityMs: 8_000_000_000_000_000
  };
  const result = await buildTrustedEvidenceManifest(input);
  assert.equal(result.valid, false);
  assert.equal(result.reason, 'EVIDENCE_EXPIRY_CALCULATION_FAILED');
});

test('rejects an independent-review record unless a trusted identity adapter verifies it', async () => {
  const input = fixture();
  input.identityVerifier.verifyIndependentReviewer = async () => ({ verified: false });
  const result = await buildTrustedEvidenceManifest(input);
  assert.equal(result.valid, false);
  assert.equal(result.reason, 'REVIEWER_IDENTITY_OR_INDEPENDENCE_NOT_VERIFIED');
});

test('rejects a review bound to a different decision digest', async () => {
  const input = fixture();
  input.review.artifact_sha256 = 'f'.repeat(64);
  const result = await buildTrustedEvidenceManifest(input);
  assert.equal(result.valid, false);
  assert.equal(result.reason, 'INDEPENDENT_HUMAN_REVIEW_NOT_PASS');
});

test('rejects an unanchored decision evidence reference', async () => {
  const input = fixture();
  input.decision.evidence[0].evidence_id = 'MISSING-SOURCE';
  for (const gate of input.decision.hard_gates) {
    gate.evidence_refs = gate.evidence_refs.map(id => id === 'SRC-1' ? 'MISSING-SOURCE' : id);
  }
  for (const option of input.decision.options) {
    option.evidence_refs = option.evidence_refs.map(id => id === 'SRC-1' ? 'MISSING-SOURCE' : id);
  }
  input.review = makeReview(input.decision);
  const result = await buildTrustedEvidenceManifest(input);
  assert.equal(result.valid, false);
  assert.equal(result.reason, 'DECISION_EVIDENCE_NOT_MAPPED_TO_LEDGER');
});

test('rejects a MEDIUM decision with any UNKNOWN execution hard gate', async () => {
  const input = fixture();
  input.decision.hard_gates.find(gate => gate.category === 'SUSTAINABILITY').outcome = 'UNKNOWN';
  input.review = makeReview(input.decision);
  const result = await buildTrustedEvidenceManifest(input);
  assert.equal(result.valid, false);
  assert.equal(result.reason, 'DECISION_HARD_GATES_NOT_EXECUTION_ELIGIBLE');
});

test('rejects a MEDIUM decision with a failed compensable execution hard gate', async () => {
  const input = fixture();
  input.decision.hard_gates.find(gate => gate.category === 'PROPORTIONALITY').outcome = 'FAIL';
  input.review = makeReview(input.decision);
  const result = await buildTrustedEvidenceManifest(input);
  assert.equal(result.valid, false);
  assert.equal(result.reason, 'DECISION_HARD_GATES_NOT_EXECUTION_ELIGIBLE');
});

test('rejects a PASS execution hard gate without supporting evidence references', async () => {
  const input = fixture();
  input.decision.hard_gates.find(gate => gate.category === 'ACCOUNTABILITY').evidence_refs = [];
  input.review = makeReview(input.decision);
  const result = await buildTrustedEvidenceManifest(input);
  assert.equal(result.valid, false);
  assert.equal(result.reason, 'DECISION_HARD_GATES_NOT_EXECUTION_ELIGIBLE');
});

test('allows an explicitly justified NOT_APPLICABLE execution hard gate', async () => {
  const input = fixture();
  const gate = input.decision.hard_gates.find(item => item.category === 'REVERSIBILITY');
  gate.outcome = 'NOT_APPLICABLE';
  gate.rationale = 'No irreversible operation is proposed by this evidence-only package.';
  input.review = makeReview(input.decision);
  const result = await buildTrustedEvidenceManifest(input);
  assert.equal(result.valid, true, result.reason);
});

test('rejects a source ID whose source_ref points at a different capture', async () => {
  const input = fixture();
  input.decision.evidence[0].source_ref = 'capture:OTHER-SOURCE';
  input.review = makeReview(input.decision);
  const result = await buildTrustedEvidenceManifest(input);
  assert.equal(result.valid, false);
  assert.equal(result.reason, 'DECISION_EVIDENCE_SOURCE_REFERENCE_MISMATCH');
});

test('rejects duplicate or missing gate categories before manifest construction', async () => {
  for (const mutate of [
    decision => { decision.hard_gates[1].category = decision.hard_gates[0].category; },
    decision => { decision.hard_gates = decision.hard_gates.filter(gate => gate.category !== 'FAIRNESS'); }
  ]) {
    const input = fixture();
    mutate(input.decision);
    input.review = makeReview(input.decision);
    const result = await buildTrustedEvidenceManifest(input);
    assert.equal(result.valid, false);
    assert.equal(result.reason, 'DECISION_NOT_VALID_AND_READY_FOR_REVIEW');
  }
});

test('rejects a ledger-entry ID paired with a different entry reference', async () => {
  const input = fixture();
  input.decision.evidence[0].evidence_id = 'ENTRY-1';
  input.decision.evidence[0].source_ref = 'ledger-entry:OTHER';
  for (const record of [...input.decision.options, ...input.decision.hard_gates]) {
    record.evidence_refs = record.evidence_refs.map(id => id === 'SRC-1' ? 'ENTRY-1' : id);
  }
  input.review = makeReview(input.decision);
  const result = await buildTrustedEvidenceManifest(input);
  assert.equal(result.valid, false);
  assert.equal(result.reason, 'DECISION_EVIDENCE_ENTRY_REFERENCE_MISMATCH');
});

test('resolves ledger-entry evidence only through its explicit ledger-entry reference', async () => {
  const input = fixture();
  input.decision.evidence[0].evidence_id = 'ENTRY-1';
  input.decision.evidence[0].source_ref = 'ledger-entry:ENTRY-1';
  for (const record of [...input.decision.options, ...input.decision.hard_gates]) {
    record.evidence_refs = record.evidence_refs.map(id => id === 'SRC-1' ? 'ENTRY-1' : id);
  }
  input.review = makeReview(input.decision);
  const result = await buildTrustedEvidenceManifest(input);
  assert.equal(result.valid, true, result.reason);
  assert.deepEqual(result.manifest.map(item => item.evidenceId), ['SRC-1', 'SRC-2']);
});

test('rejects ledger-entry evidence that is superseded or retracted', async () => {
  for (const revision of [
    { entry_type: 'CORRECTION', verification_status: 'CORROBORATED', decisionEvidenceId: 'ENTRY-1' },
    { entry_type: 'RETRACTION', verification_status: 'RETRACTED', decisionEvidenceId: 'ENTRY-2' }
  ]) {
    const input = fixture();
    const original = input.ledger.entries[0];
    const { entry_hash, previous_entry_hash, ...originalPayload } = original;
    const revisionPayload = {
      ...originalPayload,
      entry_id: 'ENTRY-2',
      entry_type: revision.entry_type,
      recorded_at: '2026-11-09T11:56:00Z',
      statement: revision.entry_type === 'RETRACTION' ? 'The prior claim is retracted.' : 'The prior claim is corrected.',
      verification_status: revision.verification_status,
      supersedes_entry_ids: ['ENTRY-1']
    };
    input.ledger = buildEvidenceLedgerSnapshot({
      ledger_id: input.ledger.ledger_id,
      created_at: input.ledger.created_at,
      sources: input.ledger.sources,
      entries: [originalPayload, revisionPayload]
    });
    input.expectedLedgerHeadHash = input.ledger.head_hash;
  input.expectedLedgerSnapshotSha256 = ledgerSnapshotDigest(input.ledger);
    const evidenceId = revision.decisionEvidenceId;
    input.decision.evidence[0].evidence_id = evidenceId;
    input.decision.evidence[0].source_ref = 'ledger-entry:' + evidenceId;
    for (const record of [...input.decision.options, ...input.decision.hard_gates]) {
      record.evidence_refs = record.evidence_refs.map(id => id === 'SRC-1' ? evidenceId : id);
    }
    input.review = makeReview(input.decision);
    const result = await buildTrustedEvidenceManifest(input);
    assert.equal(result.valid, false);
    assert.equal(result.reason, 'DECISION_EVIDENCE_ENTRY_SUPERSEDED_OR_RETRACTED');
  }
});

test('rejects an independent review outside the approved freshness window', async () => {
  const input = fixture();
  input.review.reviewed_at = '2026-11-07T12:00:00Z';
  input.review.artifact_sha256 = digest(Buffer.from(canonicalEvidenceJson(input.decision)));
  const result = await buildTrustedEvidenceManifest(input);
  assert.equal(result.valid, false);
  assert.equal(result.reason, 'INDEPENDENT_REVIEW_OUTSIDE_APPROVED_FRESHNESS_WINDOW');
});

test('rejects a capture adapter that returns a different capture reference', async () => {
  const input = fixture();
  input.artifactStore.readImmutableCapture = async ({ sourceId }) => ({
    sourceId,
    captureRef: 'capture:other',
    bytes: bytesById.get(sourceId),
    immutableVersionId: 'object-version-' + sourceId
  });
  const result = await buildTrustedEvidenceManifest(input);
  assert.equal(result.valid, false);
  assert.equal(result.reason, 'IMMUTABLE_CAPTURE_BINDING_INVALID');
});
