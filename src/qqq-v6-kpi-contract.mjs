const SHA_RE = /^[a-f0-9]{40}$/i;
const STATUSES = new Set(['DRAFT', 'MEASURED', 'VERIFIED', 'REJECTED', 'NOT_RUN']);
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const nonEmpty = (value) => typeof value === 'string' && value.trim().length > 0;
const finiteNumber = (value) => typeof value === 'number' && Number.isFinite(value);

function strictUtcMillis(value) {
  if (typeof value !== 'string' || /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(value) === false) return null;
  const millis = Date.parse(value);
  if (!Number.isFinite(millis)) return null;
  const date = new Date(millis);
  const [datePart, timePart] = value.split('T');
  const [year, month, day] = datePart.split('-').map(Number);
  const [hour, minute, second] = timePart.replace(/Z$/, '').split('.')[0].split(':').map(Number);
  if (date.getUTCFullYear() !== year || date.getUTCMonth() + 1 !== month ||
      date.getUTCDate() !== day || date.getUTCHours() !== hour ||
      date.getUTCMinutes() !== minute || date.getUTCSeconds() !== second) return null;
  return millis;
}

/**
 * Semantic checks that JSON Schema cannot reliably express:
 * chronological periods, distinct owner/reviewer identities, and arithmetic.
 * The KPI record contract defines actual = numerator / denominator for
 * MEASURED and VERIFIED records. Negative numerators remain valid for metrics
 * that explicitly measure signed deltas; metric meaning belongs in the
 * versioned KPI definition registry.
 */
export function validateKpiRecord(record, { ratioTolerance = 1e-9, expectedCommitSha } = {}) {
  const errors = [];
  if (!isRecord(record)) return { valid: false, errors: ['record must be an object'] };
  if (!finiteNumber(ratioTolerance) || ratioTolerance < 0) errors.push('ratioTolerance must be a non-negative finite number');

  if (record.schema_version !== '1.0') errors.push('schema_version must be 1.0');
  if (typeof record.kpi_id !== 'string' || !/^[A-Z][A-Z0-9_-]{2,63}$/.test(record.kpi_id)) errors.push('kpi_id is invalid');
  if (typeof record.kpi_version !== 'string' || /^\d+\.\d+\.\d+$/.test(record.kpi_version) === false) errors.push('kpi_version must be semantic version');
  for (const key of ['name', 'definition', 'unit', 'source_reference', 'owner_id', 'reviewer_id', 'evidence_reference']) {
    if (!nonEmpty(record[key])) errors.push(key + ' must be a non-empty string');
  }
  if (!STATUSES.has(record.status)) errors.push('status is invalid');
  if (!['higher_is_better', 'lower_is_better', 'target_range', 'informational'].includes(record.direction)) errors.push('direction is invalid');
  if (!nonEmpty(record.commit_sha) || !SHA_RE.test(record.commit_sha)) {
    errors.push('commit_sha must be a 40-character hexadecimal SHA');
  } else if (expectedCommitSha !== undefined) {
    if (!nonEmpty(expectedCommitSha) || !SHA_RE.test(expectedCommitSha)) errors.push('expectedCommitSha must be a 40-character hexadecimal SHA');
    else if (record.commit_sha.toLowerCase() !== expectedCommitSha.toLowerCase()) errors.push('commit_sha does not match expectedCommitSha');
  }

  const start = strictUtcMillis(record.period_start_utc);
  const end = strictUtcMillis(record.period_end_utc);
  if (start === null) errors.push('period_start_utc must be a real UTC ISO timestamp');
  if (end === null) errors.push('period_end_utc must be a real UTC ISO timestamp');
  if (start !== null && end !== null && end <= start) errors.push('period_end_utc must be after period_start_utc');

  if (nonEmpty(record.owner_id) && nonEmpty(record.reviewer_id) &&
      record.owner_id.trim().toLowerCase() === record.reviewer_id.trim().toLowerCase()) {
    errors.push('owner_id and reviewer_id must identify different people');
  }
  if (!Number.isInteger(record.sample_size) || record.sample_size < 0) errors.push('sample_size must be a non-negative integer');

  for (const key of ['baseline', 'target']) {
    if (record[key] !== null && !finiteNumber(record[key])) errors.push(key + ' must be a finite number or null');
  }
  if (record.uncertainty !== undefined && record.uncertainty !== null &&
      (!finiteNumber(record.uncertainty) || record.uncertainty < 0)) {
    errors.push('uncertainty must be a non-negative finite number or null');
  }

  if (record.status === 'MEASURED' || record.status === 'VERIFIED') {
    if (expectedCommitSha === undefined) errors.push('expectedCommitSha is required for measured KPI records');
    if (!finiteNumber(record.numerator)) errors.push('numerator must be finite for measured records');
    if (!finiteNumber(record.denominator) || record.denominator <= 0) errors.push('denominator must be finite and greater than zero for measured records');
    if (!finiteNumber(record.actual)) errors.push('actual must be finite for measured records');
    if (!Number.isInteger(record.sample_size) || record.sample_size < 1) errors.push('sample_size must be at least one for measured records');
    if (finiteNumber(record.numerator) && finiteNumber(record.denominator) && record.denominator > 0 && finiteNumber(record.actual) &&
        finiteNumber(ratioTolerance) && ratioTolerance >= 0) {
      const expected = record.numerator / record.denominator;
      const scale = Math.max(1, Math.abs(expected), Math.abs(record.actual));
      if (Math.abs(record.actual - expected) > ratioTolerance * scale) {
        errors.push('actual must equal numerator divided by denominator within ratioTolerance');
      }
    }
  }

  return { valid: errors.length === 0, errors };
}
