import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildEvidenceLedgerSnapshot,
  hashEvidenceEntry,
  validateEvidenceLedger
} from '../src/qqq-evidence-ledger.mjs';

const NOW = '2026-11-09T09:00:00Z';
const sha = char => char.repeat(64);

function makeSource(id, origin, overrides = {}) {
  return {
    source_id: id,
    publisher: 'Example publisher ' + id,
    canonical_url: 'https://example.org/' + id,
    source_type: 'INDEPENDENT_REPORTING',
    published_at: '2026-11-09T08:00:00Z',
    retrieved_at: '2026-11-09T08:30:00Z',
    source_origin_id: origin,
    dependency_status: 'ORIGINAL',
    derived_from: [],
    content_sha256: sha('a'),
    capture_ref: 'artifact:' + id,
    independence: {
      status: 'INDEPENDENT',
      review_status: 'PASS',
      reviewer_role: 'SOURCE_REVIEWER',
      review_reference: 'SOURCE-REVIEW-' + id
    },
    ...overrides
  };
}

function makeEntry(overrides = {}) {
  return {
    entry_id: 'ENTRY-001',
    claim_id: 'CLAIM-001',
    entry_type: 'OBSERVATION',
    recorded_at: NOW,
    recorded_by_role: 'ANALYST',
    statement: 'The documented event occurred in the stated period.',
    epistemic_class: 'OBSERVED_FACT',
    supporting_source_ids: ['SRC-1', 'SRC-2'],
    contradicting_source_ids: [],
    verification_status: 'CORROBORATED',
    verification_review: {
      status: 'PASS',
      reviewer_role: 'EVIDENCE_REVIEWER',
      review_reference: 'EVIDENCE-REVIEW-001'
    },
    confidence_notes: 'Two separate source origins were independently reviewed.',
    supersedes_entry_ids: [],
    ...overrides
  };
}

function makeLedger({ sources, entries, ledgerId = 'LEDGER-001' } = {}) {
  return buildEvidenceLedgerSnapshot({
    ledger_id: ledgerId,
    created_at: NOW,
    sources: sources ?? [makeSource('SRC-1', 'ORIGIN-A'), makeSource('SRC-2', 'ORIGIN-B')],
    entries: entries ?? [makeEntry()]
  });
}

test('accepts a valid two-origin corroborated entry and hash-linked snapshot', () => {
  const ledger = makeLedger();
  const result = validateEvidenceLedger(ledger);
  assert.equal(result.valid, true, result.errors.join('\n'));
  assert.equal(result.entryCount, 1);
  assert.equal(result.headHash, ledger.head_hash);
  assert.equal(result.externalAnchorMatched, false);
});

test('matches a separately supplied external head anchor', () => {
  const ledger = makeLedger();
  const result = validateEvidenceLedger(ledger, { expectedHeadHash: ledger.head_hash });
  assert.equal(result.valid, true, result.errors.join('\n'));
  assert.equal(result.externalAnchorMatched, true);
});

test('rejects an external head anchor mismatch', () => {
  const ledger = makeLedger();
  const result = validateEvidenceLedger(ledger, { expectedHeadHash: sha('f') });
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.includes('externally supplied anchor')));
});

test('rejects multiple URLs that share the same declared source origin', () => {
  const ledger = makeLedger({
    sources: [makeSource('SRC-1', 'SAME-ORIGIN'), makeSource('SRC-2', 'SAME-ORIGIN')]
  });
  const result = validateEvidenceLedger(ledger);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.includes('distinct known source origins')));
});

test('rejects corroboration when a supporting source has no reviewed independence assessment', () => {
  const sources = [makeSource('SRC-1', 'ORIGIN-A'), makeSource('SRC-2', 'ORIGIN-B', {
    independence: { status: 'UNKNOWN', review_status: 'PENDING' }
  })];
  const result = validateEvidenceLedger(makeLedger({ sources }));
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.includes('lacks a reviewed independent-origin assessment')));
});

test('requires derivative sources to identify upstream sources', () => {
  const sources = [
    makeSource('SRC-1', 'ORIGIN-A'),
    makeSource('SRC-2', 'ORIGIN-A', {
      dependency_status: 'DERIVATIVE',
      derived_from: [],
      independence: { status: 'DEPENDENT', review_status: 'PASS', reviewer_role: 'SOURCE_REVIEWER', review_reference: 'REV-2' }
    })
  ];
  const result = validateEvidenceLedger(makeLedger({ sources }));
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.includes('DERIVATIVE source requires derived_from')));
});

test('rejects dangling source dependency references', () => {
  const sources = [
    makeSource('SRC-1', 'ORIGIN-A'),
    makeSource('SRC-2', 'ORIGIN-B', {
      dependency_status: 'DERIVATIVE',
      derived_from: ['SRC-MISSING'],
      independence: { status: 'DEPENDENT', review_status: 'PASS', reviewer_role: 'SOURCE_REVIEWER', review_reference: 'REV-2' }
    })
  ];
  const result = validateEvidenceLedger(makeLedger({ sources }));
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.includes('unknown source SRC-MISSING')));
});

test('rejects source dependency cycles', () => {
  const sources = [
    makeSource('SRC-1', 'ORIGIN-A', { dependency_status: 'DERIVATIVE', derived_from: ['SRC-2'], independence: { status: 'DEPENDENT', review_status: 'PASS', reviewer_role: 'SOURCE_REVIEWER', review_reference: 'REV-1' } }),
    makeSource('SRC-2', 'ORIGIN-B', { dependency_status: 'DERIVATIVE', derived_from: ['SRC-1'], independence: { status: 'DEPENDENT', review_status: 'PASS', reviewer_role: 'SOURCE_REVIEWER', review_reference: 'REV-2' } })
  ];
  const result = validateEvidenceLedger(makeLedger({ sources }));
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.includes('dependency cycle')));
});

test('rejects source references that do not exist in the ledger', () => {
  const entry = makeEntry({ supporting_source_ids: ['SRC-1', 'SRC-MISSING'] });
  const result = validateEvidenceLedger(makeLedger({ entries: [entry] }));
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.includes('references unknown source SRC-MISSING')));
});

test('detects entry-content changes by checking the entry digest', () => {
  const ledger = makeLedger();
  ledger.entries[0].statement = 'Changed after the entry hash was generated.';
  const result = validateEvidenceLedger(ledger);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.includes('entry_hash does not match')));
});

test('requires each entry to link to the immediately preceding hash', () => {
  const entries = [
    makeEntry(),
    makeEntry({ entry_id: 'ENTRY-002', entry_type: 'CHALLENGE', recorded_at: '2026-11-09T09:01:00Z', contradicting_source_ids: ['SRC-2'], verification_status: 'CONTESTED', verification_review: { status: 'PENDING' } })
  ];
  const ledger = makeLedger({ entries });
  ledger.entries[1].previous_entry_hash = sha('f');
  ledger.entries[1].entry_hash = hashEvidenceEntry(ledger.entries[1]);
  ledger.head_hash = ledger.entries[1].entry_hash;
  const result = validateEvidenceLedger(ledger);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.includes('previous_entry_hash does not match')));
});

test('CHALLENGE and CONTESTED records require contradictory evidence', () => {
  const entry = makeEntry({
    entry_type: 'CHALLENGE',
    verification_status: 'CONTESTED',
    contradicting_source_ids: [],
    verification_review: { status: 'PENDING' }
  });
  const result = validateEvidenceLedger(makeLedger({ entries: [entry] }));
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.includes('CHALLENGE requires contradicting sources')));
  assert.ok(result.errors.some(error => error.includes('CONTESTED requires supporting and contradicting')));
});

test('correction must supersede a prior entry for the same claim', () => {
  const entries = [
    makeEntry(),
    makeEntry({
      entry_id: 'ENTRY-002',
      entry_type: 'CORRECTION',
      recorded_at: '2026-11-09T09:01:00Z',
      statement: 'The previous observation is corrected using newly reviewed evidence.',
      epistemic_class: 'ATTRIBUTED_CLAIM',
      verification_status: 'SINGLE_SOURCE',
      verification_review: { status: 'PASS', reviewer_role: 'EVIDENCE_REVIEWER', review_reference: 'REV-2' },
      supporting_source_ids: ['SRC-1'],
      supersedes_entry_ids: ['ENTRY-001']
    })
  ];
  const result = validateEvidenceLedger(makeLedger({ entries }));
  assert.equal(result.valid, true, result.errors.join('\n'));
});

test('rejects correction references to a future, missing or different-claim entry', () => {
  const entries = [
    makeEntry(),
    makeEntry({
      entry_id: 'ENTRY-002',
      claim_id: 'CLAIM-OTHER',
      entry_type: 'CORRECTION',
      recorded_at: '2026-11-09T09:01:00Z',
      verification_status: 'SINGLE_SOURCE',
      supporting_source_ids: ['SRC-1'],
      verification_review: { status: 'PENDING' },
      supersedes_entry_ids: ['ENTRY-001']
    })
  ];
  const result = validateEvidenceLedger(makeLedger({ entries }));
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.includes('only an entry for the same claim')));
});

test('retraction is explicit and cannot masquerade as an ordinary observation', () => {
  const entry = makeEntry({
    entry_type: 'RETRACTION',
    verification_status: 'RETRACTED',
    statement: 'The earlier claim is withdrawn following a documented correction.',
    supporting_source_ids: ['SRC-1'],
    verification_review: { status: 'PASS', reviewer_role: 'EVIDENCE_REVIEWER', review_reference: 'REV-RET-1' },
    supersedes_entry_ids: ['ENTRY-001']
  });
  const result = validateEvidenceLedger(makeLedger({ entries: [makeEntry(), { ...entry, entry_id: 'ENTRY-002' }] }));
  assert.equal(result.valid, true, result.errors.join('\n'));
});

test('rejects duplicate source and entry identifiers', () => {
  const sources = [makeSource('SRC-1', 'ORIGIN-A'), makeSource('SRC-1', 'ORIGIN-B')];
  const result = validateEvidenceLedger(makeLedger({ sources }));
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.includes('is duplicated: SRC-1')));
});

test('rejects timestamps that move backward across the append sequence', () => {
  const entries = [
    makeEntry(),
    makeEntry({ entry_id: 'ENTRY-002', entry_type: 'CHALLENGE', recorded_at: '2026-11-09T08:59:00Z', contradicting_source_ids: ['SRC-2'], verification_status: 'CONTESTED', verification_review: { status: 'PENDING' } })
  ];
  const result = validateEvidenceLedger(makeLedger({ entries }));
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.includes('recorded_at must not move backward')));
});

test('single-source status requires exactly one supporting source', () => {
  const entry = makeEntry({
    verification_status: 'SINGLE_SOURCE',
    supporting_source_ids: ['SRC-1'],
    verification_review: { status: 'PENDING' }
  });
  const result = validateEvidenceLedger(makeLedger({ entries: [entry] }));
  assert.equal(result.valid, true, result.errors.join('\n'));
});

test('hash chain does not claim a digital signature or trusted storage', () => {
  const ledger = makeLedger();
  const result = validateEvidenceLedger(ledger);
  assert.equal(result.valid, true);
  assert.equal(result.integrityScope, 'HASH_CHAIN_ONLY_NO_SIGNATURE_NO_TRUSTED_STORAGE_NO_SOURCE_AUTHENTICATION');
});

test('accepts UTC timestamps with fractional seconds', () => {
  const ledger = makeLedger({
    sources: [
      makeSource('SRC-1', 'ORIGIN-A', { retrieved_at: '2026-11-09T08:30:00.123Z' }),
      makeSource('SRC-2', 'ORIGIN-B', { retrieved_at: '2026-11-09T08:31:00.456Z' })
    ],
    entries: [makeEntry({ recorded_at: '2026-11-09T08:59:59.999Z' })]
  });
  const result = validateEvidenceLedger(ledger);
  assert.equal(result.valid, true, result.errors.join('\n'));
});

test('accepts UTC timestamps with fractional seconds', () => {
  const ledger = makeLedger({
    sources: [
      makeSource('SRC-1', 'ORIGIN-A', { retrieved_at: '2026-11-09T08:30:00.123Z' }),
      makeSource('SRC-2', 'ORIGIN-B', { retrieved_at: '2026-11-09T08:31:00.456Z' })
    ],
    entries: [makeEntry({ recorded_at: '2026-11-09T08:59:59.999Z' })]
  });
  const result = validateEvidenceLedger(ledger);
  assert.equal(result.valid, true, result.errors.join('\n'));
});

test('rejects impossible calendar dates instead of accepting Date.parse normalization', () => {
  const ledger = makeLedger({
    sources: [
      makeSource('SRC-1', 'ORIGIN-A', { retrieved_at: '2026-02-30T00:00:00Z' }),
      makeSource('SRC-2', 'ORIGIN-B')
    ]
  });
  const result = validateEvidenceLedger(ledger);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.includes('valid UTC ISO-8601 timestamp')));
});
