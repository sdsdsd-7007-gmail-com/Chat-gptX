import { createHash } from 'node:crypto';
import { canonicalize } from './evidence-integrity.mjs';

const GENESIS = '0'.repeat(64);
const digest = (value) => createHash('sha256').update(canonicalize(value)).digest('hex');
const validHash = (v) => typeof v === 'string' && /^[a-f0-9]{64}$/.test(v);

/** Build one hash-linked audit event. Store it in an independently controlled append-only system. */
export function appendAuditEvent(events, event) {
  if (!Array.isArray(events) || !event || typeof event !== 'object') return { valid: false, reason: 'INVALID_AUDIT_INPUT' };
  const prior = verifyAuditChain(events);
  if (!prior.valid) return { valid: false, reason: 'EXISTING_AUDIT_CHAIN_INVALID' };
  const previousHash = events.length ? events[events.length - 1].eventHash : GENESIS;
  const body = { sequence: events.length + 1, previousHash, event };
  const entry = { ...body, eventHash: digest(body) };
  return { valid: true, events: [...events, entry], entry };
}

/** Detects edits, reordering, missing links and sequence gaps in the supplied snapshot. */
export function verifyAuditChain(events) {
  if (!Array.isArray(events)) return { valid: false, reason: 'AUDIT_CHAIN_NOT_ARRAY' };
  let previousHash = GENESIS;
  for (let i = 0; i < events.length; i += 1) {
    const entry = events[i];
    if (!entry || entry.sequence !== i + 1 || entry.previousHash !== previousHash || !entry.event || typeof entry.event !== 'object' || !validHash(entry.eventHash)) {
      return { valid: false, reason: 'AUDIT_CHAIN_LINK_INVALID', failedSequence: i + 1 };
    }
    const { eventHash, ...body } = entry;
    if (digest(body) !== eventHash) return { valid: false, reason: 'AUDIT_EVENT_TAMPERED', failedSequence: i + 1 };
    previousHash = eventHash;
  }
  return { valid: true, count: events.length, headHash: previousHash, scope: 'SNAPSHOT_TAMPER_EVIDENCE_ONLY' };
}
