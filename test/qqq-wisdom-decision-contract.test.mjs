import test from 'node:test';
import assert from 'node:assert/strict';
import { REQUIRED_GATE_CATEGORIES, validateWisdomDecisionRecord } from '../src/qqq-wisdom-decision-contract.mjs';

function makeRecord(overrides = {}) {
  const evidence = [
    { evidence_id: 'EV-001', epistemic_class: 'FACT', summary: 'A source-backed baseline observation.', source_ref: 'https://example.org/source-a', retrieved_at: '2026-11-09T08:00:00Z' },
    { evidence_id: 'EV-002', epistemic_class: 'ATTRIBUTED', summary: 'An attributed stakeholder statement.', source_ref: 'https://example.org/source-b', retrieved_at: '2026-11-09T08:05:00Z' },
  ];
  const hard_gates = REQUIRED_GATE_CATEGORIES.map((category, index) => ({
    gate_id: 'G-' + String(index + 1).padStart(2, '0'), category, outcome: 'PASS', evidence_refs: ['EV-001'],
  }));
  return {
    schema_version: '1.0', decision_id: 'WD-TEST-001', created_at: '2026-11-09T08:10:00Z',
    decision_question: 'Which bounded option should be presented for human review?',
    impact_class: 'LOW', owner_role: 'DECISION_OWNER', evidence,
    assumptions: [{ assumption_id: 'AS-001', statement: 'The baseline remains representative.', impact_if_wrong: 'Expected benefit may be overstated.' }],
    stakeholders: [{ stakeholder_group: 'Affected service users', impact_summary: 'Service continuity may change.', consultation_status: 'CONSULTED' }],
    options: [
      { option_id: 'OPT-KEEP', title: 'Maintain current state', option_kind: 'MAINTAIN_CURRENT_STATE', description: 'Make no change this cycle.', benefits: ['Avoids an untested change.'], harms: ['Current limitations remain.'], reversibility: 'HIGH', dependencies: [], evidence_refs: ['EV-001'] },
      { option_id: 'OPT-LIMITED', title: 'Limited reversible pilot', option_kind: 'PROPOSED_ACTION', description: 'Run a small isolated time-bounded pilot.', benefits: ['Produces additional evidence.'], harms: ['Consumes limited staff time.'], reversibility: 'HIGH', dependencies: ['Approved isolated test environment'], evidence_refs: ['EV-001', 'EV-002'] },
    ],
    hard_gates, review: { independent_review_status: 'NOT_REQUIRED' },
    recommendation: {
      disposition: 'READY_FOR_HUMAN_REVIEW', selected_option_id: 'OPT-LIMITED',
      rationale: 'The limited pilot is reversible and improves the evidence base.',
      confidence_statement: 'Structural completeness only; source authenticity and operational readiness are not established.',
    },
    ...overrides,
  };
}

test('accepts a complete low-impact proposal for human review', () => {
  const r = validateWisdomDecisionRecord(makeRecord());
  assert.equal(r.valid, true, r.errors.join('\n'));
  assert.equal(r.canPresentForHumanReview, true);
});

test('requires all ten hard-gate categories', () => {
  const record = makeRecord();
  record.hard_gates = record.hard_gates.filter(g => g.category !== 'HUMAN_DIGNITY');
  const r = validateWisdomDecisionRecord(record);
  assert.equal(r.valid, false);
  assert.ok(r.errors.some(e => e.includes('HUMAN_DIGNITY')));
});

test('a failed non-compensable gate blocks readiness', () => {
  const record = makeRecord();
  record.hard_gates.find(g => g.category === 'RIGHTS_PRIVACY').outcome = 'FAIL';
  const r = validateWisdomDecisionRecord(record);
  assert.equal(r.valid, false);
  assert.ok(r.errors.some(e => e.includes('failed non-compensable gate')));
});

test('high-impact decisions require an independent review', () => {
  const r = validateWisdomDecisionRecord(makeRecord({ impact_class: 'HIGH' }));
  assert.equal(r.valid, false);
  assert.ok(r.errors.some(e => e.includes('requires a PASS independent review')));
});

test('unknown gates block readiness for high-impact decisions', () => {
  const record = makeRecord({ impact_class: 'HIGH', review: { independent_review_status: 'PASS', reviewer_role: 'INDEPENDENT_REVIEWER', review_reference: 'REV-001' } });
  record.hard_gates.find(g => g.category === 'SUSTAINABILITY').outcome = 'UNKNOWN';
  const r = validateWisdomDecisionRecord(record);
  assert.equal(r.valid, false);
  assert.ok(r.errors.some(e => e.includes('any UNKNOWN gate')));
});

test('rejects unknown fields', () => {
  const r = validateWisdomDecisionRecord(makeRecord({ wisdom_score: 99 }));
  assert.equal(r.valid, false);
  assert.ok(r.errors.some(e => e.includes('wisdom_score is not allowed')));
});

test('rejects duplicate evidence IDs and dangling references', () => {
  const record = makeRecord();
  record.evidence.push({ ...record.evidence[0] });
  record.options[1].evidence_refs.push('EV-MISSING');
  const r = validateWisdomDecisionRecord(record);
  assert.equal(r.valid, false);
  assert.ok(r.errors.some(e => e.includes('duplicates EV-001')));
  assert.ok(r.errors.some(e => e.includes('unknown evidence EV-MISSING')));
});

test('requires at least two alternatives and a baseline', () => {
  const record = makeRecord();
  record.options = [record.options[1]];
  const r = validateWisdomDecisionRecord(record);
  assert.equal(r.valid, false);
  assert.ok(r.errors.some(e => e.includes('at least two alternatives')));
  assert.ok(r.errors.some(e => e.includes('baseline alternative')));
});

test('does not accept unknown impact as a known low-impact decision', () => {
  const r = validateWisdomDecisionRecord(makeRecord({ impact_class: 'UNKNOWN' }));
  assert.equal(r.valid, false);
  assert.ok(r.errors.some(e => e.includes('impact_class')));
});

test('structural validation does not imply authorization or execution', () => {
  const r = validateWisdomDecisionRecord(makeRecord());
  assert.equal(r.valid, true);
  assert.equal(r.canPresentForHumanReview, true);
  assert.equal('authorized' in r, false);
  assert.equal('executed' in r, false);
});

test('rejects duplicate gate categories', () => {
  const record = makeRecord();
  record.hard_gates[1].category = record.hard_gates[0].category;
  const r = validateWisdomDecisionRecord(record);
  assert.equal(r.valid, false);
  assert.ok(r.errors.some(e => e.includes('record.hard_gates') && e.includes('duplicates')));
});

test('rejects unknown gate categories even when all required gates are present', () => {
  const record = makeRecord();
  record.hard_gates.push({
    gate_id: 'G-EXTRA',
    category: 'SUSTAINABLITY',
    outcome: 'FAIL',
    evidence_refs: ['EV-001'],
  });
  const r = validateWisdomDecisionRecord(record);
  assert.equal(r.valid, false);
  assert.equal(r.canPresentForHumanReview, false);
  assert.ok(r.errors.some(e => e.includes('record.hard_gates[10].category has an unsupported value')));
});

test('MEDIUM impact may be presented for human review with an explicitly UNKNOWN gate', () => {
  const record = makeRecord({ impact_class: 'MEDIUM' });
  record.hard_gates.find(g => g.category === 'SUSTAINABILITY').outcome = 'UNKNOWN';
  const r = validateWisdomDecisionRecord(record);
  assert.equal(r.valid, true, r.errors.join('\\n'));
  assert.equal(r.canPresentForHumanReview, true);
  assert.equal(record.hard_gates.find(g => g.category === 'SUSTAINABILITY').outcome, 'UNKNOWN');
});

test('accepts high impact only after independent review and known gates pass', () => {
  const record = makeRecord({
    impact_class: 'HIGH',
    review: { independent_review_status: 'PASS', reviewer_role: 'INDEPENDENT_REVIEWER', review_reference: 'REV-001' },
  });
  const r = validateWisdomDecisionRecord(record);
  assert.equal(r.valid, true, r.errors.join('\n'));
  assert.equal(r.canPresentForHumanReview, true);
});

test('rejects impossible calendar dates in decision timestamps', () => {
  const decision = makeRecord();
  decision.created_at = '2026-02-30T00:00:00Z';
  const result = validateWisdomDecisionRecord(decision);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.includes('valid UTC ISO-8601 timestamp')));
});

test('accepts decision timestamps with millisecond precision', () => {
  const result = validateWisdomDecisionRecord(makeRecord({ created_at: '2026-11-09T08:10:00.123Z' }));
  assert.equal(result.valid, true, result.errors.join('\\n'));
});
