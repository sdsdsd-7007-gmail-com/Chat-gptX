import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const root = 'docs/project-equatorial-zero/';

/** Parse CSV text while preserving quoted commas and escaped quotes. */
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"' && field.length === 0) {
      quoted = true;
    } else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n') {
      row.push(field.replace(/\r$/, ''));
      if (row.some(value => value.length > 0)) rows.push(row);
      row = [];
      field = '';
    } else {
      field += char;
    }
  }
  assert.equal(quoted, false, 'CSV contains an unterminated quoted field');
  if (field.length > 0 || row.length > 0) {
    row.push(field.replace(/\r$/, ''));
    if (row.some(value => value.length > 0)) rows.push(row);
  }
  return rows;
}

/** Read and type-convert one supported scalar from the version manifest. */
function yamlScalar(text, key, indent = 2) {
  const prefix = ' '.repeat(indent);
  const line = text.split(/\r?\n/).find(value => value.startsWith(prefix + key + ':'));
  assert.ok(line, `Manifest field missing: ${key}`);
  const raw = line.slice((prefix + key + ':').length).trim();
  const match = raw.match(/^(?:"([^"]*)"|'([^']*)'|([^\s#]+))(?:\s+#.*)?$/);
  assert.ok(match, `Manifest field is not a supported scalar: ${key}`);
  const scalar = match[1] ?? match[2] ?? match[3];
  if (scalar === 'true') return true;
  if (scalar === 'false') return false;
  return scalar;
}

/** Compare canonical UTC instants without losing fractional-second precision. */
function compareUtcInstants(left, right) {
  const pattern = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d+))?Z$/;
  const a = left.match(pattern);
  const b = right.match(pattern);
  assert.ok(a && b, 'UTC instant comparison requires canonical timestamps');
  if (a[1] !== b[1]) return a[1] < b[1] ? -1 : 1;
  const fractionA = (a[2] || '').replace(/0+$/, '');
  const fractionB = (b[2] || '').replace(/0+$/, '');
  const width = Math.max(fractionA.length, fractionB.length);
  const normalizedA = fractionA.padEnd(width, '0');
  const normalizedB = fractionB.padEnd(width, '0');
  return normalizedA === normalizedB ? 0 : normalizedA < normalizedB ? -1 : 1;
}


/** Assert that a record field is a non-empty string. */
function requireNonEmptyString(record, key, label) {
  assert.ok(typeof record[key] === 'string' && record[key].trim().length > 0,
    `${label} must be a non-empty string`);
}

/** Return whether a latitude is finite and within the inclusive WGS 84 range. */
function validLatitude(value) {
  return Number.isFinite(value) && value >= -90 && value <= 90;
}

/** Validate longitude against one of the project's explicit canonical domains. */
function validLongitude(value, domain) {
  if (!Number.isFinite(value)) return false;
  if (domain === 'LON_NEG180_POS180') return value >= -180 && value < 180;
  if (domain === 'LON_0_360') return value >= 0 && value < 360;
  return false;
}

/** Validate a calendar-correct RFC 3339 UTC instant with an explicit Z suffix. */
function hasValidUtcInstant(value) {
  if (typeof value !== 'string') return false;
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(\.\d+)?Z$/);
  if (!match || !Number.isFinite(Date.parse(value))) return false;
  const [year, month, day, hour, minute, second] = match.slice(1, 7).map(Number);
  const check = new Date(0);
  check.setUTCFullYear(year, month - 1, day);
  check.setUTCHours(hour, minute, second, 0);
  return check.getUTCFullYear() === year && check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === day && check.getUTCHours() === hour &&
    check.getUTCMinutes() === minute && check.getUTCSeconds() === second;
}

/** Identify RFC 3339 timestamps carrying an explicit UTC offset designator. */
function hasOffsetBearingTimestamp(value) {
  return typeof value === 'string' &&
    /^\\s*[0-9]{4}-[0-9]{2}-[0-9]{2}[Tt ][0-9]{2}:[0-9]{2}:[0-9]{2}(?:[.][0-9]+)?(?:[Zz]|[+-][0-9]{2}:[0-9]{2})\\s*$/.test(value);
}

/** Validate that non-UTC source readings remain distinct from UTC wire instants. */
function validateSourceScaleReading(scale, reading) {
  if (scale === 'UTC') {
    assert.ok(reading == null, 'UTC source scale must not carry a separate source-scale reading');
    return;
  }
  assert.ok(['TAI','UT1'].includes(scale), 'Source time scale must be UTC, TAI or UT1');
  assert.ok(typeof reading === 'string' && reading.trim(),
    'TAI/UT1 source reading must be retained as a non-empty string');
  assert.ok(!hasOffsetBearingTimestamp(reading),
    'TAI/UT1 source reading must not carry a UTC offset designator');
}

function validateSpatialRecord(record) {
  assert.ok(record.spatial_record_id, 'Spatial record ID is required');
  assert.ok(validLatitude(record.latitude), `Invalid latitude: ${record.spatial_record_id}`);
  assert.ok(validLongitude(record.longitude, record.longitude_domain_id),
    `Invalid longitude or missing domain: ${record.spatial_record_id}`);
  assert.equal(record.crs_id, 'EPSG:4326', 'PEZ-GEO-1 accepts geographic EPSG:4326 only');
  assert.ok(record.axis_order && record.source_id,
    `Axis order and source ID are required: ${record.spatial_record_id}`);
  if (record.horizontal_accuracy_m === null || record.horizontal_accuracy_m === undefined) {
    assert.ok(record.accuracy_note, 'Null horizontal accuracy requires an explanatory accuracy_note');
  } else {
    assert.ok(Number.isFinite(record.horizontal_accuracy_m), 'Horizontal accuracy must be a finite number');
  }
  if (record.original_longitude != null) {
    assert.ok(Number.isFinite(record.original_longitude), 'Original longitude must be numeric');
    if (record.original_longitude !== record.longitude) {
      assert.ok(record.normalization_transformation_id,
        'A differing original longitude requires named normalization transformation lineage');
    } else {
      assert.ok(record.normalization_transformation_id == null,
        'Normalization transformation must be null when original_longitude equals longitude');
    }
  } else {
    assert.ok(record.normalization_transformation_id == null,
      'Normalization transformation cannot exist without original_longitude');
  }
  assert.ok(['latitude-longitude','longitude-latitude'].includes(record.axis_order),
    `Unsupported axis order: ${record.spatial_record_id}`);

  if (record.vertical_value_m !== null && record.vertical_value_m !== undefined) {
    assert.ok(Number.isFinite(record.vertical_value_m), 'Vertical value must be numeric');
    assert.ok(record.vertical_crs_id, 'Vertical CRS is required when vertical value is present');
    assert.ok(['ELLIPSOIDAL_HEIGHT','ORTHOMETRIC_HEIGHT','DEPTH'].includes(record.vertical_type),
      'Vertical type is required and must be recognized');
    const expectedDirection = record.vertical_type === 'DEPTH' ? 'DOWN' : 'UP';
    assert.equal(record.vertical_positive_direction, expectedDirection,
      'Vertical sign direction must match vertical type');
  } else {
    assert.ok(record.vertical_type == null && record.vertical_positive_direction == null,
      'Vertical type/direction must not be populated without a vertical value');
  }

  assert.equal(typeof record.is_transformed, 'boolean',
    'is_transformed must be an explicit boolean');

  for (const key of ['observed_at_utc','observed_at_source_scale','observed_at_source_reading',
    'valid_from_utc','valid_to_utc','validity_model']) {
    assert.ok(Object.hasOwn(record, key), `Contracted spatial field is missing: ${key}`);
  }

  if (record.observed_at_utc != null) {
    assert.ok(hasValidUtcInstant(record.observed_at_utc), 'observed_at_utc must be a calendar-valid UTC instant ending Z');
    assert.ok(['UTC','TAI','UT1'].includes(record.observed_at_source_scale),
      'Observed source time scale is required');
    validateSourceScaleReading(record.observed_at_source_scale, record.observed_at_source_reading);
  } else {
    assert.ok(record.observed_at_source_scale == null && record.observed_at_source_reading == null,
      'Source scale/reading cannot exist without observed_at_utc');
  }

  const hasFrom = record.valid_from_utc != null;
  const hasTo = record.valid_to_utc != null;
  assert.ok(['BOUNDED','OPEN_START','OPEN_END','UNBOUNDED'].includes(record.validity_model),
    'A recognized validity_model is required');
  if (record.validity_model === 'BOUNDED') assert.ok(hasFrom && hasTo, 'BOUNDED requires both endpoints');
  if (record.validity_model === 'OPEN_START') assert.ok(!hasFrom && hasTo, 'OPEN_START requires only valid_to_utc');
  if (record.validity_model === 'OPEN_END') assert.ok(hasFrom && !hasTo, 'OPEN_END requires only valid_from_utc');
  if (record.validity_model === 'UNBOUNDED') assert.ok(!hasFrom && !hasTo, 'UNBOUNDED requires both endpoints null');
  if (hasFrom) assert.ok(hasValidUtcInstant(record.valid_from_utc), 'valid_from_utc must be valid UTC');
  if (hasTo) assert.ok(hasValidUtcInstant(record.valid_to_utc), 'valid_to_utc must be valid UTC');
  if (hasFrom && hasTo) {
    assert.ok(compareUtcInstants(record.valid_from_utc, record.valid_to_utc) < 0,
      'Validity interval must be non-empty and ordered [from, to) at full fractional precision');
  }
  if (record.is_transformed) {
    assert.ok(record.transformation_id, 'Transformed coordinates require transformation_id');
  }
}

const units = parseCsv(readFileSync(root + 'UNIT-REGISTRY.csv', 'utf8'));
const unitHeader = units.shift();
const expectedHeader = ['unit_id','unit_name','primary_responsibility','inputs','outputs','accountable_system','scope_status'];
assert.deepEqual(unitHeader, expectedHeader, 'Unit registry header must match the contract');
assert.ok(units.every(row => row.length === unitHeader.length),
  'Every unit registry CSV record must have exactly the header field count');
const unitIndex = Object.fromEntries(unitHeader.map((key, index) => [key, index]));
const expectedUnits = [
  ['Q-TRUTH','Q-Truth'],['Q-ACTORS','Q-Actors'],['Q-RELATIONS','Q-Relations'],
  ['Q-EVENTS','Q-Events'],['Q-DIPLOMACY','Q-Diplomacy'],['Q-HUMANITY','Q-Humanity'],
  ['Q-ECONOMY','Q-Economy'],['Q-LAW','Q-Law'],['Q-ENVIRONMENT','Q-Environment'],
  ['Q-MEDIA','Q-Media'],['Q-RESEARCH','Q-Research'],['Q-RISK','Q-Risk'],
  ['Q-SCENARIOS','Q-Scenarios'],['Q-RECOVERY','Q-Recovery'],['Q-WISDOM','Q-Wisdom']
];
assert.equal(units.length, 15, 'Exactly 15 baseline strategic units must be preserved');
const actualUnits = units.map(row => [row[unitIndex.unit_id], row[unitIndex.unit_name]]);
assert.deepEqual(actualUnits, expectedUnits, 'Baseline unit IDs and names must be preserved in order');
assert.ok(units.every(row => row[unitIndex.scope_status] === 'BASELINE'),
  'Every original unit must retain BASELINE scope status');

const ledger = parseCsv(readFileSync(root + 'EVIDENCE-LEDGER.csv', 'utf8'));
assert.ok(ledger.length > 0, 'Evidence ledger must contain a header row');
const ledgerHeader = ledger[0];
for (const required of ['evidence_id','project_id','version','claim_or_change','source_id','verification_status','confidence','approval_status','integrity_hash']) {
  assert.ok(ledgerHeader.includes(required), `Evidence ledger missing column: ${required}`);
}
assert.ok(ledger.every(row => row.length === ledgerHeader.length),
  'Every evidence ledger CSV record must have exactly the header field count');
const ledgerIndex = Object.fromEntries(ledgerHeader.map((key, index) => [key, index]));
const evidenceIds = new Set();
for (const row of ledger.slice(1)) {
  const id = row[ledgerIndex.evidence_id];
  assert.ok(id && !evidenceIds.has(id), 'Evidence IDs must be non-empty and unique');
  evidenceIds.add(id);
  assert.ok(row[ledgerIndex.project_id] === 'PEZ-001', 'Evidence project_id must be PEZ-001');
  assert.ok(row[ledgerIndex.version], 'Evidence version is required');
  assert.ok(row[ledgerIndex.claim_or_change], 'Evidence claim_or_change is required');
  assert.ok(row[ledgerIndex.source_id], 'Evidence source_id is required');
  assert.ok(['UNVERIFIED','IN_REVIEW','VERIFIED','REJECTED'].includes(row[ledgerIndex.verification_status]),
    'Evidence verification_status must use a controlled value');
  assert.ok(['LOW','MEDIUM','HIGH','UNASSESSED'].includes(row[ledgerIndex.confidence]),
    'Evidence confidence must use a controlled value');
  assert.ok(['NOT_REQUESTED','PENDING','APPROVED','REJECTED'].includes(row[ledgerIndex.approval_status]),
    'Evidence approval_status must use a controlled value');
  if (row[ledgerIndex.verification_status] !== 'VERIFIED') {
    assert.notEqual(row[ledgerIndex.approval_status], 'APPROVED',
      'Unverified evidence cannot be approved');
  }
  if (row[ledgerIndex.integrity_hash]) {
    assert.match(row[ledgerIndex.integrity_hash], /^sha256:[a-f0-9]{64}$/,
      'Integrity hash must be a lowercase SHA-256 digest');
  }
}

const manifest = readFileSync(root + 'VERSION-MANIFEST.yaml', 'utf8');
assert.equal(yamlScalar(manifest, 'id'), 'PEZ-001');
assert.equal(yamlScalar(manifest, 'parent'), 'QQQ');
const version = yamlScalar(manifest, 'version');
assert.equal(version, '1.0.0-draft');
assert.equal(yamlScalar(manifest, 'release_status'), 'HOLD');
assert.equal(yamlScalar(manifest, 'production_authorized', 4), false);
assert.equal(yamlScalar(manifest, 'independent_review_complete', 4), false);

const changelog = readFileSync('CHANGELOG-PROJECT-EQUATORIAL-ZERO.md', 'utf8');
assert.ok(changelog.split(/\r?\n/).some(line => line.startsWith(`## ${version} —`)),
  'Manifest version must have a matching changelog entry');

const coordinateContract = readFileSync(root + 'COORDINATE-TIME-DATA-CONTRACT.md', 'utf8');
for (const required of ['longitude_domain_id','LON_NEG180_POS180','LON_0_360','vertical_type',
  'vertical_positive_direction','observed_at_source_scale','validity_model','instant_utc','source_time_scale','half-open','transformation_id','EPSG:4326']) {
  assert.ok(coordinateContract.includes(required), `Coordinate/time contract missing semantic rule: ${required}`);
}

const fixture = JSON.parse(readFileSync(root + 'fixtures/geo-time-fixtures.json', 'utf8'));
assert.equal(fixture.fixture_status, 'SYNTHETIC_TEST_DATA_NOT_AUTHORITATIVE');
assert.ok(fixture.spatial_records.length >= 3, 'At least three spatial fixtures are required');
assert.ok(fixture.temporal_records.length >= 3, 'At least three temporal fixtures are required');

const spatialIds = new Set();
for (const record of fixture.spatial_records) {
  assert.ok(!spatialIds.has(record.spatial_record_id), 'Spatial IDs must be unique');
  spatialIds.add(record.spatial_record_id);
  validateSpatialRecord(record);
}

const temporalIds = new Set();
for (const record of fixture.temporal_records) {
  assert.ok(record.temporal_record_id && !temporalIds.has(record.temporal_record_id),
    'Temporal IDs must exist and be unique');
  temporalIds.add(record.temporal_record_id);
  requireNonEmptyString(record, 'calendar', 'Temporal calendar');
  requireNonEmptyString(record, 'precision', 'Temporal precision');
  assert.ok(hasValidUtcInstant(record.instant_utc), 'instant_utc must be a calendar-valid UTC instant ending Z');
  assert.ok(['UTC','TAI','UT1'].includes(record.source_time_scale), 'Source time scale must be declared');
  validateSourceScaleReading(record.source_time_scale, record.source_scale_reading);
  assert.ok(typeof record.leap_second_policy === 'string' && record.leap_second_policy.length > 0,
    'Leap-second policy is required');
  assert.ok(record.local_time === null || typeof record.local_time === 'string',
    'local_time must be a string or explicit null');
  assert.ok(record.uncertainty === null || typeof record.uncertainty === 'string',
    'uncertainty must be a string or explicit null');
  assert.ok(record.zone_id, 'A zone ID must be declared for fixture rendering');
  assert.match(record.zone_id, /^[A-Za-z_]+(?:\/[A-Za-z0-9_+-]+)*$/,
    'Zone ID must be a region-style IANA identifier, not an offset');
  let resolvedZone;
  assert.doesNotThrow(() => {
    resolvedZone = new Intl.DateTimeFormat('en', { timeZone: record.zone_id }).resolvedOptions().timeZone;
  }, `Unknown or unsupported IANA time zone: ${record.zone_id}`);
  assert.equal(resolvedZone, record.zone_id,
    `Zone ID must use canonical IANA spelling: ${record.zone_id}`);
  assert.ok(record.source_id, 'Temporal fixture must have provenance');
}

assert.equal(validLatitude(91), false, 'Out-of-range latitude must be rejected');
assert.equal(validLongitude(180, 'LON_NEG180_POS180'), false, '+180 must be excluded from the negative/positive 180 domain');
assert.equal(validLongitude(-180, 'LON_NEG180_POS180'), true, '-180 must be included');
assert.equal(validLongitude(360, 'LON_0_360'), false, '360 must be excluded from the 0-360 domain');
assert.equal(validLongitude(0, 'LON_0_360'), true, '0 must be included');
assert.equal(validLongitude(180, 'UNKNOWN_DOMAIN'), false, 'Unknown longitude domain must be rejected');
assert.equal(hasValidUtcInstant('2026-02-30T00:00:00Z'), false, 'Calendar-invalid date must be rejected');
assert.equal(hasValidUtcInstant('2026-11-05T06:42:00+00:00'), false, 'Canonical wire instant requires Z');
assert.equal(hasValidUtcInstant('2026-11-05T06:42:00Z'), true, 'Valid UTC instant must be accepted');
for (const scale of ['TAI','UT1']) {
  for (const offsetReading of [
    '2026-11-05T06:42:00Z',
    '2026-11-05t06:42:00z',
    '2026-11-05 06:42:00Z',
    ' 2026-11-05T06:42:00Z',
    '2026-11-05T06:42:00Z ',
    ' 2026-11-05 06:42:00z ',
    '2026-11-05T06:42:00+00:00',
    '2026-11-05T06:42:00+03:00',
    '2026-11-05 06:42:00+00:00'
  ]) {
    assert.throws(() => validateSourceScaleReading(scale, offsetReading),
      /must not carry a UTC offset designator/,
      `${scale} source readings must reject offset-bearing timestamps: ${offsetReading}`);
  }
  for (const localReading of ['2026-11-05T06:42:00','2026-11-05 06:42:00']) {
    assert.doesNotThrow(() => validateSourceScaleReading(scale, localReading),
      `${scale} source readings may use an explicitly labelled scale without UTC offset`);
  }
}
assert.throws(() => validateSourceScaleReading('UT1', ''),
  /must be retained as a non-empty string/);
assert.doesNotThrow(() => validateSourceScaleReading('UTC', null));
assert.equal(compareUtcInstants('2026-11-05T06:42:00.0001Z','2026-11-05T06:42:00.0002Z'), -1,
  'Sub-millisecond increasing instants must remain ordered');
assert.equal(compareUtcInstants('2026-11-05T06:42:00.1Z','2026-11-05T06:42:00.1000Z'), 0,
  'Equivalent fractional representations must compare equal');
assert.throws(() => requireNonEmptyString({ calendar: null }, 'calendar', 'Temporal calendar'),
  /Temporal calendar/);
assert.throws(() => requireNonEmptyString({ precision: '' }, 'precision', 'Temporal precision'),
  /Temporal precision/);

assert.throws(() => validateSpatialRecord({
  spatial_record_id:'MISSING-TIME-KEY-TEST', latitude:0, longitude:0, longitude_domain_id:'LON_NEG180_POS180',
  crs_id:'EPSG:4326', axis_order:'latitude-longitude', source_id:'TEST', accuracy_note:'Synthetic negative test',
  validity_model:'UNBOUNDED', is_transformed:false
}), /Contracted spatial field is missing/);
assert.throws(() => validateSpatialRecord({
  spatial_record_id:'STRING-ACCURACY-TEST', latitude:0, longitude:0, longitude_domain_id:'LON_NEG180_POS180',
  crs_id:'EPSG:4326', axis_order:'latitude-longitude', source_id:'TEST', horizontal_accuracy_m:'5',
  accuracy_note:'Must not override invalid numeric type', validity_model:'UNBOUNDED', is_transformed:false,
  observed_at_utc:null, observed_at_source_scale:null, observed_at_source_reading:null,
  valid_from_utc:null, valid_to_utc:null
}), /Horizontal accuracy must be a finite number/);
assert.throws(() => validateSpatialRecord({
  spatial_record_id:'NEGATIVE-TEST', latitude:0, longitude:0, longitude_domain_id:'LON_NEG180_POS180',
  crs_id:'EPSG:4326', axis_order:'latitude-longitude', source_id:'TEST', accuracy_note:'Synthetic negative test',
  vertical_value_m:12, vertical_type:'DEPTH', vertical_positive_direction:'UP', vertical_crs_id:'TEST',
  validity_model:'UNBOUNDED', observed_at_utc:null, observed_at_source_scale:null, is_transformed:false,
  observed_at_source_reading:null, valid_from_utc:null, valid_to_utc:null
}), /Vertical sign direction/);
assert.throws(() => validateSpatialRecord({
  spatial_record_id:'FRACTION-INTERVAL-TEST', latitude:0, longitude:0, longitude_domain_id:'LON_NEG180_POS180',
  crs_id:'EPSG:4326', axis_order:'latitude-longitude', source_id:'TEST', accuracy_note:'Synthetic negative test',
  valid_from_utc:'2026-11-05T06:42:00.0002Z', valid_to_utc:'2026-11-05T06:42:00.0001Z', validity_model:'BOUNDED', is_transformed:false,
  observed_at_utc:null, observed_at_source_scale:null, observed_at_source_reading:null
}), /Validity interval/);
assert.throws(() => validateSpatialRecord({
  spatial_record_id:'INTERVAL-TEST', latitude:0, longitude:0, longitude_domain_id:'LON_NEG180_POS180',
  crs_id:'EPSG:4326', axis_order:'latitude-longitude', source_id:'TEST', accuracy_note:'Synthetic negative test',
  valid_from_utc:'2026-11-06T00:00:00Z', valid_to_utc:'2026-11-05T00:00:00Z', validity_model:'BOUNDED', is_transformed:false,
  observed_at_utc:null, observed_at_source_scale:null, observed_at_source_reading:null
}), /Validity interval/);
assert.throws(() => validateSpatialRecord({
  spatial_record_id:'MISSING-TRANSFORM-STATUS-TEST', latitude:0, longitude:0,
  longitude_domain_id:'LON_NEG180_POS180', crs_id:'EPSG:4326',
  axis_order:'latitude-longitude', source_id:'TEST', accuracy_note:'Synthetic negative test',
  validity_model:'UNBOUNDED', observed_at_utc:null, observed_at_source_scale:null,
  observed_at_source_reading:null, valid_from_utc:null, valid_to_utc:null
}), /is_transformed must be an explicit boolean/);
assert.equal(hasValidUtcInstant('2026-11-05T06:42:00Z'), true,
  'UTC-shaped source reading must be distinguishable from non-UTC source scales');

assert.throws(() => validateSpatialRecord({
  spatial_record_id:'TRANSFORM-TEST', latitude:0, longitude:0, longitude_domain_id:'LON_NEG180_POS180',
  crs_id:'EPSG:4326', axis_order:'latitude-longitude', source_id:'TEST', accuracy_note:'Synthetic negative test',
  validity_model:'UNBOUNDED', is_transformed:true, observed_at_utc:null,
  observed_at_source_scale:null, observed_at_source_reading:null,
  valid_from_utc:null, valid_to_utc:null
}), /transformation_id/);


assert.throws(() => validateSpatialRecord({
  spatial_record_id:'EQUAL-LONGITUDE-WITH-TRANSFORM-TEST', latitude:0, longitude:0,
  original_longitude:0, normalization_transformation_id:'UNNEEDED-TRANSFORM',
  longitude_domain_id:'LON_NEG180_POS180', crs_id:'EPSG:4326',
  axis_order:'latitude-longitude', source_id:'TEST', accuracy_note:'Synthetic negative test',
  validity_model:'UNBOUNDED', is_transformed:false, observed_at_utc:null,
  observed_at_source_scale:null, observed_at_source_reading:null,
  valid_from_utc:null, valid_to_utc:null
}), /must be null when original_longitude equals longitude/);
assert.doesNotThrow(() => validateSpatialRecord({
  spatial_record_id:'EQUAL-LONGITUDE-WITHOUT-TRANSFORM-TEST', latitude:0, longitude:0,
  original_longitude:0, normalization_transformation_id:null,
  longitude_domain_id:'LON_NEG180_POS180', crs_id:'EPSG:4326',
  axis_order:'latitude-longitude', source_id:'TEST', accuracy_note:'Synthetic positive test',
  validity_model:'UNBOUNDED', is_transformed:false, observed_at_utc:null,
  observed_at_source_scale:null, observed_at_source_reading:null,
  valid_from_utc:null, valid_to_utc:null
}), 'Equal source and canonical longitude should not require a transformation');

console.log('PROJECT EQUATORIAL ZERO foundation validation: PASS');
console.log('CSV structure and all 15 baseline identities: PASS');
console.log('Evidence ledger header, row shape, IDs and controlled states: PASS');
console.log('Typed manifest, HOLD controls and changelog version: PASS');
console.log(`Synthetic spatial records and semantics: ${fixture.spatial_records.length} PASS`);
console.log(`Synthetic temporal records and IANA zones: ${fixture.temporal_records.length} PASS`);
console.log('Negative tests: longitude endpoints, vertical sign, reversed interval, transformation lineage: PASS');
