import { createHash } from 'node:crypto';

const GENESIS = '0'.repeat(64);
const HEX_256 = /^[a-f0-9]{64}$/i;

function canonicalize(value, ancestors = new WeakSet()) {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return JSON.stringify(value);
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new TypeError('non-finite numbers are not allowed');
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    if (ancestors.has(value)) throw new TypeError('circular value');
    ancestors.add(value);
    const out = '[' + value.map(item => canonicalize(item, ancestors)).join(',') + ']';
    ancestors.delete(value);
    return out;
  }
  if (typeof value === 'object') {
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) throw new TypeError('plain JSON objects required');
    if (ancestors.has(value)) throw new TypeError('circular value');
    ancestors.add(value);
    const out = '{' + Object.keys(value).sort().map(key =>
      JSON.stringify(key) + ':' + canonicalize(value[key], ancestors)
    ).join(',') + '}';
    ancestors.delete(value);
    return out;
  }
  throw new TypeError('JSON-compatible values required');
}

function hashEvent(eventWithoutHash) {
  return createHash('sha256').update(canonicalize(eventWithoutHash), 'utf8').digest('hex');
}

/**
 * Build an in-memory, hash-linked evidence ledger.
 * This detects accidental or partial tampering; it is NOT immutable storage.
 * Persist signed checkpoints to an independently administered WORM store for production.
 */
export function appendEvidenceEvent(events, input) {
  if (!Array.isArray(events)) throw new TypeError('events must be an array');
  const verification = verifyEvidenceLedger(events);
  if (!verification.valid) throw new Error('cannot append to an invalid ledger');
  const required = ['eventId', 'occurredAt', 'actorRef', 'eventType', 'subjectRef', 'evidenceDigest', 'policyVersion'];
  for (const field of required) {
    if (typeof input?.[field] !== 'string' || input[field].length === 0) {
      throw new TypeError(field + ' is required');
    }
  }
  if (!HEX_256.test(input.evidenceDigest)) throw new TypeError('evidenceDigest must be SHA-256');
  if (!Number.isFinite(Date.parse(input.occurredAt)) || !input.occurredAt.endsWith('Z')) {
    throw new TypeError('occurredAt must be a valid UTC timestamp');
  }
  if (events.some(event => event.eventId === input.eventId)) throw new Error('duplicate eventId');
  const eventBody = {
    sequence: events.length + 1,
    eventId: input.eventId,
    occurredAt: input.occurredAt,
    actorRef: input.actorRef,
    eventType: input.eventType,
    subjectRef: input.subjectRef,
    evidenceDigest: input.evidenceDigest,
    policyVersion: input.policyVersion,
    previousHash: events.length ? events[events.length - 1].eventHash : GENESIS
  };
  const event = { ...eventBody, eventHash: hashEvent(eventBody) };
  return [...events, Object.freeze(event)];
}

export function verifyEvidenceLedger(events) {
  if (!Array.isArray(events)) return { valid: false, checked: 0, errors: ['events must be an array'] };
  const errors = [];
  let previousHash = GENESIS;
  for (let index = 0; index < events.length; index += 1) {
    const event = events[index];
    if (!event || typeof event !== 'object' || Array.isArray(event)) {
      errors.push('invalid event at sequence ' + (index + 1));
      continue;
    }
    const { eventHash, ...body } = event;
    if (body.sequence !== index + 1) errors.push('sequence mismatch at ' + (index + 1));
    if (body.previousHash !== previousHash) errors.push('previous hash mismatch at ' + (index + 1));
    if (typeof eventHash !== 'string' || !HEX_256.test(eventHash)) {
      errors.push('invalid event hash at ' + (index + 1));
    } else {
      try {
        const expected = hashEvent(body);
        if (expected !== eventHash) errors.push('event hash mismatch at ' + (index + 1));
      } catch {
        errors.push('event body is not canonical JSON at ' + (index + 1));
      }
    }
    if (typeof eventHash === 'string' && HEX_256.test(eventHash)) previousHash = eventHash;
  }
  return { valid: errors.length === 0, checked: events.length, headHash: events.at(-1)?.eventHash ?? GENESIS, errors };
}

export const evidenceLedgerGenesisHash = GENESIS;
