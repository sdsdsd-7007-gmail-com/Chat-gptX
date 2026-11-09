import { createHash } from 'node:crypto';

const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/;
const DIGEST = /^[a-f0-9]{64}$/;
const DATE = /^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])T([01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?Z$/;
const ENUMS = {
  sourceType: new Set(['PRIMARY_RECORD','OFFICIAL_STATEMENT','DIRECT_INTERVIEW','DATASET','INDEPENDENT_REPORTING','SECONDARY_REPORT','OTHER']),
  dependency: new Set(['ORIGINAL','DERIVATIVE','UNKNOWN']),
  independence: new Set(['INDEPENDENT','DEPENDENT','UNKNOWN']),
  review: new Set(['PENDING','PASS','FAIL','NOT_REQUIRED']),
  entryType: new Set(['OBSERVATION','CHALLENGE','CORRECTION','RETRACTION']),
  epistemic: new Set(['OBSERVED_FACT','ATTRIBUTED_CLAIM','INFERENCE','HYPOTHESIS','UNKNOWN']),
  verification: new Set(['UNASSESSED','SINGLE_SOURCE','CORROBORATED','CONTESTED','RETRACTED'])
};
const SOURCE_KEYS = ['source_id','publisher','canonical_url','source_type','published_at','observed_at','retrieved_at','source_origin_id','dependency_status','derived_from','content_sha256','capture_ref','language','geography','independence'];
const ENTRY_KEYS = ['entry_id','claim_id','entry_type','recorded_at','recorded_by_role','statement','epistemic_class','supporting_source_ids','contradicting_source_ids','verification_status','verification_review','confidence_notes','supersedes_entry_ids','previous_entry_hash','entry_hash'];
const INDEPENDENCE_KEYS = ['status','review_status','reviewer_role','review_reference'];
const REVIEW_KEYS = ['status','reviewer_role','review_reference'];

function isPlainObject(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

export function canonicalEvidenceJson(value, seen = new Set()) {
  if (value === null) return 'null';
  if (typeof value === 'string' || typeof value === 'boolean') return JSON.stringify(value);
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new TypeError('NON_FINITE_NUMBER');
    return Object.is(value, -0) ? '0' : JSON.stringify(value);
  }
  if (typeof value !== 'object') throw new TypeError('NON_JSON_VALUE');
  if (seen.has(value)) throw new TypeError('CYCLIC_VALUE');
  seen.add(value);
  try {
    if (Array.isArray(value)) {
      const ownKeys = Reflect.ownKeys(value).filter(key => key !== 'length');
      if (ownKeys.some(key => typeof key !== 'string' || !/^\d+$/.test(key)) ||
          ownKeys.length !== value.length) throw new TypeError('NON_JSON_ARRAY_SHAPE');
      const items = [];
      for (let i = 0; i < value.length; i += 1) {
        if (!Object.prototype.hasOwnProperty.call(value, i)) throw new TypeError('SPARSE_ARRAY');
        const descriptor = Object.getOwnPropertyDescriptor(value, String(i));
        if (!descriptor || !('value' in descriptor) || !descriptor.enumerable) throw new TypeError('NON_DATA_PROPERTY');
        items.push(canonicalEvidenceJson(descriptor.value, seen));
      }
      return '[' + items.join(',') + ']';
    }
    if (!isPlainObject(value)) throw new TypeError('NON_PLAIN_OBJECT');
    const ownKeys = Reflect.ownKeys(value);
    if (ownKeys.some(key => typeof key !== 'string')) throw new TypeError('SYMBOL_KEY');
    const parts = [];
    for (const key of ownKeys.sort()) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !('value' in descriptor) || !descriptor.enumerable) throw new TypeError('NON_DATA_PROPERTY');
      parts.push(JSON.stringify(key) + ':' + canonicalEvidenceJson(descriptor.value, seen));
    }
    return '{' + parts.join(',') + '}';
  } finally {
    seen.delete(value);
  }
}

const sha256 = value => createHash('sha256').update(value, 'utf8').digest('hex');

export function hashEvidenceEntry(entry) {
  if (!isPlainObject(entry)) throw new TypeError('ENTRY_OBJECT_REQUIRED');
  const payload = {};
  for (const key of Object.keys(entry)) if (key !== 'entry_hash') payload[key] = entry[key];
  return sha256(canonicalEvidenceJson(payload));
}

/**
 * Build a deterministic hash-linked snapshot. This is not a signature, a
 * trusted timestamp, immutable storage, or proof that its source claims are true.
 */
export function buildEvidenceLedgerSnapshot({ ledger_id, created_at, sources, entries } = {}) {
  if (!Array.isArray(entries)) throw new TypeError('ENTRIES_REQUIRED');
  let previous = null;
  const sealedEntries = entries.map(entry => {
    const next = { ...entry, previous_entry_hash: previous, entry_hash: '' };
    next.entry_hash = hashEvidenceEntry(next);
    previous = next.entry_hash;
    return next;
  });
  return {
    schema_version: '1.0',
    ledger_id,
    created_at,
    sources,
    entries: sealedEntries,
    head_hash: previous
  };
}

function add(errors, message) { errors.push(message); }
function object(value, allowed, path, errors) {
  if (!isPlainObject(value)) { add(errors, path + ' must be an object'); return false; }
  for (const key of Object.keys(value)) if (!allowed.includes(key)) add(errors, path + '.' + key + ' is not allowed');
  return true;
}
function required(value, fields, path, errors) {
  for (const field of fields) if (!Object.prototype.hasOwnProperty.call(value, field)) add(errors, path + '.' + field + ' is required');
}
function text(value, path, errors, max = 2000) {
  if (typeof value !== 'string' || value.trim().length === 0 || value.length > max || value !== value.trim()) add(errors, path + ' must be a trimmed non-empty string (max ' + max + ')');
}
function enumValue(value, allowed, path, errors) {
  if (!allowed.has(value)) add(errors, path + ' has an unsupported value');
}
function timestamp(value, path, errors) {
  const match = typeof value === 'string' ? DATE.exec(value) : null;
  const parsed = match ? Date.parse(value) : Number.NaN;
  const date = Number.isFinite(parsed) ? new Date(parsed) : null;
  const calendarMatches = date && date.getUTCFullYear() === Number(match[1]) &&
    date.getUTCMonth() + 1 === Number(match[2]) && date.getUTCDate() === Number(match[3]) &&
    date.getUTCHours() === Number(match[4]);
  if (!calendarMatches) add(errors, path + ' must be a valid UTC ISO-8601 timestamp');
}
function stringArray(value, path, errors, max = 100, min = 0) {
  if (!Array.isArray(value) || value.length < min || value.length > max) { add(errors, path + ' must contain ' + min + '..' + max + ' items'); return false; }
  value.forEach((item, index) => text(item, path + '[' + index + ']', errors, 200));
  const seen = new Set();
  value.forEach((item, index) => {
    if (seen.has(item)) add(errors, path + '[' + index + '] is duplicated');
    seen.add(item);
  });
  return true;
}
function unique(items, key, path, errors) {
  const seen = new Set();
  items.forEach((item, index) => {
    const id = item?.[key];
    if (typeof id !== 'string') return;
    if (seen.has(id)) add(errors, path + '[' + index + '].' + key + ' is duplicated: ' + id);
    seen.add(id);
  });
}
function reviewObject(value, path, errors) {
  if (!object(value, REVIEW_KEYS, path, errors)) return;
  required(value, ['status'], path, errors);
  enumValue(value.status, ENUMS.review, path + '.status', errors);
  if (value.status === 'PASS') {
    text(value.reviewer_role, path + '.reviewer_role', errors, 120);
    text(value.review_reference, path + '.review_reference', errors, 2048);
  }
}

export function validateEvidenceLedger(ledger, { expectedHeadHash } = {}) {
  const errors = [];
  const rootKeys = ['schema_version','ledger_id','created_at','sources','entries','head_hash'];
  if (!object(ledger, rootKeys, 'ledger', errors)) {
    return { valid: false, blocked: true, errors, entryCount: 0, headHash: null, externalAnchorMatched: false };
  }
  required(ledger, rootKeys, 'ledger', errors);
  if (ledger.schema_version !== '1.0') add(errors, 'ledger.schema_version must equal 1.0');
  text(ledger.ledger_id, 'ledger.ledger_id', errors, 200);
  timestamp(ledger.created_at, 'ledger.created_at', errors);
  if (!Array.isArray(ledger.sources) || ledger.sources.length < 1 || ledger.sources.length > 10000) add(errors, 'ledger.sources must contain 1..10000 sources');
  if (!Array.isArray(ledger.entries) || ledger.entries.length < 1 || ledger.entries.length > 10000) add(errors, 'ledger.entries must contain 1..10000 entries');
  const sources = Array.isArray(ledger.sources) ? ledger.sources : [];
  const entries = Array.isArray(ledger.entries) ? ledger.entries : [];
  unique(sources, 'source_id', 'ledger.sources', errors);
  unique(entries, 'entry_id', 'ledger.entries', errors);

  const sourceMap = new Map();
  sources.forEach((source, index) => {
    const path = 'ledger.sources[' + index + ']';
    if (!object(source, SOURCE_KEYS, path, errors)) return;
    required(source, ['source_id','publisher','canonical_url','source_type','retrieved_at','source_origin_id','dependency_status','derived_from','content_sha256','capture_ref','independence'], path, errors);
    text(source.source_id, path + '.source_id', errors, 200);
    text(source.publisher, path + '.publisher', errors, 300);
    text(source.canonical_url, path + '.canonical_url', errors, 2048);
    enumValue(source.source_type, ENUMS.sourceType, path + '.source_type', errors);
    for (const field of ['published_at','observed_at','retrieved_at']) if (field in source) timestamp(source[field], path + '.' + field, errors);
    if (!('retrieved_at' in source)) add(errors, path + '.retrieved_at is required');
    text(source.source_origin_id, path + '.source_origin_id', errors, 200);
    enumValue(source.dependency_status, ENUMS.dependency, path + '.dependency_status', errors);
    stringArray(source.derived_from, path + '.derived_from', errors, 100, 0);
    if (source.dependency_status === 'ORIGINAL' && Array.isArray(source.derived_from) && source.derived_from.length !== 0) add(errors, path + ' ORIGINAL source cannot declare derived_from');
    if (source.dependency_status === 'DERIVATIVE' && Array.isArray(source.derived_from) && source.derived_from.length === 0) add(errors, path + ' DERIVATIVE source requires derived_from');
    if (!DIGEST.test(source.content_sha256 ?? '')) add(errors, path + '.content_sha256 must be lowercase SHA-256 hex');
    text(source.capture_ref, path + '.capture_ref', errors, 2048);
    if ('language' in source) text(source.language, path + '.language', errors, 32);
    if ('geography' in source) text(source.geography, path + '.geography', errors, 160);
    if (object(source.independence, INDEPENDENCE_KEYS, path + '.independence', errors)) {
      required(source.independence, ['status','review_status'], path + '.independence', errors);
      enumValue(source.independence.status, ENUMS.independence, path + '.independence.status', errors);
      enumValue(source.independence.review_status, ENUMS.review, path + '.independence.review_status', errors);
      if (['INDEPENDENT','DEPENDENT'].includes(source.independence.status)) {
        if (source.independence.review_status !== 'PASS') add(errors, path + ' assessed independence requires a PASS review');
        text(source.independence.reviewer_role, path + '.independence.reviewer_role', errors, 120);
        text(source.independence.review_reference, path + '.independence.review_reference', errors, 2048);
      }
      if (source.independence.status === 'INDEPENDENT' &&
          (source.dependency_status !== 'ORIGINAL' || source.source_origin_id === 'UNKNOWN')) {
        add(errors, path + ' cannot be assessed INDEPENDENT with derivative or UNKNOWN origin');
      }
    }
    if (typeof source.source_id === 'string') sourceMap.set(source.source_id, source);
  });

  for (const [sourceId, source] of sourceMap) {
    for (const parentId of Array.isArray(source.derived_from) ? source.derived_from : []) {
      if (!sourceMap.has(parentId)) add(errors, 'source ' + sourceId + ' derives from unknown source ' + parentId);
    }
  }
  const visiting = new Set();
  const visited = new Set();
  function visit(sourceId) {
    if (visiting.has(sourceId)) { add(errors, 'source dependency cycle detected at ' + sourceId); return; }
    if (visited.has(sourceId)) return;
    visiting.add(sourceId);
    const source = sourceMap.get(sourceId);
    for (const parentId of Array.isArray(source?.derived_from) ? source.derived_from : []) if (sourceMap.has(parentId)) visit(parentId);
    visiting.delete(sourceId);
    visited.add(sourceId);
  }
  for (const sourceId of sourceMap.keys()) visit(sourceId);

  const priorEntries = new Map();
  const lastRecordedAt = Number.NEGATIVE_INFINITY;
  let lastTime = lastRecordedAt;
  let previousHash = null;
  entries.forEach((entry, index) => {
    const path = 'ledger.entries[' + index + ']';
    if (!object(entry, ENTRY_KEYS, path, errors)) return;
    required(entry, ENTRY_KEYS, path, errors);
    for (const field of ['entry_id','claim_id']) text(entry[field], path + '.' + field, errors, 200);
    enumValue(entry.entry_type, ENUMS.entryType, path + '.entry_type', errors);
    timestamp(entry.recorded_at, path + '.recorded_at', errors);
    if (Number.isFinite(Date.parse(entry.recorded_at))) {
      const time = Date.parse(entry.recorded_at);
      if (time < lastTime) add(errors, path + '.recorded_at must not move backward');
      lastTime = time;
    }
    text(entry.recorded_by_role, path + '.recorded_by_role', errors, 120);
    text(entry.statement, path + '.statement', errors, 3000);
    enumValue(entry.epistemic_class, ENUMS.epistemic, path + '.epistemic_class', errors);
    stringArray(entry.supporting_source_ids, path + '.supporting_source_ids', errors, 100, 1);
    stringArray(entry.contradicting_source_ids, path + '.contradicting_source_ids', errors, 100, 0);
    const supporting = Array.isArray(entry.supporting_source_ids) ? entry.supporting_source_ids : [];
    const contradicting = Array.isArray(entry.contradicting_source_ids) ? entry.contradicting_source_ids : [];
    for (const sourceId of [...supporting, ...contradicting]) if (!sourceMap.has(sourceId)) add(errors, path + ' references unknown source ' + sourceId);
    for (const sourceId of supporting) if (contradicting.includes(sourceId)) add(errors, path + ' source cannot both support and contradict the same entry');
    enumValue(entry.verification_status, ENUMS.verification, path + '.verification_status', errors);
    reviewObject(entry.verification_review, path + '.verification_review', errors);
    if ('confidence_notes' in entry) text(entry.confidence_notes, path + '.confidence_notes', errors, 2000);
    stringArray(entry.supersedes_entry_ids, path + '.supersedes_entry_ids', errors, 100, 0);
    const supersedes = Array.isArray(entry.supersedes_entry_ids) ? entry.supersedes_entry_ids : [];
    for (const priorId of supersedes) {
      const prior = priorEntries.get(priorId);
      if (!prior) add(errors, path + ' supersedes an entry that does not precede it: ' + priorId);
      else if (prior.claim_id !== entry.claim_id) add(errors, path + ' may supersede only an entry for the same claim');
    }
    if (['CORRECTION','RETRACTION'].includes(entry.entry_type) && supersedes.length === 0) add(errors, path + ' correction/retraction must supersede an earlier entry');
    if (entry.entry_type === 'RETRACTION' && entry.verification_status !== 'RETRACTED') add(errors, path + ' RETRACTION must use RETRACTED verification status');
    if (entry.verification_status === 'RETRACTED' && entry.entry_type !== 'RETRACTION') add(errors, path + ' RETRACTED status requires RETRACTION entry type');
    if (entry.entry_type === 'CHALLENGE' && contradicting.length === 0) add(errors, path + ' CHALLENGE requires contradicting sources');
    if (entry.verification_status === 'CONTESTED' && (supporting.length === 0 || contradicting.length === 0)) add(errors, path + ' CONTESTED requires supporting and contradicting sources');
    if (entry.verification_status === 'SINGLE_SOURCE' && supporting.length !== 1) add(errors, path + ' SINGLE_SOURCE requires exactly one supporting source');
    if (entry.verification_status === 'CORROBORATED') {
      const supportSources = supporting.map(id => sourceMap.get(id)).filter(Boolean);
      const origins = new Set(supportSources.map(source => source.source_origin_id));
      if (supporting.length < 2 || origins.size < 2 || origins.has('UNKNOWN')) add(errors, path + ' CORROBORATED requires at least two distinct known source origins');
      for (const source of supportSources) {
        if (source.independence?.status !== 'INDEPENDENT' || source.independence?.review_status !== 'PASS') {
          add(errors, path + ' CORROBORATED source lacks a reviewed independent-origin assessment: ' + source.source_id);
        }
      }
      if (entry.verification_review?.status !== 'PASS') add(errors, path + ' CORROBORATED requires a PASS verification review');
    }
    if (entry.previous_entry_hash !== previousHash) add(errors, path + '.previous_entry_hash does not match prior entry');
    if (!DIGEST.test(entry.entry_hash ?? '')) add(errors, path + '.entry_hash must be lowercase SHA-256 hex');
    else {
      try {
        const computed = hashEvidenceEntry(entry);
        if (computed !== entry.entry_hash) add(errors, path + '.entry_hash does not match canonical entry content');
      } catch (error) {
        add(errors, path + '.entry_hash cannot be computed: ' + error.message);
      }
    }
    if (DIGEST.test(entry.entry_hash ?? '')) previousHash = entry.entry_hash;
    if (typeof entry.entry_id === 'string') priorEntries.set(entry.entry_id, entry);
  });

  if (!DIGEST.test(ledger.head_hash ?? '')) add(errors, 'ledger.head_hash must be lowercase SHA-256 hex');
  else if (previousHash !== ledger.head_hash) add(errors, 'ledger.head_hash does not match final entry hash');
  let externalAnchorMatched = false;
  if (expectedHeadHash !== undefined) {
    if (!DIGEST.test(expectedHeadHash)) add(errors, 'expectedHeadHash must be lowercase SHA-256 hex');
    else if (ledger.head_hash !== expectedHeadHash) add(errors, 'ledger head does not match externally supplied anchor');
    else externalAnchorMatched = true;
  }
  const valid = errors.length === 0;
  return {
    valid,
    blocked: !valid,
    errors,
    entryCount: entries.length,
    headHash: DIGEST.test(ledger.head_hash ?? '') ? ledger.head_hash : null,
    externalAnchorMatched,
    integrityScope: 'HASH_CHAIN_ONLY_NO_SIGNATURE_NO_TRUSTED_STORAGE_NO_SOURCE_AUTHENTICATION'
  };
}
