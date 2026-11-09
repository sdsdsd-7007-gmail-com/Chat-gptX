import { createHash } from 'node:crypto';
import {
  canonicalEvidenceJson,
  validateEvidenceLedger
} from './qqq-evidence-ledger.mjs';
import { REQUIRED_GATE_CATEGORIES, validateWisdomDecisionRecord } from './qqq-wisdom-decision-contract.mjs';
import { validateIndependentReviewRecord } from './qqq-independent-review.mjs';

const DIGEST = /^[a-f0-9]{64}$/;
const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/;
const UTC = /^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])T([01]\d|2[0-3]):([0-5]\d):([0-5]\d)(?:\.(\d{1,3}))?Z$/;
const sha256 = value => createHash('sha256').update(value).digest('hex');

// S3 VersionId is opaque UTF-8, not a QQQ principal/record identifier.
function isOpaqueS3VersionId(value) {
  if (typeof value !== 'string' || value.length === 0) return false;
  const bytes = Buffer.from(value, 'utf8');
  return bytes.length <= 1024 && bytes.toString('utf8') === value;
}

function isUtc(value) {
  if (typeof value !== 'string') return false;
  const match = UTC.exec(value);
  if (!match) return false;
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed)) return false;
  const date = new Date(parsed);
  const expectedMillis = Number((match[7] ?? '').padEnd(3, '0') || 0);
  return date.getUTCFullYear() === Number(match[1]) &&
    date.getUTCMonth() + 1 === Number(match[2]) &&
    date.getUTCDate() === Number(match[3]) &&
    date.getUTCHours() === Number(match[4]) &&
    date.getUTCMinutes() === Number(match[5]) &&
    date.getUTCSeconds() === Number(match[6]) &&
    date.getUTCMilliseconds() === expectedMillis;
}

function blocked(reason, details = {}) {
  return {
    valid: false,
    blocked: true,
    status: 'NEEDS_EVIDENCE',
    reason,
    ...details
  };
}

function sourceProvenance(source) {
  return {
    source_id: source.source_id,
    publisher: source.publisher,
    canonical_url: source.canonical_url,
    source_type: source.source_type,
    published_at: source.published_at ?? null,
    observed_at: source.observed_at ?? null,
    retrieved_at: source.retrieved_at,
    source_origin_id: source.source_origin_id,
    dependency_status: source.dependency_status,
    derived_from: source.derived_from,
    content_sha256: source.content_sha256,
    capture_ref: source.capture_ref,
    language: source.language ?? null,
    geography: source.geography ?? null,
    independence: source.independence
  };
}

function relevantEntries(entries, sourceId) {
  return entries
    .filter(entry =>
      entry.supporting_source_ids.includes(sourceId) ||
      entry.contradicting_source_ids.includes(sourceId))
    .map(entry => ({
      entry_id: entry.entry_id,
      claim_id: entry.claim_id,
      entry_type: entry.entry_type,
      recorded_at: entry.recorded_at,
      recorded_by_role: entry.recorded_by_role,
      statement: entry.statement,
      epistemic_class: entry.epistemic_class,
      supporting_source_ids: entry.supporting_source_ids,
      contradicting_source_ids: entry.contradicting_source_ids,
      verification_status: entry.verification_status,
      verification_review: entry.verification_review ?? null,
      supersedes_entry_ids: entry.supersedes_entry_ids,
      entry_hash: entry.entry_hash
    }))
    .sort((a, b) => a.entry_id < b.entry_id ? -1 : a.entry_id > b.entry_id ? 1 : 0);
}

function validPolicy(policy) {
  return policy && typeof policy === 'object' &&
    typeof policy.policyId === 'string' && ID.test(policy.policyId) &&
    Number.isSafeInteger(policy.maxSourceAgeMs) && policy.maxSourceAgeMs > 0 &&
    Number.isSafeInteger(policy.maxReviewAgeMs) && policy.maxReviewAgeMs > 0 &&
    Number.isSafeInteger(policy.validityMs) && policy.validityMs > 0 &&
    Number.isSafeInteger(policy.maxValidityMs) && policy.maxValidityMs > 0 &&
    policy.validityMs <= policy.maxValidityMs &&
    Number.isSafeInteger(policy.maxFutureSkewMs ?? 0) &&
    (policy.maxFutureSkewMs ?? 0) >= 0;
}

/**
 * Build the exact six-field evidence manifest accepted by QQQ trusted execution.
 *
 * The function fails closed unless the ledger matches an independently supplied
 * head anchor, each referenced capture is read from an immutable version, its
 * bytes match the ledger digest, exact-version Compliance retention is verified,
 * trusted time is available, and a separate identity service verifies the
 * reviewer. This produces a manifest only; it never authorizes or executes.
 */
export async function buildTrustedEvidenceManifest({
  ledger,
  expectedLedgerHeadHash,
  expectedLedgerSnapshotSha256,
  decision,
  review,
  proposalAuthorPrincipalId,
  artifactStore,
  trustedClock,
  identityVerifier,
  ledgerAnchorVerifier,
  validityPolicy
} = {}) {
  if (!DIGEST.test(expectedLedgerHeadHash ?? '')) {
    return blocked('EXTERNAL_LEDGER_HEAD_ANCHOR_REQUIRED');
  }
  const ledgerCheck = validateEvidenceLedger(ledger, { expectedHeadHash: expectedLedgerHeadHash });
  if (!ledgerCheck.valid || ledgerCheck.externalAnchorMatched !== true) {
    return blocked('LEDGER_VALIDATION_OR_ANCHOR_FAILED', { errors: ledgerCheck.errors });
  }
  if (!DIGEST.test(expectedLedgerSnapshotSha256 ?? '')) {
    return blocked('EXTERNAL_LEDGER_SNAPSHOT_COMMITMENT_REQUIRED');
  }
  let observedSnapshotSha256;
  try { observedSnapshotSha256 = sha256(canonicalEvidenceJson(ledger)); }
  catch { return blocked('LEDGER_SNAPSHOT_CANONICALIZATION_FAILED'); }
  if (!ledgerAnchorVerifier || typeof ledgerAnchorVerifier.verifySnapshot !== 'function') {
    return blocked('EXTERNAL_LEDGER_ANCHOR_VERIFIER_REQUIRED');
  }
  let anchorVerification;
  try {
    anchorVerification = await ledgerAnchorVerifier.verifySnapshot({
      ledgerId: ledger.ledger_id,
      expectedLedgerHeadHash,
      expectedSnapshotSha256: expectedLedgerSnapshotSha256,
      observedSnapshotSha256
    });
  } catch {
    return blocked('EXTERNAL_LEDGER_ANCHOR_VERIFICATION_UNAVAILABLE');
  }
  if (anchorVerification?.valid !== true ||
      anchorVerification.ledgerId !== ledger.ledger_id ||
      anchorVerification.headHash !== ledger.head_hash ||
      anchorVerification.snapshotSha256 !== observedSnapshotSha256 ||
      observedSnapshotSha256 !== expectedLedgerSnapshotSha256) {
    return blocked('EXTERNAL_LEDGER_SNAPSHOT_COMMITMENT_NOT_VERIFIED');
  }
  const decisionCheck = validateWisdomDecisionRecord(decision);
  if (!decisionCheck.valid ||
      decision?.recommendation?.disposition !== 'READY_FOR_HUMAN_REVIEW') {
    return blocked('DECISION_NOT_VALID_AND_READY_FOR_REVIEW', { errors: decisionCheck.errors });
  }
  const gateMap = new Map((decision.hard_gates ?? []).map(gate => [gate.category, gate]));
  const executionGatesReady = decision.hard_gates.length === REQUIRED_GATE_CATEGORIES.length &&
    REQUIRED_GATE_CATEGORIES.every(category => {
      const gate = gateMap.get(category);
      if (!gate) return false;
      if (gate.outcome === 'PASS') return Array.isArray(gate.evidence_refs) && gate.evidence_refs.length > 0;
      return gate.outcome === 'NOT_APPLICABLE' && typeof gate.rationale === 'string' && gate.rationale.trim().length > 0;
    });
  if (!executionGatesReady) {
    return blocked('DECISION_HARD_GATES_NOT_EXECUTION_ELIGIBLE');
  }
  if (!validPolicy(validityPolicy)) return blocked('APPROVED_EVIDENCE_VALIDITY_POLICY_REQUIRED');
  if (!artifactStore ||
      typeof artifactStore.readImmutableCapture !== 'function' ||
      typeof artifactStore.verifyComplianceRetention !== 'function' ||
      !trustedClock || typeof trustedClock.now !== 'function' ||
      !identityVerifier || typeof identityVerifier.verifyIndependentReviewer !== 'function') {
    return blocked('REQUIRED_TRUSTED_ADAPTER_MISSING');
  }
  if (!ID.test(proposalAuthorPrincipalId ?? '') ||
      proposalAuthorPrincipalId !== review?.author_principal_id) {
    return blocked('PROPOSAL_AUTHOR_BINDING_MISMATCH');
  }

  let decisionDigest;
  try {
    decisionDigest = sha256(canonicalEvidenceJson(decision));
  } catch {
    return blocked('DECISION_CANONICALIZATION_FAILED');
  }
  const decisionEvidenceIds = new Set(
    (Array.isArray(decision.evidence) ? decision.evidence : [])
      .map(item => item?.evidence_id)
      .filter(value => typeof value === 'string')
  );
  const reviewCheck = validateIndependentReviewRecord(review, {
    expectedArtifactSha256: decisionDigest,
    expectedDecisionId: decision.decision_id,
    knownEvidenceIds: decisionEvidenceIds
  });
  if (!reviewCheck.valid || !reviewCheck.canCountAsIndependentReview ||
      review?.outcome !== 'PASS' || review?.impact_class !== decision.impact_class) {
    return blocked('INDEPENDENT_HUMAN_REVIEW_NOT_PASS', { errors: reviewCheck.errors });
  }

  let identity;
  try {
    identity = await identityVerifier.verifyIndependentReviewer({
      reviewerPrincipalId: review.reviewer_principal_id,
      authorPrincipalId: proposalAuthorPrincipalId,
      decisionId: decision.decision_id,
      artifactSha256: decisionDigest,
      identityVerificationRef: review.identity_check.verification_ref,
      independenceAssessmentRef: review.independence_check.assessment_ref,
      conflictOfInterest: review.conflict_of_interest.status
    });
  } catch {
    return blocked('REVIEWER_IDENTITY_VERIFICATION_UNAVAILABLE');
  }
  if (identity?.verified !== true ||
      identity.principalId !== review.reviewer_principal_id ||
      identity.authorPrincipalId !== proposalAuthorPrincipalId ||
      identity.decisionId !== decision.decision_id ||
      identity.artifactSha256 !== decisionDigest ||
      identity.independence !== 'PASS' ||
      identity.conflictOfInterest !== 'NONE') {
    return blocked('REVIEWER_IDENTITY_OR_INDEPENDENCE_NOT_VERIFIED');
  }

  const sourceMap = new Map(ledger.sources.map(source => [source.source_id, source]));
  const entryMap = new Map(ledger.entries.map(entry => [entry.entry_id, entry]));
  const supersededEntryIds = new Set(ledger.entries.flatMap(entry => entry.supersedes_entry_ids));
  const selected = new Set();
  for (const evidence of decision.evidence) {
    const id = evidence.evidence_id;
    if (sourceMap.has(id)) {
      const source = sourceMap.get(id);
      if (evidence.source_ref !== source.capture_ref && evidence.source_ref !== source.canonical_url) {
        return blocked('DECISION_EVIDENCE_SOURCE_REFERENCE_MISMATCH', { evidenceId: id });
      }
      selected.add(id);
      continue;
    }
    const entry = entryMap.get(id);
    if (!entry) return blocked('DECISION_EVIDENCE_NOT_MAPPED_TO_LEDGER', { evidenceId: id });
    if (supersededEntryIds.has(id) || entry.verification_status === 'RETRACTED') {
      return blocked('DECISION_EVIDENCE_ENTRY_SUPERSEDED_OR_RETRACTED', { evidenceId: id });
    }
    if (evidence.source_ref !== 'ledger-entry:' + entry.entry_id) {
      return blocked('DECISION_EVIDENCE_ENTRY_REFERENCE_MISMATCH', { evidenceId: id });
    }
    const linked = [...entry.supporting_source_ids, ...entry.contradicting_source_ids];
    if (linked.length === 0) return blocked('LEDGER_ENTRY_HAS_NO_CAPTURED_SOURCE', { evidenceId: id });
    for (const sourceId of linked) selected.add(sourceId);
  }

  // Close source lineage transitively so derivative evidence never stands alone.
  const pending = [...selected];
  while (pending.length) {
    const sourceId = pending.pop();
    const source = sourceMap.get(sourceId);
    if (!source) return blocked('LEDGER_SOURCE_LINEAGE_INCOMPLETE', { sourceId });
    for (const parentId of source.derived_from) {
      if (!selected.has(parentId)) {
        selected.add(parentId);
        pending.push(parentId);
      }
    }
  }

  if (selected.size > 1000) return blocked('TRUSTED_MANIFEST_EXCEEDS_PR39_ITEM_LIMIT');

  let firstTrustedNow;
  try { firstTrustedNow = await trustedClock.now(); }
  catch { return blocked('TRUSTED_CLOCK_UNAVAILABLE'); }
  if (!isUtc(firstTrustedNow)) return blocked('TRUSTED_CLOCK_INVALID');

  const firstTime = Date.parse(firstTrustedNow);
  const reviewedAt = Date.parse(review.reviewed_at);
  if (!Number.isFinite(reviewedAt) ||
      reviewedAt > firstTime + (validityPolicy.maxFutureSkewMs ?? 0) ||
      firstTime - reviewedAt > validityPolicy.maxReviewAgeMs) {
    return blocked('INDEPENDENT_REVIEW_OUTSIDE_APPROVED_FRESHNESS_WINDOW');
  }
  const manifest = [];
  for (const sourceId of [...selected].sort()) {
    const source = sourceMap.get(sourceId);
    const retrieved = Date.parse(source.retrieved_at);
    if (!Number.isFinite(retrieved) ||
        retrieved > firstTime + (validityPolicy.maxFutureSkewMs ?? 0) ||
        firstTime - retrieved > validityPolicy.maxSourceAgeMs) {
      return blocked('SOURCE_RETRIEVAL_TIME_OUTSIDE_APPROVED_WINDOW', { sourceId });
    }
    if (source.observed_at) {
      const observed = Date.parse(source.observed_at);
      if (!Number.isFinite(observed) ||
          observed > firstTime + (validityPolicy.maxFutureSkewMs ?? 0) ||
          firstTime - observed > validityPolicy.maxSourceAgeMs) {
        return blocked('SOURCE_OBSERVATION_TIME_OUTSIDE_APPROVED_WINDOW', { sourceId });
      }
    }

    let capture;
    try {
      capture = await artifactStore.readImmutableCapture({
        sourceId,
        captureRef: source.capture_ref,
        ledgerId: ledger.ledger_id
      });
    } catch {
      return blocked('IMMUTABLE_CAPTURE_UNAVAILABLE', { sourceId });
    }
    if (!capture || !(capture.bytes instanceof Uint8Array) ||
        capture.sourceId !== sourceId || capture.captureRef !== source.capture_ref ||
        !isOpaqueS3VersionId(capture.immutableVersionId)) {
      return blocked('IMMUTABLE_CAPTURE_BINDING_INVALID', { sourceId });
    }
    const actualContentSha256 = sha256(capture.bytes);
    if (actualContentSha256 !== source.content_sha256) {
      return blocked('CAPTURE_BYTES_DO_NOT_MATCH_LEDGER_DIGEST', { sourceId });
    }

    const entries = relevantEntries(ledger.entries, sourceId);
    const provenanceEnvelope = {
      contract: 'QQQ-EVIDENCE-PROVENANCE-v1',
      ledgerSchemaVersion: ledger.schema_version,
      ledgerId: ledger.ledger_id,
      ledgerHeadHash: ledger.head_hash,
      source: sourceProvenance(source),
      relatedEntries: entries,
      immutableVersionId: capture.immutableVersionId,
      verifiedContentSha256: actualContentSha256
    };
    let provenanceSha256;
    try { provenanceSha256 = sha256(canonicalEvidenceJson(provenanceEnvelope)); }
    catch { return blocked('PROVENANCE_ENVELOPE_CANONICALIZATION_FAILED', { sourceId }); }

    let retention;
    try {
      retention = await artifactStore.verifyComplianceRetention({
        immutableVersionId: capture.immutableVersionId,
        sourceId,
        captureRef: source.capture_ref
      });
    } catch {
      return blocked('EXACT_VERSION_RETENTION_VERIFICATION_UNAVAILABLE', { sourceId });
    }
    if (retention?.valid !== true ||
        retention.objectVersionId !== capture.immutableVersionId ||
        retention.mode !== 'COMPLIANCE' ||
        !isUtc(retention.retainUntil)) {
      return blocked('EXACT_VERSION_COMPLIANCE_RETENTION_NOT_VERIFIED', { sourceId });
    }

    manifest.push({
      evidenceId: sourceId,
      contentSha256: actualContentSha256,
      immutableVersionId: capture.immutableVersionId,
      provenanceSha256,
      observedAt: null,
      expiresAt: null
    });
  }

  let finalTrustedNow;
  try { finalTrustedNow = await trustedClock.now(); }
  catch { return blocked('TRUSTED_CLOCK_UNAVAILABLE_AFTER_CAPTURE'); }
  if (!isUtc(finalTrustedNow) || Date.parse(finalTrustedNow) < firstTime) {
    return blocked('TRUSTED_CLOCK_REGRESSION_OR_INVALID_FINAL_TIME');
  }
  const expiresDate = new Date(Date.parse(finalTrustedNow) + validityPolicy.validityMs);
  if (!Number.isFinite(expiresDate.getTime())) return blocked('EVIDENCE_EXPIRY_CALCULATION_FAILED');
  const expiresAt = expiresDate.toISOString();
  if (!isUtc(expiresAt)) return blocked('EVIDENCE_EXPIRY_CALCULATION_FAILED');

  const manifestObservedAt = new Date(Date.parse(finalTrustedNow)).toISOString();
  for (const item of manifest) {
    item.observedAt = manifestObservedAt;
    item.expiresAt = expiresAt;
  }
  const itemById = new Map(manifest.map(item => [item.evidenceId, item]));
  const selectedItems = [...itemById.values()]
    .sort((a, b) => a.evidenceId < b.evidenceId ? -1 : a.evidenceId > b.evidenceId ? 1 : 0);

  // Recheck the exact retained version against the completed manifest horizon.
  for (const item of selectedItems) {
    let retention;
    try {
      retention = await artifactStore.verifyComplianceRetention({
        immutableVersionId: item.immutableVersionId,
        sourceId: item.evidenceId,
        captureRef: sourceMap.get(item.evidenceId).capture_ref
      });
    } catch {
      return blocked('EXACT_VERSION_RETENTION_FINAL_CHECK_UNAVAILABLE', { sourceId: item.evidenceId });
    }
    if (retention?.valid !== true ||
        retention.objectVersionId !== item.immutableVersionId ||
        retention.mode !== 'COMPLIANCE' ||
        !isUtc(retention.retainUntil) ||
        Date.parse(retention.retainUntil) < Date.parse(item.expiresAt)) {
      return blocked('EXACT_VERSION_RETENTION_DOES_NOT_COVER_MANIFEST_VALIDITY', { sourceId: item.evidenceId });
    }
  }

  let completionTrustedNow;
  try { completionTrustedNow = await trustedClock.now(); }
  catch { return blocked('TRUSTED_CLOCK_UNAVAILABLE_AFTER_RETENTION_CHECK'); }
  if (!isUtc(completionTrustedNow) || Date.parse(completionTrustedNow) < Date.parse(finalTrustedNow) ||
      Date.parse(completionTrustedNow) >= Date.parse(expiresAt)) {
    return blocked('TRUSTED_CLOCK_OR_MANIFEST_EXPIRY_FAILED_FINAL_CHECK');
  }

  const manifestDigest = sha256(canonicalEvidenceJson(selectedItems));
  return {
    valid: true,
    blocked: false,
    status: 'MANIFEST_READY_FOR_TRUSTED_EXECUTION_VERIFIER',
    manifest: selectedItems,
    manifestDigest,
    ledgerId: ledger.ledger_id,
    ledgerHeadHash: ledger.head_hash,
    decisionId: decision.decision_id,
    decisionDigest,
    independentReviewId: review.review_id,
    evidenceValidityPolicyId: validityPolicy.policyId,
    assuranceScope: 'MANIFEST_CONSTRUCTION_ONLY_TRUSTED_EXECUTION_MUST_REVERIFY_MANIFEST_AND_ALL_BINDINGS'
  };
}
