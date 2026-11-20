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
const DEFAULT_MAX_AGE_MS = 24 * 60 * 60 * 1000;
const DEFAULT_MAX_FUTURE_SKEW_MS = 5 * 60 * 1000;
const DEFAULT_MAX_TIMESTAMP_SPREAD_MS = 15 * 60 * 1000;
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const nonEmpty = (value) => typeof value === 'string' && value.trim().length > 0;

function isStrictUtcTimestamp(value) {
  if (typeof value !== 'string' || /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(value) === false) return false;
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
  if (nonEmpty(result.owner) && nonEmpty(result.reviewer) &&
      result.owner.trim().toLowerCase() === result.reviewer.trim().toLowerCase()) {
    errors.push('owner and reviewer must identify different people');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Aggregates one complete, coherent evidence set.
 * expectedCommitSha is mandatory: a set cannot become review-ready unless it
 * is bound to the exact candidate commit. Freshness and timestamp coherence
 * are checked fail-closed; none of these checks grants release authority.
 */
export function evaluateDriftSet(results, options = {}) {
  if (!Array.isArray(results)) {
    return {
      decision: 'HOLD', releaseAuthorized: false, missing: [...DRIFT_CHECK_IDS],
      duplicates: [], invalid: [{ index: -1, errors: ['results must be an array'] }],
      blocking: [], coherence_errors: ['results must be an array']
    };
  }

  const {
    expectedCommitSha,
    nowUtc = new Date(),
    maxAgeMs = DEFAULT_MAX_AGE_MS,
    maxFutureSkewMs = DEFAULT_MAX_FUTURE_SKEW_MS,
    maxTimestampSpreadMs = DEFAULT_MAX_TIMESTAMP_SPREAD_MS
  } = options ?? {};
  const coherenceErrors = [];
  if (!nonEmpty(expectedCommitSha) || !SHA_RE.test(expectedCommitSha)) {
    coherenceErrors.push('expectedCommitSha must be a 40-character hexadecimal SHA');
  }
  const nowMs = nowUtc instanceof Date ? nowUtc.getTime() : Date.parse(nowUtc);
  if (!Number.isFinite(nowMs)) coherenceErrors.push('nowUtc must be a valid date or UTC timestamp');
  if (!Number.isFinite(maxAgeMs) || maxAgeMs <= 0) coherenceErrors.push('maxAgeMs must be a positive finite number');
  if (!Number.isFinite(maxFutureSkewMs) || maxFutureSkewMs < 0) coherenceErrors.push('maxFutureSkewMs must be a non-negative finite number');
  if (!Number.isFinite(maxTimestampSpreadMs) || maxTimestampSpreadMs < 0) coherenceErrors.push('maxTimestampSpreadMs must be a non-negative finite number');

  const seen = new Set();
  const duplicates = [];
  const invalid = [];
  const blocking = [];
  const statuses = [];
  const registeredRecords = [];

  results.forEach((result, index) => {
    const validation = validateDriftResult(result);
    if (!validation.valid) invalid.push({ index, check_id: result?.check_id ?? null, errors: validation.errors });
    if (isRecord(result) && CHECK_ID_SET.has(result.check_id)) {
      registeredRecords.push(result);
      if (seen.has(result.check_id)) duplicates.push(result.check_id);
      seen.add(result.check_id);
      statuses.push(result.status);
      if (result.status === 'FAIL' || result.status === 'NOT_RUN' || result.severity === 'CRITICAL') {
        blocking.push({ check_id: result.check_id, status: result.status, severity: result.severity });
      }
    }
  });

  const missing = DRIFT_CHECK_IDS.filter((id) => !seen.has(id));
  const runIds = [...new Set(registeredRecords.map((record) => record.run_id).filter(nonEmpty))];
  const commitShas = [...new Set(registeredRecords.map((record) => record.commit_sha).filter((sha) => nonEmpty(sha) && SHA_RE.test(sha)).map((sha) => sha.toLowerCase()))];
  const timestamps = registeredRecords
    .map((record) => Date.parse(record.timestamp_utc))
    .filter(Number.isFinite);

  if (runIds.length !== 1) coherenceErrors.push('all 48 checks must share exactly one run_id');
  if (commitShas.length !== 1) coherenceErrors.push('all 48 checks must share exactly one commit_sha');
  if (commitShas.length === 1 && nonEmpty(expectedCommitSha) && commitShas[0] !== expectedCommitSha.toLowerCase()) {
    coherenceErrors.push('evidence commit_sha does not match expectedCommitSha');
  }
  if (timestamps.length !== DRIFT_CHECK_IDS.length) {
    coherenceErrors.push('all 48 checks must have valid timestamps for freshness validation');
  } else {
    const oldest = Math.min(...timestamps);
    const newest = Math.max(...timestamps);
    if (newest - oldest > maxTimestampSpreadMs) coherenceErrors.push('check timestamps exceed the permitted run window');
    if (Number.isFinite(nowMs)) {
      if (nowMs - oldest > maxAgeMs) coherenceErrors.push('evidence set is stale');
      if (newest - nowMs > maxFutureSkewMs) coherenceErrors.push('evidence set timestamp is too far in the future');
    }
  }

  let decision = 'READY_FOR_INDEPENDENT_REVIEW';
  if (missing.length || duplicates.length || invalid.length || blocking.length || coherenceErrors.length) decision = 'HOLD';
  else if (statuses.includes('WARN')) decision = 'REVIEW_REQUIRED';

  return {
    decision,
    releaseAuthorized: false,
    missing,
    duplicates,
    invalid,
    blocking,
    coherence_errors: coherenceErrors,
    evidence_summary: {
      run_ids: runIds,
      commit_shas: commitShas,
      timestamp_count: timestamps.length,
      max_timestamp_spread_ms: timestamps.length ? Math.max(...timestamps) - Math.min(...timestamps) : null
    }
  };
}
