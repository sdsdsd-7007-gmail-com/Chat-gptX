import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const root = 'docs/project-equatorial-zero/';
const unitsText = readFileSync(root + 'UNIT-REGISTRY.csv', 'utf8').trim();
const unitRows = unitsText.split(/\r?\n/);
const unitHeader = unitRows.shift().split(',');
const idIndex = unitHeader.indexOf('unit_id');
const nameIndex = unitHeader.indexOf('unit_name');
assert.ok(idIndex >= 0 && nameIndex >= 0, 'Unit registry required columns are missing');
const unitIds = unitRows.map(row => row.split(',')[idIndex]);
assert.equal(unitRows.length, 15, 'Exactly 15 baseline strategic units must be preserved');
assert.equal(new Set(unitIds).size, 15, 'Unit IDs must be unique');
assert.ok(unitRows.every(row => row.split(',')[nameIndex]), 'Every unit must have a name');

const ledgerText = readFileSync(root + 'EVIDENCE-LEDGER.csv', 'utf8').trim();
const ledgerHeader = ledgerText.split(/\r?\n/)[0].split(',');
for (const required of ['evidence_id','project_id','version','claim_or_change','source_id','verification_status','confidence','approval_status','integrity_hash']) {
  assert.ok(ledgerHeader.includes(required), `Evidence ledger missing column: ${required}`);
}

const manifest = readFileSync(root + 'VERSION-MANIFEST.yaml', 'utf8');
for (const required of ['id: PEZ-001','parent: QQQ','version: 1.0.0','release_status: HOLD','production_authorized: false']) {
  assert.ok(manifest.includes(required), `Version manifest missing required control: ${required}`);
}

const coordinateContract = readFileSync(root + 'COORDINATE-TIME-DATA-CONTRACT.md', 'utf8');
for (const required of ['latitude','longitude','crs_id','time_scale','zone_id','IANA Time Zone Database','International Date Line']) {
  assert.ok(coordinateContract.includes(required), `Coordinate/time contract missing: ${required}`);
}

const fixture = JSON.parse(readFileSync(root + 'fixtures/geo-time-fixtures.json', 'utf8'));
assert.equal(fixture.fixture_status, 'SYNTHETIC_TEST_DATA_NOT_AUTHORITATIVE');
assert.ok(fixture.spatial_records.length >= 3, 'At least three spatial fixtures are required');
assert.ok(fixture.temporal_records.length >= 3, 'At least three temporal fixtures are required');

const spatialIds = new Set();
for (const record of fixture.spatial_records) {
  assert.ok(record.spatial_record_id && !spatialIds.has(record.spatial_record_id), 'Spatial IDs must exist and be unique');
  spatialIds.add(record.spatial_record_id);
  assert.ok(Number.isFinite(record.latitude) && record.latitude >= -90 && record.latitude <= 90,
    `Invalid latitude: ${record.spatial_record_id}`);
  assert.ok(Number.isFinite(record.longitude) && record.longitude >= -180 && record.longitude <= 180,
    `Invalid longitude: ${record.spatial_record_id}`);
  assert.equal(record.crs_id, 'EPSG:4326', 'Fixture CRS must be explicitly declared as EPSG:4326');
  assert.ok(['latitude-longitude','longitude-latitude'].includes(record.axis_order), 'Axis order must be explicit');
  assert.ok(record.source_id, 'Spatial fixture must have provenance');
}

const temporalIds = new Set();
for (const record of fixture.temporal_records) {
  assert.ok(record.temporal_record_id && !temporalIds.has(record.temporal_record_id), 'Temporal IDs must exist and be unique');
  temporalIds.add(record.temporal_record_id);
  assert.ok(['UTC','TAI','UT1'].includes(record.time_scale), `Unsupported declared time scale: ${record.time_scale}`);
  assert.ok(typeof record.instant === 'string' &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/.test(record.instant),
    `Instant must be ISO-8601 with an explicit UTC offset: ${record.temporal_record_id}`);
  assert.ok(Number.isFinite(Date.parse(record.instant)), `Instant is not parseable: ${record.temporal_record_id}`);
  assert.ok(record.zone_id, 'A zone ID must be declared for fixture rendering');
  assert.doesNotThrow(() => new Intl.DateTimeFormat('en', { timeZone: record.zone_id }).format(new Date(record.instant)),
    `Unknown or unsupported IANA time zone: ${record.zone_id}`);
  assert.ok(record.source_id, 'Temporal fixture must have provenance');
}

const isValidLatitude = value => Number.isFinite(value) && value >= -90 && value <= 90;
const isValidLongitude = value => Number.isFinite(value) && value >= -180 && value <= 180;
assert.equal(isValidLatitude(91), false, 'Out-of-range latitude must be rejected');
assert.equal(isValidLongitude(-181), false, 'Out-of-range longitude must be rejected');
assert.equal(isValidLatitude(0), true, 'Equator latitude must be accepted');
assert.equal(isValidLongitude(0), true, 'Prime-meridian longitude must be accepted');

console.log('PROJECT EQUATORIAL ZERO foundation validation: PASS');
console.log('15 baseline units: PASS');
console.log('Evidence ledger contract: PASS');
console.log('Version and release HOLD controls: PASS');
console.log('Coordinate/time contract: PASS');
console.log(`Synthetic spatial fixtures: ${fixture.spatial_records.length} PASS`);
console.log(`Synthetic temporal fixtures and IANA zones: ${fixture.temporal_records.length} PASS`);
console.log('Invalid coordinate rejection tests: PASS');
