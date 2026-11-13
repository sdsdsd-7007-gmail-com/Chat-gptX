import { createHash } from 'node:crypto';
import { runStudyCycle } from './assd-autopilot.mjs';

const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const sha256 = (value) => createHash('sha256').update(value).digest('hex');

function canonical(value) {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (isRecord(value)) return '{' + Object.keys(value).sort().map((key) => JSON.stringify(key) + ':' + canonical(value[key])).join(',') + '}';
  return JSON.stringify(value);
}

export function evaluateControlRegistry(registry) {
  const issues = [];
  if (!isRecord(registry) || registry.schema_version !== '1.0.0' || !Array.isArray(registry.controls)) {
    return { allowed: false, issues: ['control registry has an invalid envelope'], controlResults: [] };
  }
  const seen = new Set();
  for (const control of registry.controls) {
    if (!isRecord(control) || typeof control.control_id !== 'string') {
      issues.push('registry contains a malformed control');
      continue;
    }
    if (seen.has(control.control_id)) issues.push('duplicate control id: ' + control.control_id);
    seen.add(control.control_id);
  }
  const controlResults = registry.controls.map((control) => {
    const localIssues = [];
    if (!isRecord(control)) return { controlId: null, allowed: false, issues: ['control is not an object'] };
    if (control.lifecycle_status !== 'approved') localIssues.push('control is not approved');
    if (!['accept', 'accept_with_conditions'].includes(control.decision)) localIssues.push('control decision is not accepted');
    if (!Array.isArray(control.evidence_refs) || control.evidence_refs.length === 0) localIssues.push('control has no evidence references');
    if (!Array.isArray(control.test_refs) || control.test_refs.length === 0) localIssues.push('control has no test references');
    if (typeof control.owner !== 'string' || typeof control.reviewer !== 'string' || control.owner === control.reviewer) localIssues.push('control requires distinct owner and reviewer');
    return { controlId: control.control_id || null, allowed: localIssues.length === 0, issues: localIssues };
  });
  for (const result of controlResults) {
    for (const issue of result.issues) issues.push(result.controlId + ': ' + issue);
  }
  return { allowed: issues.length === 0, issues, controlResults };
}

export async function evaluateGovernanceGate({ registry, requiredControlIds, verifyEvidence, verifyTest }) {
  const registryResult = evaluateControlRegistry(registry);
  const issues = [...registryResult.issues];
  if (!Array.isArray(requiredControlIds) || requiredControlIds.length === 0) {
    issues.push('requiredControlIds must be a non-empty array');
  }
  const byId = new Map((registry?.controls || []).filter(isRecord).map((control) => [control.control_id, control]));
  const evidenceCheck = typeof verifyEvidence === 'function' ? verifyEvidence : async () => false;
  const testCheck = typeof verifyTest === 'function' ? verifyTest : async () => false;
  const requiredResults = [];
  for (const id of requiredControlIds || []) {
    const control = byId.get(id);
    const localIssues = [];
    if (!control) {
      localIssues.push('required control is missing from registry');
    } else {
      if (control.lifecycle_status !== 'approved' || !['accept', 'accept_with_conditions'].includes(control.decision)) {
        localIssues.push('required control has not passed approval gate');
      }
      for (const ref of control.evidence_refs || []) {
        let verified = false;
        try { verified = await evidenceCheck(ref, control); } catch { verified = false; }
        if (verified !== true) localIssues.push('evidence reference is not verified: ' + ref);
      }
      for (const ref of control.test_refs || []) {
        let passed = false;
        try { passed = await testCheck(ref, control); } catch { passed = false; }
        if (passed !== true) localIssues.push('test reference is not verified as passing: ' + ref);
      }
    }
    requiredResults.push({ controlId: id, allowed: localIssues.length === 0, issues: localIssues });
    for (const issue of localIssues) issues.push(id + ': ' + issue);
  }
  return { allowed: issues.length === 0 && registryResult.allowed, issues, registry: registryResult, requiredControls: requiredResults };
}

export async function runGovernedStudyCycle({ study, config, registry, requiredControlIds, verifyEvidence, verifyTest }) {
  const gate = await evaluateGovernanceGate({ registry, requiredControlIds, verifyEvidence, verifyTest });
  if (!gate.allowed) {
    return {
      engine: 'QQQ_GOVERNED_AUTOPILOT',
      state: 'BLOCKED_BY_GOVERNANCE',
      updateProposal: null,
      issues: gate.issues,
      governance: gate
    };
  }
  const result = runStudyCycle(study, config);
  return { ...result, engine: 'QQQ_GOVERNED_AUTOPILOT', governance: gate };
}

// Tamper-evident hash-chain record. Actual immutability requires an external WORM/append-only store.
export function createAuditRecord({ sequence, previousHash, eventType, actor, subjectId, outcome, evidenceRefs = [], occurredAt }) {
  if (!Number.isSafeInteger(sequence) || sequence < 1) throw new TypeError('sequence must be a positive safe integer');
  if (typeof eventType !== 'string' || !eventType.trim()) throw new TypeError('eventType is required');
  if (typeof actor !== 'string' || !actor.trim()) throw new TypeError('actor is required');
  if (typeof subjectId !== 'string' || !subjectId.trim()) throw new TypeError('subjectId is required');
  if (typeof outcome !== 'string' || !outcome.trim()) throw new TypeError('outcome is required');
  if (typeof occurredAt !== 'string' || Number.isNaN(Date.parse(occurredAt))) throw new TypeError('occurredAt must be a timestamp');
  const payload = { sequence, previousHash: previousHash || null, eventType, actor, subjectId, outcome, evidenceRefs: [...evidenceRefs], occurredAt };
  return { ...payload, recordHash: sha256(canonical(payload)) };
}

export function verifyAuditChain(records) {
  if (!Array.isArray(records)) return { valid: false, issues: ['audit records must be an array'] };
  const issues = [];
  let previousHash = null;
  records.forEach((record, index) => {
    if (!isRecord(record)) { issues.push('record ' + index + ' is malformed'); return; }
    const { recordHash, ...payload } = record;
    if (payload.sequence !== index + 1) issues.push('record sequence is not contiguous at index ' + index);
    if ((payload.previousHash || null) !== previousHash) issues.push('previous hash mismatch at sequence ' + payload.sequence);
    if (sha256(canonical(payload)) !== recordHash) issues.push('record hash mismatch at sequence ' + payload.sequence);
    previousHash = recordHash;
  });
  return { valid: issues.length === 0, issues, headHash: records.at(-1)?.recordHash || null, recordCount: records.length };
}

export async function appendAuditRecord(store, record) {
  if (!isRecord(store) || typeof store.append !== 'function' || typeof store.readAll !== 'function') {
    throw new TypeError('audit store must implement append(record) and readAll()');
  }
  const existing = await store.readAll();
  const verified = verifyAuditChain(existing);
  if (!verified.valid) throw new Error('existing audit chain is invalid; refusing append');
  if (record.sequence !== existing.length + 1 || (record.previousHash || null) !== verified.headHash) {
    throw new Error('audit record does not extend the current chain head');
  }
  await store.append(structuredClone(record));
  const after = await store.readAll();
  const afterVerification = verifyAuditChain(after);
  if (!afterVerification.valid || after.length !== existing.length + 1 || after.at(-1).recordHash !== record.recordHash) {
    throw new Error('audit store failed append verification');
  }
  return afterVerification;
}
