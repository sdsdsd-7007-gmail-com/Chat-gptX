import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const root = 'docs/project-equatorial-zero/';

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

function validLatitude(value) {
  return Number.isFinite(value) && value >= -90 && value <= 90;
}

function validLongitude(value, domain) {
  if (!Number.isFinite(value)) return false;
  if (domain === 'LON_NEG180_POS180') return value >= -180 && value < 180;
  if (domain === 'LON_0_360') return value >= 0 && value < 360;
  return false;
}

function hasExplicitOffset(value) {
  return typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/.test(value) &&
    Number.isFinite(Date.parse(value));
}

function validateSpatialRecord(record) {
  assert.ok(record.spatial_record_id, 'Spatial record ID is required');
  assert.ok(validLatitude(record.latitude), `Invalid latitude: ${record.spatial_record_id}`);
  assert.ok(validLongitude(record.longitude, record.longitude_domain_id),
    `Invalid longitude or missing domain: ${record.spatial_record_id}`);
  assert.ok(record.crs_id && record.axis_order && record.source_id,
    `CRS, axis order and source ID are required: ${record.spatial_record_id}`);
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

  if (record.observed_at != null) {
    assert.ok(hasExplicitOffset(record.observed_at), 'observed_at must have an explicit offset');
    assert.ok(['UTC','TAI','UT1'].includes(record.observed_at_time_scale),
      'observed_at time scale is required');
  } else {
    assert.ok(record.observed_at_time_scale == null,
      'observed_at time scale cannot exist without observed_at');
  }

  const hasFrom = record.valid_from != null;
  const hasTo = record.valid_to != null;
  if (hasFrom || hasTo) {
    assert.ok(['UTC','TAI','UT1'].includes(record.valid_time_scale),
      'Validity time scale is required when an endpoint exists');
  }
  if (hasFrom) assert.ok(hasExplicitOffset(record.valid_from), 'valid_from must have explicit offset');
  if (hasTo) assert.ok(hasExplicitOffset(record.valid_to), 'valid_to must have explicit offset');
  if (hasFrom && hasTo) {
    assert.ok(Date.parse(record.valid_from) < Date.parse(record.valid_to),
      'Validity interval must be non-empty and ordered [from, to)');
  }
  if (record.is_transformed === true) {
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
const ledgerHeader = ledger[0];
for (const required of ['evidence_id','project_id','version','claim_or_change','source_id','verification_status','confidence','approval_status','integrity_hash']) {
  assert.ok(ledgerHeader.includes(required), `Evidence ledger missing column: ${required}`);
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
  'vertical_positive_direction','observed_at_time_scale','valid_time_scale','half-open','transformation_id']) {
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
  assert.ok(['UTC','TAI','UT1'].includes(record.time_scale), 'Time scale must be declared');
  assert.ok(hasExplicitOffset(record.instant), 'Instant must be ISO-8601 with an explicit offset');
  assert.ok(record.zone_id, 'A zone ID must be declared for fixture rendering');
  assert.doesNotThrow(() => new Intl.DateTimeFormat('en', { timeZone: record.zone_id })
    .format(new Date(record.instant)), `Unknown or unsupported IANA time zone: ${record.zone_id}`);
  assert.ok(record.source_id, 'Temporal fixture must have provenance');
}

assert.equal(validLatitude(91), false, 'Out-of-range latitude must be rejected');
assert.equal(validLongitude(180, 'LON_NEG180_POS180'), false, '+180 must be excluded from the negative/positive 180 domain');
assert.equal(validLongitude(-180, 'LON_NEG180_POS180'), true, '-180 must be included');
assert.equal(validLongitude(360, 'LON_0_360'), false, '360 must be excluded from the 0-360 domain');
assert.equal(validLongitude(0, 'LON_0_360'), true, '0 must be included');
assert.equal(validLongitude(180, 'UNKNOWN_DOMAIN'), false, 'Unknown longitude domain must be rejected');

assert.throws(() => validateSpatialRecord({
  spatial_record_id:'NEGATIVE-TEST', latitude:0, longitude:0, longitude_domain_id:'LON_NEG180_POS180',
  crs_id:'EPSG:4326', axis_order:'latitude-longitude', source_id:'TEST',
  vertical_value_m:12, vertical_type:'DEPTH', vertical_positive_direction:'UP', vertical_crs_id:'TEST'
}), /Vertical sign direction/);
assert.throws(() => validateSpatialRecord({
  spatial_record_id:'INTERVAL-TEST', latitude:0, longitude:0, longitude_domain_id:'LON_NEG180_POS180',
  crs_id:'EPSG:4326', axis_order:'latitude-longitude', source_id:'TEST',
  valid_from:'2026-11-06T00:00:00Z', valid_to:'2026-11-05T00:00:00Z', valid_time_scale:'UTC'
}), /Validity interval/);
assert.throws(() => validateSpatialRecord({
  spatial_record_id:'TRANSFORM-TEST', latitude:0, longitude:0, longitude_domain_id:'LON_NEG180_POS180',
  crs_id:'EPSG:4326', axis_order:'latitude-longitude', source_id:'TEST', is_transformed:true
}), /transformation_id/);

console.log('PROJECT EQUATORIAL ZERO foundation validation: PASS');
console.log('CSV structure and all 15 baseline identities: PASS');
console.log('Evidence ledger schema: PASS');
console.log('Typed manifest, HOLD controls and changelog version: PASS');
console.log(`Synthetic spatial records and semantics: ${fixture.spatial_records.length} PASS`);
console.log(`Synthetic temporal records and IANA zones: ${fixture.temporal_records.length} PASS`);
console.log('Negative tests: longitude endpoints, vertical sign, reversed interval, transformation lineage: PASS');
