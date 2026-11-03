const SYSTEMS = new Set(['Q', 'Z', 'QZ', 'QQQ', 'SIN']);
const EVIDENCE_TYPES = new Set(['DESIGN', 'SOURCE', 'TEST', 'REVIEW', 'SECURITY', 'STAGING', 'RECOVERY', 'APPROVAL']);
const ENVIRONMENTS = new Set(['OFFLINE', 'CI', 'STAGING', 'PRODUCTION']);
const RESULTS = new Set(['PASS', 'FAIL', 'BLOCKED', 'NOT_RUN', 'NOT_APPLICABLE']);
const STATES = [
  'DESIGNED_PROPOSED',
  'IMPLEMENTED_UNVERIFIED',
  'UNIT_TESTED',
  'CONTRACT_VERIFIED',
  'INTEGRATION_TESTED_STAGING',
  'SECURITY_REVIEWED',
  'OPERATIONALLY_APPROVED',
  'RELEASED'
];
const TERMINAL = new Set(['SUSPENDED', 'REVOKED']);

function nonEmpty(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

export function validateEvidenceRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    return { valid: false, errors: ['record must be an object'] };
  }

  const required = [
    'evidence_id', 'claim_id', 'system', 'component', 'evidence_type',
    'artifact_ref', 'artifact_digest', 'version', 'observed_at',
    'environment', 'result', 'owner', 'reviewer', 'decision', 'limitations'
  ];
  for (const key of required) {
    if (!(key in record)) errors.push('missing required field: ' + key);
  }
  for (const key of required) {
    if (key in record && !nonEmpty(record[key])) errors.push('field must be a non-empty string: ' + key);
  }

  if (record.system && !SYSTEMS.has(record.system)) errors.push('unknown system');
  if (record.evidence_type && !EVIDENCE_TYPES.has(record.evidence_type)) errors.push('unknown evidence_type');
  if (record.environment && !ENVIRONMENTS.has(record.environment)) errors.push('unknown environment');
  if (record.result && !RESULTS.has(record.result)) errors.push('unknown result');

  if (record.artifact_digest && !/^sha256:[a-f0-9]{64}$/.test(record.artifact_digest)) {
    errors.push('artifact_digest must be a lowercase SHA-256 digest');
  }
  if (record.observed_at && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(record.observed_at)) {
    errors.push('observed_at must be an ISO-8601 UTC timestamp');
  }
  if (record.result === 'PASS') {
    if (record.reviewer === 'NOT_ASSIGNED') errors.push('PASS requires an assigned reviewer');
    if (record.owner && record.reviewer && record.owner === record.reviewer) {
      errors.push('independent reviewer must differ from owner');
    }
    if (record.decision === 'PENDING' || record.decision === 'NOT_RECORDED') {
      errors.push('PASS requires a recorded decision');
    }
    if (record.artifact_ref === 'NOT_AVAILABLE') errors.push('PASS requires an immutable artifact reference');
  }
  return { valid: errors.length === 0, errors };
}

export function canTransition(from, to, evidence = []) {
  if (!STATES.includes(from) && !TERMINAL.has(from)) return false;
  if (TERMINAL.has(from)) return false;
  if (TERMINAL.has(to)) return true;
  const fromIndex = STATES.indexOf(from);
  const toIndex = STATES.indexOf(to);
  if (fromIndex < 0 || toIndex !== fromIndex + 1) return false;

  const requiredResults = evidence.filter((item) => item && item.result === 'PASS');
  if (requiredResults.length === 0) return false;
  if (evidence.some((item) => !validateEvidenceRecord(item).valid)) return false;

  const requiredType = {
    IMPLEMENTED_UNVERIFIED: 'SOURCE',
    UNIT_TESTED: 'TEST',
    CONTRACT_VERIFIED: 'TEST',
    INTEGRATION_TESTED_STAGING: 'STAGING',
    SECURITY_REVIEWED: 'SECURITY',
    OPERATIONALLY_APPROVED: 'APPROVAL',
    RELEASED: 'APPROVAL'
  }[to];
  if (!requiredResults.some((item) => item.evidence_type === requiredType)) return false;
  if (to === 'INTEGRATION_TESTED_STAGING' && !requiredResults.some((item) => item.environment === 'STAGING')) return false;
  if (to === 'RELEASED' && !requiredResults.some((item) => item.environment === 'PRODUCTION')) return false;

  if (to === 'OPERATIONALLY_APPROVED') {
    return requiredResults.some((item) =>
      item.evidence_type === 'APPROVAL' &&
      item.reviewer !== item.owner &&
      item.decision !== 'PENDING' &&
      item.decision !== 'NOT_RECORDED'
    );
  }
  if (to === 'RELEASED') {
    return requiredResults.some((item) =>
      item.evidence_type === 'APPROVAL' &&
      item.environment === 'PRODUCTION' &&
      item.reviewer !== item.owner
    );
  }
  return true;
}

export function validateAcceptanceRegister(rows, evidenceById = new Map()) {
  const errors = [];
  if (!Array.isArray(rows) || rows.length !== 20) {
    return { valid: false, errors: ['acceptance register must contain exactly 20 criteria'] };
  }
  const expected = Array.from({ length: 20 }, (_, i) => 'SIN12-' + String(i + 1).padStart(2, '0'));
  const seen = new Set();
  for (const row of rows) {
    if (!row || typeof row !== 'object') {
      errors.push('criterion must be an object');
      continue;
    }
    if (!expected.includes(row.id)) errors.push('unknown criterion id: ' + row.id);
    if (seen.has(row.id)) errors.push('duplicate criterion id: ' + row.id);
    seen.add(row.id);
    if (!RESULTS.has(row.status)) errors.push('invalid status for ' + row.id);
    if (row.status === 'PASS') {
      if (!Array.isArray(row.evidence_ids) || row.evidence_ids.length === 0) {
        errors.push('PASS requires evidence_ids for ' + row.id);
      } else {
        for (const id of row.evidence_ids) {
          const record = evidenceById.get(id);
          if (!record || record.result !== 'PASS' || !validateEvidenceRecord(record).valid) {
            errors.push('missing or invalid PASS evidence ' + id + ' for ' + row.id);
          }
        }
      }
    }
  }
  for (const id of expected) if (!seen.has(id)) errors.push('missing criterion: ' + id);
  return { valid: errors.length === 0, errors };
}

export const lifecycleStates = Object.freeze([...STATES, ...TERMINAL]);
