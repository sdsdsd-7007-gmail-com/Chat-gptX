const DOMAINS = ['D','M','S','A','O','G','L','T'];
export const DRIFT_CHECK_IDS = Object.freeze(DOMAINS.flatMap((prefix) =>
  Array.from({ length: 6 }, (_, index) => prefix + String(index + 1).padStart(2, '0'))
));

const CHECK_ID_SET = new Set(DRIFT_CHECK_IDS);
const STATUSES = new Set(['PASS', 'WARN', 'FAIL', 'NOT_RUN']);
const SEVERITIES = new Set(['INFO', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL']);
const ALLOWED_FIELDS = new Set([
  'schema_version', 'check_id', 'check_version', 'status', 'severity', 'run_id',
  'timestamp_utc', 'commit_sha', 'owner', 'reviewer', 'notes', 'evidence_reference',
  'observed_value', 'threshold'
]);
const SHA_RE = /^[a-f0-9]{40}$/i;
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const nonEmpty = (value) => typeof value === 'string' && value.trim().length > 0;

function isStrictUtcTimestamp(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(value)) return false;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return false;
  const [datePart, timePart] = value.split('T');
  const [year, month, day] = datePart.split('-').map(Number);
  const [hour, minute, second] = timePart.replace(/Z$/, '').split('.')[0].split(':').map(Number);
  return date.getUTCFullYear() === year && date.getUTCMonth() + 1 === month &&
    date.getUTCDate() === day && date.getUTCHours() === hour &&
    date.getUTCMinutes() === minute && date.getUTCSeconds() === second;
}

export function validateDriftResult(result) {
  const errors = [];
  if (!isRecord(result)) return { valid: false, errors: ['result must be an object'] };
  for (const key of Object.keys(result)) {
    if (!ALLOWED_FIELDS.has(key)) errors.push('unsupported field: ' + key);
  }
  if (result.schema_version !== '1.0') errors.push('schema_version must be 1.0');
  if (!CHECK_ID_SET.has(result.check_id)) errors.push('check_id is not in the V6 registry');
  if (!STATUSES.has(result.status)) errors.push('status must be PASS, WARN, FAIL, or NOT_RUN');
  if (!SEVERITIES.has(result.severity)) errors.push('severity is invalid');
  for (const key of ['check_version', 'run_id', 'owner', 'reviewer', 'notes']) {
    if (!nonEmpty(result[key])) errors.push(key + ' must be a non-empty string');
  }
  if (!isStrictUtcTimestamp(result.timestamp_utc)) errors.push('timestamp_utc must be a real UTC ISO timestamp with seconds and trailing Z');
  if (!nonEmpty(result.commit_sha) || !SHA_RE.test(result.commit_sha)) errors.push('commit_sha must be a 40-character hexadecimal SHA');
  if (typeof result.evidence_reference !== 'string') errors.push('evidence_reference must be a string');
  if (result.status !== 'NOT_RUN' && !nonEmpty(result.evidence_reference)) {
    errors.push('evidence_reference is required unless status is NOT_RUN');
  }
  return { valid: errors.length === 0, errors };
}

export function evaluateDriftSet(results) {
  if (!Array.isArray(results)) {
    return { decision: 'HOLD', releaseAuthorized: false, missing: [...DRIFT_CHECK_IDS], duplicates: [], invalid: [{ index: -1, errors: ['results must be an array'] }], blocking: [] };
  }
  const seen = new Set();
  const duplicates = [];
  const invalid = [];
  const blocking = [];
  const statuses = [];
  results.forEach((result, index) => {
    const validation = validateDriftResult(result);
    if (!validation.valid) invalid.push({ index, check_id: result?.check_id ?? null, errors: validation.errors });
    if (isRecord(result) && CHECK_ID_SET.has(result.check_id)) {
      if (seen.has(result.check_id)) duplicates.push(result.check_id);
      seen.add(result.check_id);
      statuses.push(result.status);
      if (result.status === 'FAIL' || result.status === 'NOT_RUN') blocking.push({ check_id: result.check_id, status: result.status });
    }
  });
  const missing = DRIFT_CHECK_IDS.filter((id) => !seen.has(id));
  let decision = 'READY_FOR_INDEPENDENT_REVIEW';
  if (missing.length || duplicates.length || invalid.length || blocking.length) decision = 'HOLD';
  else if (statuses.includes('WARN')) decision = 'REVIEW_REQUIRED';
  return { decision, releaseAuthorized: false, missing, duplicates, invalid, blocking };
}
