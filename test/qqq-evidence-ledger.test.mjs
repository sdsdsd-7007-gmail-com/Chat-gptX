import test from 'node:test';
import assert from 'node:assert/strict';
import { appendEvidenceEvent, verifyEvidenceLedger } from '../src/qqq-evidence-ledger.mjs';

const event = (eventId = 'evt-1') => ({
  eventId,
  occurredAt: '2026-11-13T12:00:00.000Z',
  actorRef: 'role:reviewer-1',
  eventType: 'ENGINE_RESULT_RECORDED',
  subjectRef: 'task:synthetic-1',
  evidenceDigest: 'a'.repeat(64),
  policyVersion: 'policy-v1'
});

test('appends and verifies a first evidence event', () => {
  const ledger = appendEvidenceEvent([], event());
  assert.equal(ledger.length, 1);
  assert.equal(verifyEvidenceLedger(ledger).valid, true);
});

test('links each event to the preceding event hash', () => {
  const first = appendEvidenceEvent([], event());
  const second = appendEvidenceEvent(first, event('evt-2'));
  assert.equal(second[1].previousHash, first[0].eventHash);
  assert.equal(verifyEvidenceLedger(second).valid, true);
});

test('detects a modified event body', () => {
  const ledger = appendEvidenceEvent([], event());
  const altered = [{ ...ledger[0], eventType: 'ALTERED' }];
  assert.equal(verifyEvidenceLedger(altered).valid, false);
});

test('detects removal from the middle of a chain', () => {
  let ledger = appendEvidenceEvent([], event('evt-1'));
  ledger = appendEvidenceEvent(ledger, event('evt-2'));
  ledger = appendEvidenceEvent(ledger, event('evt-3'));
  assert.equal(verifyEvidenceLedger([ledger[0], ledger[2]]).valid, false);
});

test('rejects duplicate event IDs', () => {
  const ledger = appendEvidenceEvent([], event());
  assert.throws(() => appendEvidenceEvent(ledger, event()), /duplicate eventId/);
});

test('rejects non-SHA256 evidence references', () => {
  assert.throws(() => appendEvidenceEvent([], { ...event(), evidenceDigest: 'bad' }), /SHA-256/);
});

test('rejects timestamps without UTC Z suffix', () => {
  assert.throws(() => appendEvidenceEvent([], { ...event(), occurredAt: '2026-11-13T12:00:00+03:00' }), /UTC timestamp/);
});

test('does not mutate the original ledger', () => {
  const first = appendEvidenceEvent([], event());
  const second = appendEvidenceEvent(first, event('evt-2'));
  assert.equal(first.length, 1);
  assert.equal(second.length, 2);
});

test('reports a valid empty ledger', () => {
  assert.equal(verifyEvidenceLedger([]).valid, true);
});
