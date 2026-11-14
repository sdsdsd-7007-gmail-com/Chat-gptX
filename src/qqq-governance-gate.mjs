import { createHash } from 'node:crypto';
import { runStudyCycle } from './assd-autopilot.mjs';

const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const sha256 = (value) => createHash('sha256').update(Buffer.from(value, 'utf8')).digest('hex');
function assertJsonCompatible(value, seen = new Set()) {
  if (value === null || typeof value === 'boolean') return;
  if (typeof value === 'string') {
    for (let i = 0; i < value.length; i += 1) {
      const code = value.charCodeAt(i);
      if (code >= 0xD800 && code <= 0xDBFF) {
        const next = value.charCodeAt(i + 1);
        if (!(next >= 0xDC00 && next <= 0xDFFF)) throw new TypeError('lone surrogate is not valid JCS input');
        i += 1;
      } else if (code >= 0xDC00 && code <= 0xDFFF) {
        throw new TypeError('lone surrogate is not valid JCS input');
      }
    }
    return;
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new TypeError('non-finite number is not valid JSON');
    return;
  }
  if (typeof value !== 'object' || value === undefined) throw new TypeError('value is not JSON-compatible');
  if (seen.has(value)) throw new TypeError('cyclic value is not valid JSON');
  seen.add(value);
  if (Array.isArray(value)) {
    const keys = Reflect.ownKeys(value);
    if (keys.some((key) => typeof key !== 'string' || (key !== 'length' && !/^(0|[1-9][0-9]*)$/.test(key)))) {
      throw new TypeError('array has non-JSON properties');
    }
    for (let i = 0; i < value.length; i += 1) {
      if (!Object.prototype.hasOwnProperty.call(value, i)) throw new TypeError('sparse arrays are not valid JCS input');
      const descriptor = Object.getOwnPropertyDescriptor(value, String(i));
      if (!descriptor || !('value' in descriptor)) throw new TypeError('accessors are not valid JCS input');
      assertJsonCompatible(descriptor.value, seen);
    }
  } else {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) throw new TypeError('only plain JSON objects are supported');
    const keys = Reflect.ownKeys(value);
    if (keys.some((key) => typeof key !== 'string') || keys.length !== Object.keys(value).length) {
      throw new TypeError('symbol or non-enumerable properties are not valid JCS input');
    }
    for (const key of keys) {
      assertJsonCompatible(key, seen);
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !('value' in descriptor)) throw new TypeError('accessors are not valid JCS input');
      assertJsonCompatible(descriptor.value, seen);
    }
  }
  seen.delete(value);
}

function canonical(value) {
  assertJsonCompatible(value);
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  return '{' + Object.keys(value).sort().map((key) => JSON.stringify(key) + ':' + canonical(value[key])).join(',') + '}';
}

export function evaluateControlRegistry(registry) {
  const issues = [];
  if (!isRecord(registry) || registry.schema_version !== '1.0.0' || !Array.isArray(registry.controls)) {
    return { valid: false, issues: ['control registry has an invalid envelope'], controlResults: [] };
  }
  const seen = new Set();
  for (const control of registry.controls) {
    if (!isRecord(control) || typeof control.control_id !== 'string' || !/^QGS-[0-9]{3,6}$/.test(control.control_id)) {
      issues.push('registry contains a malformed control or control ID');
      continue;
    }
    if (seen.has(control.control_id)) issues.push('duplicate control id: ' + control.control_id);
    seen.add(control.control_id);
  }
  return { valid: issues.length === 0, issues, controlCount: registry.controls.length };
}

export async function evaluateGovernanceGate({ registry, requiredControlIds, verifyEvidence, verifyTest }) {
  const registryResult = evaluateControlRegistry(registry);
  const issues = [...registryResult.issues];
  if (!registryResult.valid) return { allowed: false, issues, registry: registryResult, requiredControls: [] };
  if (!Array.isArray(requiredControlIds) || requiredControlIds.length === 0 || Array.from(requiredControlIds).some((id) => typeof id !== 'string' || !id)) {
    issues.push('requiredControlIds must be a non-empty array of control IDs');
    return { allowed: false, issues, registry: registryResult, requiredControls: [] };
  }
  const byId = new Map(registry.controls.map((control) => [control.control_id, control]));
  const evidenceCheck = typeof verifyEvidence === 'function' ? verifyEvidence : async () => false;
  const testCheck = typeof verifyTest === 'function' ? verifyTest : async () => false;
  const requiredResults = [];
  for (const id of requiredControlIds || []) {
    const control = byId.get(id);
    const localIssues = [];
    if (!control) {
      localIssues.push('required control is missing from registry');
    } else {
      if (control.lifecycle_status !== 'approved' || !['accept', 'accept_with_conditions'].includes(control.decision)) localIssues.push('required control has not passed approval gate');
      if (typeof control.owner !== 'string' || typeof control.reviewer !== 'string' || control.owner === control.reviewer) localIssues.push('required control needs distinct owner and reviewer');
      if (!Array.isArray(control.evidence_refs) || control.evidence_refs.length === 0 || Array.from(control.evidence_refs).some((ref) => typeof ref !== 'string' || !ref)) localIssues.push('required control has invalid or missing evidence references');
      if (!Array.isArray(control.test_refs) || control.test_refs.length === 0 || Array.from(control.test_refs).some((ref) => typeof ref !== 'string' || !ref)) localIssues.push('required control has invalid or missing test references');
      const evidenceRefs = Array.isArray(control.evidence_refs) ? Array.from(control.evidence_refs).filter((ref) => typeof ref === 'string' && ref) : [];
      const testRefs = Array.isArray(control.test_refs) ? Array.from(control.test_refs).filter((ref) => typeof ref === 'string' && ref) : [];
      for (const ref of evidenceRefs) {
        let verified = false;
        try { verified = await evidenceCheck(ref, control); } catch { verified = false; }
        if (verified !== true) localIssues.push('evidence reference is not verified: ' + ref);
      }
      for (const ref of testRefs) {
        let passed = false;
        try { passed = await testCheck(ref, control); } catch { passed = false; }
        if (passed !== true) localIssues.push('test reference is not verified as passing: ' + ref);
      }
    }
    requiredResults.push({ controlId: id, allowed: localIssues.length === 0, issues: localIssues });
    for (const issue of localIssues) issues.push(id + ': ' + issue);
  }
  return { allowed: registryResult.valid && issues.length === 0, issues, registry: registryResult, requiredControls: requiredResults };
}

export async function runGovernedStudyCycle({ study, config, registry, requiredControlIds, verifyEvidence, verifyTest }) {
  const gate = await evaluateGovernanceGate({ registry, requiredControlIds, verifyEvidence, verifyTest });
  if (!gate.allowed) {
    return { engine: 'QQQ_GOVERNED_AUTOPILOT', state: 'BLOCKED_BY_GOVERNANCE', updateProposal: null, issues: gate.issues, governance: gate };
  }
  const result = runStudyCycle(study, config);
  return { ...result, engine: 'QQQ_GOVERNED_AUTOPILOT', governance: gate };
}

// Hash-chain integrity is tamper-evident, not immutable without an independently administered WORM store.
export function createAuditRecord({ sequence, previousHash, eventType, actor, subjectId, outcome, evidenceRefs = [], occurredAt }) {
  if (!Number.isSafeInteger(sequence) || sequence < 1) throw new TypeError('sequence must be a positive safe integer');
  if (typeof eventType !== 'string' || !eventType.trim()) throw new TypeError('eventType is required');
  if (typeof actor !== 'string' || !actor.trim()) throw new TypeError('actor is required');
  if (typeof subjectId !== 'string' || !subjectId.trim()) throw new TypeError('subjectId is required');
  if (typeof outcome !== 'string' || !outcome.trim()) throw new TypeError('outcome is required');
  if (typeof occurredAt !== 'string' || Number.isNaN(Date.parse(occurredAt))) throw new TypeError('occurredAt must be a timestamp');
  assertJsonCompatible(evidenceRefs);
  if (!Array.isArray(evidenceRefs) ||
      Array.from(evidenceRefs).some((ref) => typeof ref !== 'string' || !ref.trim())) {
    throw new TypeError('evidenceRefs must be a dense array of non-empty strings');
  }
  const payload = { sequence, previousHash: previousHash || null, eventType, actor, subjectId, outcome, evidenceRefs: [...evidenceRefs], occurredAt };
  assertJsonCompatible(payload);
  return { ...payload, recordHash: sha256(canonical(payload)) };
}

export function verifyAuditChain(records) {
  if (!Array.isArray(records)) return { valid: false, issues: ['audit records must be an array'] };
  const issues = [];
  let previousHash = null;
  const expectedKeys = new Set([
    'sequence', 'previousHash', 'eventType', 'actor', 'subjectId',
    'outcome', 'evidenceRefs', 'occurredAt', 'recordHash'
  ]);

  for (let index = 0; index < records.length; index += 1) {
    if (!Object.prototype.hasOwnProperty.call(records, index)) {
      issues.push('audit record array is sparse at index ' + index);
      continue;
    }

    const record = records[index];
    if (!isRecord(record)) {
      issues.push('record ' + index + ' is malformed');
      continue;
    }

    try {
      assertJsonCompatible(record);
    } catch (error) {
      issues.push('record ' + index + ' is not JSON-compatible: ' + String(error?.message || error));
      continue;
    }

    const keys = Object.keys(record);
    if (keys.length !== expectedKeys.size || keys.some((key) => !expectedKeys.has(key))) {
      issues.push('record ' + index + ' has an invalid audit-record shape');
      continue;
    }

    const { recordHash, ...payload } = record;
    if (!Number.isSafeInteger(payload.sequence) || payload.sequence !== index + 1) {
      issues.push('record sequence is not contiguous at index ' + index);
    }
    if (typeof payload.eventType !== 'string' || !payload.eventType.trim() ||
        typeof payload.actor !== 'string' || !payload.actor.trim() ||
        typeof payload.subjectId !== 'string' || !payload.subjectId.trim() ||
        typeof payload.outcome !== 'string' || !payload.outcome.trim()) {
      issues.push('record ' + index + ' is missing required audit identity or event fields');
    }
    if (payload.previousHash !== previousHash) {
      issues.push('previous hash mismatch at sequence ' + payload.sequence);
    }
    if (!Array.isArray(payload.evidenceRefs) ||
        Array.from(payload.evidenceRefs).some((ref) => typeof ref !== 'string' || !ref.trim())) {
      issues.push('record ' + index + ' has invalid evidence references');
    }
    if (typeof payload.occurredAt !== 'string' || Number.isNaN(Date.parse(payload.occurredAt))) {
      issues.push('record ' + index + ' has an invalid occurredAt timestamp');
    }
    if (typeof recordHash !== 'string' || !/^[a-f0-9]{64}$/.test(recordHash)) {
      issues.push('record ' + index + ' has an invalid SHA-256 record hash');
      continue;
    }

    try {
      if (sha256(canonical(payload)) !== recordHash) {
        issues.push('record hash mismatch at sequence ' + payload.sequence);
      }
    } catch (error) {
      issues.push('record ' + index + ' cannot be canonicalized: ' + String(error?.message || error));
      continue;
    }
    previousHash = recordHash;
  }

  return {
    valid: issues.length === 0,
    issues,
    headHash: issues.length === 0 ? previousHash : null,
    recordCount: records.length
  };
}

export async function appendAuditRecord(store, record) {
  if (!isRecord(store) || typeof store.appendIfHead !== 'function' || typeof store.readAll !== 'function') {
    throw new TypeError('audit store must implement readAll() and atomic appendIfHead(record, expectedPreviousHash)');
  }
  const existing = await store.readAll();
  const verified = verifyAuditChain(existing);
  if (!verified.valid) throw new Error('existing audit chain is invalid; refusing append');
  const candidate = structuredClone(record);
  if (!isRecord(candidate) || candidate.sequence !== existing.length + 1 ||
      (candidate.previousHash || null) !== verified.headHash) {
    throw new Error('audit record does not extend the current chain head');
  }
  const proposed = verifyAuditChain([...existing, candidate]);
  if (!proposed.valid) throw new Error('candidate audit record is invalid; refusing persistence');
  const appended = await store.appendIfHead(candidate, verified.headHash);
  if (appended !== true) throw new Error('atomic audit append rejected: chain head changed');
  const after = await store.readAll();
  const afterVerification = verifyAuditChain(after);
  const candidateIndex = existing.length;
  if (!afterVerification.valid || after.length <= candidateIndex ||
      after[candidateIndex]?.sequence !== candidate.sequence ||
      after[candidateIndex]?.recordHash !== candidate.recordHash) {
    throw new Error('audit store failed append verification');
  }
  return afterVerification;
}
