const ALLOWED_KEYS = new Set([
  'contract_version', 'task_id', 'trace_id', 'project_id', 'task_type',
  'data_classification', 'source_refs', 'engines', 'execution_mode',
  'authorization_ref', 'expected_output', 'requester_role', 'created_at'
]);

const ENGINES = new Set(['gemini', 'jiminy']);
const TASK_TYPES = new Set(['research', 'analysis', 'learning', 'evaluation', 'draft']);
const CLASSIFICATIONS = new Set(['public', 'synthetic', 'approved_internal']);
const EXECUTION_MODES = new Set(['analysis_only', 'recommendation_only']);
const OUTPUTS = new Set([
  'evidence_report', 'comparison_report', 'learning_artifact', 'recommendation_draft'
]);
const ROLES = new Set(['requester', 'project_owner', 'reviewer', 'service']);
const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]+$/;

function isStrictUtcDateTime(value) {
  if (typeof value !== 'string') return false;
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?Z$/);
  if (!match) return false;
  const instant = new Date(value);
  return !Number.isNaN(instant.getTime()) && Number(match[1]) >= 1 &&
    instant.getUTCFullYear() === Number(match[1]) &&
    instant.getUTCMonth() + 1 === Number(match[2]) &&
    instant.getUTCDate() === Number(match[3]) &&
    instant.getUTCHours() === Number(match[4]) &&
    instant.getUTCMinutes() === Number(match[5]) &&
    instant.getUTCSeconds() === Number(match[6]);
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function has(set, value) {
  return typeof value === 'string' && set.has(value);
}

/**
 * Validate a QQQ dual-engine request envelope.
 * This validates request metadata only; it does not authenticate a user,
 * verify an approval reference, call an engine, or authorize side effects.
 */
export function validateDualEngineEnvelope(value) {
  const errors = [];
  if (!isRecord(value)) {
    return { valid: false, errors: ['envelope must be an object'] };
  }

  for (const key of Object.keys(value)) {
    if (!ALLOWED_KEYS.has(key)) errors.push('unsupported field: ' + key);
  }

  const required = [
    'contract_version', 'task_id', 'trace_id', 'project_id', 'task_type',
    'data_classification', 'source_refs', 'engines', 'execution_mode',
    'authorization_ref', 'expected_output', 'requester_role', 'created_at'
  ];
  for (const key of required) {
    if (!Object.hasOwn(value, key)) errors.push('missing required field: ' + key);
  }

  if (value.contract_version !== '1.0.0') errors.push('unsupported contract_version');
  if (value.project_id !== 'QQQ') errors.push('project_id must be QQQ');

  for (const key of ['task_id', 'trace_id']) {
    if (typeof value[key] !== 'string' || value[key].length < 3 ||
        value[key].length > 128 || !ID_PATTERN.test(value[key])) {
      errors.push(key + ' must be a valid 3-128 character identifier');
    }
  }

  if (!has(TASK_TYPES, value.task_type)) errors.push('unsupported task_type');
  if (!has(CLASSIFICATIONS, value.data_classification)) {
    errors.push('unsupported data_classification');
  }
  if (!has(EXECUTION_MODES, value.execution_mode)) {
    errors.push('unsupported execution_mode');
  }
  if (!has(OUTPUTS, value.expected_output)) errors.push('unsupported expected_output');
  if (!has(ROLES, value.requester_role)) errors.push('unsupported requester_role');

  if (!Array.isArray(value.engines) || value.engines.length < 1 ||
      value.engines.length > 2) {
    errors.push('engines must contain one or two approved engine IDs');
  } else {
    if (new Set(value.engines).size !== value.engines.length) {
      errors.push('engines must not contain duplicates');
    }
    for (const engine of value.engines) {
      if (typeof engine !== 'string' || !ENGINES.has(engine)) {
        errors.push('unsupported engine ID');
      }
    }
  }

  if (!Array.isArray(value.source_refs) || value.source_refs.length > 64 ||
      value.source_refs.some(ref => typeof ref !== 'string' || ref.length < 1 || ref.length > 512)) {
    errors.push('source_refs must be an array of at most 64 non-empty references');
  } else if (new Set(value.source_refs).size !== value.source_refs.length) {
    errors.push('source_refs must not contain duplicates');
  }

  if (value.authorization_ref !== null &&
      (typeof value.authorization_ref !== 'string' ||
       value.authorization_ref.length < 1 || value.authorization_ref.length > 256)) {
    errors.push('authorization_ref must be null or a 1-256 character reference');
  }
  if (value.data_classification === 'approved_internal' &&
      (typeof value.authorization_ref !== 'string' || value.authorization_ref.length === 0)) {
    errors.push('approved_internal data requires authorization_ref');
  }

  if (!isStrictUtcDateTime(value.created_at)) {
    errors.push('created_at must be a real UTC ISO 8601 date-time with trailing Z');
  }

  return { valid: errors.length === 0, errors };
}
