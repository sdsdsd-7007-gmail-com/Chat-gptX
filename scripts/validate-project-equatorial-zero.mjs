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
    /^\s*[0-9]{4}-[0-9]{2}-[0-9]{2}[Tt ][0-9]{2}:[0-9]{2}:[0-9]{2}(?:[.][0-9]+)?(?:[Zz]|[+-][0-9]{2}:[0-9]{2})\s*$/.test(value);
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

/** Validate complete Semantic Versioning 2.0.0 syntax. */
function isValidSemVer(value) {
  if (typeof value !== 'string') return false;
  const prereleaseId = '(?:0|[1-9][0-9]*|[0-9]*[A-Za-z-][0-9A-Za-z-]*)';
  const pattern = new RegExp(
    '^(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)(?:-(' +
    prereleaseId + '(?:\\.' + prereleaseId + ')*))?(?:\\+([0-9A-Za-z-]+(?:\\.[0-9A-Za-z-]+)*))?
 * Only APPROVED definitions are permitted; an empty registry authorizes none.
 */
function validateTransformationRegistry(registry) {
  assert.equal(registry.registry_id, 'PEZ-TRANSFORMATION-REGISTRY-001',
    'Unexpected transformation registry ID');
  assert.ok(isValidSemVer(registry.schema_version),
    'Transformation registry schema_version must be valid SemVer 2.0.0');
  assert.ok(isValidSemVer(registry.registry_version),
    'Transformation registry registry_version must be valid SemVer 2.0.0');
  assert.ok(Array.isArray(registry.definitions), 'Transformation definitions must be an array');
  const expectedStatus = registry.definitions.length === 0
    ? 'EMPTY_NO_APPROVED_TRANSFORMATIONS'
    : 'ACTIVE_WITH_APPROVED_TRANSFORMATIONS';
  assert.equal(registry.status, expectedStatus,
    'Transformation registry status must agree with its definition count');

  const definitions = new Map();
  for (const definition of registry.definitions) {
    requireNonEmptyString(definition, 'transformation_id', 'Transformation ID');
    assert.ok(!definitions.has(definition.transformation_id),
      `Duplicate transformation_id: ${definition.transformation_id}`);
    assert.ok(isValidSemVer(definition.version),
      `Transformation ${definition.transformation_id} must have a valid SemVer 2.0.0 version`);
    assert.equal(definition.status, 'APPROVED',
      `Transformation ${definition.transformation_id} is not approved`);
    assert.ok(['COORDINATE_TRANSFORMATION','LONGITUDE_NORMALIZATION'].includes(definition.operation_type),
      `Transformation ${definition.transformation_id} has an unsupported operation_type`);
    requireNonEmptyString(definition, 'source_crs_id', 'Transformation source CRS');
    requireNonEmptyString(definition, 'target_crs_id', 'Transformation target CRS');
    assert.ok(definition.method && typeof definition.method === 'object' &&
      !Array.isArray(definition.method), 'Transformation method must be an object');
    requireNonEmptyString(definition.method, 'name', 'Transformation method name');
    requireNonEmptyString(definition.method, 'version', 'Transformation method version');
    assert.ok(isValidSemVer(definition.method.version),
      'Transformation method version must be valid SemVer 2.0.0');
    assert.ok(definition.parameters && typeof definition.parameters === 'object' &&
      !Array.isArray(definition.parameters), 'Transformation parameters must be an object');
    assert.ok(Array.isArray(definition.dependencies), 'Transformation dependencies must be an array');
    for (const dependency of definition.dependencies) {
      requireNonEmptyString(dependency, 'name', 'Transformation dependency name');
      requireNonEmptyString(dependency, 'version', 'Transformation dependency version');
      assert.match(dependency.integrity_hash || '', /^sha256:[a-f0-9]{64}$/,
        'Transformation dependency requires a SHA-256 integrity hash');
    }
    assert.ok(definition.accuracy && typeof definition.accuracy === 'object' &&
      !Array.isArray(definition.accuracy), 'Transformation accuracy must be an object');
    assert.ok(Number.isFinite(definition.accuracy.value) && definition.accuracy.value >= 0,
      'Transformation accuracy value must be a non-negative finite number');
    requireNonEmptyString(definition.accuracy, 'unit', 'Transformation accuracy unit');
    requireNonEmptyString(definition.accuracy, 'limitations', 'Transformation accuracy limitations');
    requireNonEmptyString(definition, 'source_reference', 'Transformation source reference');
    requireNonEmptyString(definition, 'owner', 'Transformation owner');
    requireNonEmptyString(definition, 'reviewer', 'Transformation reviewer');
    assert.notEqual(definition.owner, definition.reviewer,
      'Transformation owner and reviewer must be different accountable people');
    assert.ok(hasValidUtcInstant(definition.approved_at),
      'Transformation approved_at must be a canonical UTC instant');
    requireNonEmptyString(definition, 'approval_evidence_id', 'Transformation approval evidence ID');
    definitions.set(definition.transformation_id, definition);
  }
  return definitions;
}

/** Resolve an immutable, versioned ID and enforce its expected operation type. */
function resolveTransformation(definitions, transformationId, expectedOperationType) {
  requireNonEmptyString({ transformation_id: transformationId }, 'transformation_id',
    'Transformation reference');
  const definition = definitions.get(transformationId);
  assert.ok(definition, `Unresolved transformation reference: ${transformationId}`);
  assert.equal(definition.status, 'APPROVED',
    `Transformation reference is not approved: ${transformationId}`);
  assert.equal(definition.operation_type, expectedOperationType,
    `Transformation ${transformationId} must be ${expectedOperationType}`);
  return definition;
}

/** Validate the pinned IANA backward-link registry and reject alias cycles. */
function validateIanaLinkRegistry(registry) {
  assert.equal(registry.schema_version, '1.0.0', 'Unsupported IANA link registry schema');
  assert.equal(registry.tzdb_version, '2026f', 'IANA link registry must pin tzdb 2026f');
  assert.equal(registry.source_file, 'backward', 'IANA link registry must identify the backward source file');
  assert.ok(registry.links && typeof registry.links === 'object' &&
    !Array.isArray(registry.links), 'IANA links must be an object');
  for (const [alias, target] of Object.entries(registry.links)) {
    assert.ok(isRegionStyleZoneId(alias), `Invalid IANA link alias: ${alias}`);
    assert.ok(isRegionStyleZoneId(target), `Invalid IANA link target: ${target}`);
    assert.notEqual(alias, target, `IANA alias cannot target itself: ${alias}`);
  }
  for (const alias of Object.keys(registry.links)) {
    canonicalizeIanaZoneId(alias, registry.links);
  }
  return registry.links;
}

/** Accept exact-case slash-separated IANA identifiers, not numeric offsets. */
function isRegionStyleZoneId(zoneId) {
  if (typeof zoneId !== 'string' || zoneId.length === 0) return false;
  return zoneId.split('/').every(part =>
    part.length > 0 && part !== '.' && part !== '..' && /^[A-Za-z0-9_+-]+$/.test(part));
}

/** Follow exact-case backward links to a stable identity and reject cycles. */
function canonicalizeIanaZoneId(zoneId, links) {
  let current = zoneId;
  const visited = new Set();
  while (Object.hasOwn(links, current)) {
    assert.ok(!visited.has(current), `IANA time-zone alias cycle detected at ${current}`);
    visited.add(current);
    current = links[current];
  }
  return current;
}

/** Match the accepted IANA identity against ICU's possibly legacy canonical name. */
function validateIanaZoneId(zoneId, links) {
  assert.ok(isRegionStyleZoneId(zoneId),
    `Zone ID must be an exact-case IANA region-style identifier, not an offset: ${zoneId}`);
  let runtimeZone;
  assert.doesNotThrow(() => {
    runtimeZone = new Intl.DateTimeFormat('en', { timeZone: zoneId }).resolvedOptions().timeZone;
  }, `Unknown or unsupported IANA time zone: ${zoneId}`);
  assert.equal(canonicalizeIanaZoneId(zoneId, links), canonicalizeIanaZoneId(runtimeZone, links),
    `Zone ID is not canonically equivalent under pinned IANA tzdb links: ${zoneId}`);
}

function validateSpatialRecord(record, transformationDefinitions = new Map()) {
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
      requireNonEmptyString(record, 'normalization_transformation_id',
        'Differing original/canonical longitude normalization');
      resolveTransformation(transformationDefinitions, record.normalization_transformation_id,
        'LONGITUDE_NORMALIZATION');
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
    requireNonEmptyString(record, 'transformation_id', 'Transformed coordinates transformation_id');
    resolveTransformation(transformationDefinitions, record.transformation_id,
      'COORDINATE_TRANSFORMATION');
  } else {
    assert.ok(record.transformation_id == null,
      'Untransformed coordinates must not carry transformation_id');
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

const transformationRegistry = JSON.parse(readFileSync(root + 'TRANSFORMATION-REGISTRY.json', 'utf8'));
const transformationDefinitions = validateTransformationRegistry(transformationRegistry);
const ianaLinkRegistry = JSON.parse(readFileSync(root + 'IANA-TIME-ZONE-LINKS.json', 'utf8'));
const ianaZoneLinks = validateIanaLinkRegistry(ianaLinkRegistry);

const fixture = JSON.parse(readFileSync(root + 'fixtures/geo-time-fixtures.json', 'utf8'));
assert.equal(fixture.fixture_status, 'SYNTHETIC_TEST_DATA_NOT_AUTHORITATIVE');
assert.ok(fixture.spatial_records.length >= 3, 'At least three spatial fixtures are required');
assert.ok(fixture.temporal_records.length >= 3, 'At least three temporal fixtures are required');

const spatialIds = new Set();
for (const record of fixture.spatial_records) {
  assert.ok(!spatialIds.has(record.spatial_record_id), 'Spatial IDs must be unique');
  spatialIds.add(record.spatial_record_id);
  validateSpatialRecord(record, transformationDefinitions);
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
  validateIanaZoneId(record.zone_id, ianaZoneLinks);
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


assert.equal(isValidSemVer('1.0.0'), true, 'Canonical SemVer is valid');
assert.equal(isValidSemVer('1.0.0+build.1'), true, 'Build metadata is valid SemVer');
assert.equal(isValidSemVer('1.0.0-alpha.1'), true, 'Valid prerelease is accepted');
assert.equal(isValidSemVer('01.0.0'), false, 'Numeric core components cannot have leading zeroes');
assert.equal(isValidSemVer('1.0.0-01'), false, 'Numeric prerelease identifiers cannot have leading zeroes');
assert.equal(isValidSemVer('1.0.0-alpha..1'), false, 'Empty prerelease identifiers are invalid');
assert.equal(isValidSemVer('1.0.0+build..1'), false, 'Empty build identifiers are invalid');
assert.throws(() => validateTransformationRegistry({
  registry_id:'PEZ-TRANSFORMATION-REGISTRY-001',schema_version:'01.0.0',
  registry_version:'1.0.0',status:'EMPTY_NO_APPROVED_TRANSFORMATIONS',definitions:[]
}), /schema_version must be valid SemVer/);
assert.throws(() => validateTransformationRegistry({
  registry_id:'PEZ-TRANSFORMATION-REGISTRY-001',schema_version:'1.0.0',
  registry_version:'1.0.0-alpha..1',status:'EMPTY_NO_APPROVED_TRANSFORMATIONS',definitions:[]
}), /registry_version must be valid SemVer/);

assert.equal(transformationDefinitions.size, 0,
  'The checked-in transformation registry intentionally authorizes no operations');
assert.throws(() => resolveTransformation(transformationDefinitions, 'DOES-NOT-EXIST',
  'COORDINATE_TRANSFORMATION'), /Unresolved transformation reference/);
assert.throws(() => resolveTransformation(transformationDefinitions, 'DOES-NOT-EXIST',
  'LONGITUDE_NORMALIZATION'), /Unresolved transformation reference/);

const testTransformationDefinitions = validateTransformationRegistry({
  registry_id:'PEZ-TRANSFORMATION-REGISTRY-001',
  schema_version:'1.0.0',
  registry_version:'1.0.0',
  status:'ACTIVE_WITH_APPROVED_TRANSFORMATIONS',
  definitions:[
    {
      transformation_id:'TEST-COORDINATE-OP-V1', version:'1.0.0', status:'APPROVED',
      operation_type:'COORDINATE_TRANSFORMATION',
      source_crs_id:'EPSG:4326', target_crs_id:'EPSG:4326',
      method:{name:'Synthetic identity operation',version:'1.0.0'},
      parameters:{}, dependencies:[],
      accuracy:{value:0,unit:'m',limitations:'Synthetic test definition only'},
      source_reference:'https://example.invalid/synthetic-test',
      owner:'test-owner', reviewer:'test-reviewer',
      approved_at:'2026-11-19T00:00:00Z', approval_evidence_id:'TEST-EVIDENCE-001'
    },
    {
      transformation_id:'TEST-LONGITUDE-NORMALIZATION-V1', version:'1.0.0', status:'APPROVED',
      operation_type:'LONGITUDE_NORMALIZATION',
      source_crs_id:'EPSG:4326', target_crs_id:'EPSG:4326',
      method:{name:'Synthetic longitude-domain normalization',version:'1.0.0'},
      parameters:{domain:'LON_NEG180_POS180'}, dependencies:[],
      accuracy:{value:0,unit:'degree',limitations:'Synthetic test definition only'},
      source_reference:'https://example.invalid/synthetic-normalization-test',
      owner:'test-owner', reviewer:'test-reviewer',
      approved_at:'2026-11-19T00:00:00Z', approval_evidence_id:'TEST-EVIDENCE-002'
    }
  ]
});
assert.throws(() => validateTransformationRegistry({
  registry_id:'PEZ-TRANSFORMATION-REGISTRY-001',schema_version:'1.0.0',
  registry_version:'1.0.0',status:'ACTIVE_WITH_APPROVED_TRANSFORMATIONS',
  definitions:[{...testTransformationDefinitions.get('TEST-COORDINATE-OP-V1'),version:'01.0.0'}]
}), /must have a valid SemVer/);
assert.throws(() => validateTransformationRegistry({
  registry_id:'PEZ-TRANSFORMATION-REGISTRY-001',schema_version:'1.0.0',
  registry_version:'1.0.0',status:'ACTIVE_WITH_APPROVED_TRANSFORMATIONS',
  definitions:[{
    ...testTransformationDefinitions.get('TEST-COORDINATE-OP-V1'),
    method:{name:'Synthetic identity',version:'1.0.0-alpha..1'}
  }]
}), /method version must be valid SemVer/);
assert.doesNotThrow(() => resolveTransformation(testTransformationDefinitions,
  'TEST-COORDINATE-OP-V1','COORDINATE_TRANSFORMATION'));
assert.doesNotThrow(() => resolveTransformation(testTransformationDefinitions,
  'TEST-LONGITUDE-NORMALIZATION-V1','LONGITUDE_NORMALIZATION'));
assert.throws(() => resolveTransformation(testTransformationDefinitions,
  'TEST-COORDINATE-OP-V1','LONGITUDE_NORMALIZATION'), /must be LONGITUDE_NORMALIZATION/);
assert.throws(() => validateTransformationRegistry({
  registry_id:'PEZ-TRANSFORMATION-REGISTRY-001',schema_version:'1.0.0',
  registry_version:'1.0.0',status:'ACTIVE_WITH_APPROVED_TRANSFORMATIONS',
  definitions:[{...testTransformationDefinitions.get('TEST-COORDINATE-OP-V1'),status:'PENDING'}]
}), /not approved/);
assert.throws(() => validateTransformationRegistry({
  registry_id:'PEZ-TRANSFORMATION-REGISTRY-001',schema_version:'1.0.0',
  registry_version:'1.0.0',status:'ACTIVE_WITH_APPROVED_TRANSFORMATIONS',
  definitions:[
    testTransformationDefinitions.get('TEST-COORDINATE-OP-V1'),
    testTransformationDefinitions.get('TEST-COORDINATE-OP-V1')
  ]
}), /Duplicate transformation_id/);

const transformedTestRecord = {
  spatial_record_id:'APPROVED-TRANSFORMATION-TEST',latitude:0,longitude:0,
  longitude_domain_id:'LON_NEG180_POS180',crs_id:'EPSG:4326',
  axis_order:'latitude-longitude',source_id:'SYNTHETIC-FIXTURE',
  accuracy_note:'Synthetic regression fixture',validity_model:'UNBOUNDED',
  is_transformed:true,transformation_id:'TEST-COORDINATE-OP-V1',
  observed_at_utc:null,observed_at_source_scale:null,observed_at_source_reading:null,
  valid_from_utc:null,valid_to_utc:null
};
assert.doesNotThrow(() => validateSpatialRecord(transformedTestRecord,testTransformationDefinitions),
  'A transformed record resolves to an approved, versioned coordinate operation');
assert.throws(() => validateSpatialRecord({
  ...transformedTestRecord,spatial_record_id:'UNRESOLVED-TRANSFORMATION-TEST',
  transformation_id:'DOES-NOT-EXIST'
},testTransformationDefinitions), /Unresolved transformation reference/);
assert.throws(() => validateSpatialRecord({
  ...transformedTestRecord,spatial_record_id:'WRONG-TRANSFORMATION-TYPE-TEST',
  transformation_id:'TEST-LONGITUDE-NORMALIZATION-V1'
},testTransformationDefinitions), /must be COORDINATE_TRANSFORMATION/);
assert.throws(() => validateSpatialRecord({
  ...transformedTestRecord,spatial_record_id:'UNTRANSFORMED-WITH-ID-TEST',
  is_transformed:false
},testTransformationDefinitions), /must not carry transformation_id/);
assert.doesNotThrow(() => validateSpatialRecord({
  ...transformedTestRecord,spatial_record_id:'LONGITUDE-NORMALIZATION-TEST',
  longitude:-180,original_longitude:180,
  normalization_transformation_id:'TEST-LONGITUDE-NORMALIZATION-V1',
  is_transformed:false,transformation_id:null
},testTransformationDefinitions));
assert.throws(() => validateSpatialRecord({
  ...transformedTestRecord,spatial_record_id:'UNRESOLVED-NORMALIZATION-TEST',
  longitude:-180,original_longitude:180,
  normalization_transformation_id:'DOES-NOT-EXIST',
  is_transformed:false,transformation_id:null
},testTransformationDefinitions), /Unresolved transformation reference/);
assert.throws(() => validateSpatialRecord({
  ...transformedTestRecord,spatial_record_id:'WRONG-NORMALIZATION-TYPE-TEST',
  longitude:-180,original_longitude:180,
  normalization_transformation_id:'TEST-COORDINATE-OP-V1',
  is_transformed:false,transformation_id:null
},testTransformationDefinitions), /must be LONGITUDE_NORMALIZATION/);

assert.equal(canonicalizeIanaZoneId('Asia/Calcutta',ianaZoneLinks),'Asia/Kolkata');
assert.equal(canonicalizeIanaZoneId('Asia/Kolkata',ianaZoneLinks),'Asia/Kolkata');
assert.doesNotThrow(() => validateIanaZoneId('Asia/Kolkata',ianaZoneLinks),
  'A canonical IANA zone ID is accepted even when ICU returns its legacy link name');
assert.doesNotThrow(() => validateIanaZoneId('Asia/Calcutta',ianaZoneLinks),
  'A valid IANA backward-compatible zone link is accepted');
assert.throws(() => validateIanaZoneId('asia/Kolkata',ianaZoneLinks),
  'Zone identity comparison remains exact-case');
assert.throws(() => validateIanaZoneId('Not/ARealZone',ianaZoneLinks),
  /Unknown or unsupported IANA time zone/);
assert.throws(() => canonicalizeIanaZoneId('Cycle/A',{'Cycle/A':'Cycle/B','Cycle/B':'Cycle/A'}),
  /alias cycle detected/);

console.log('PROJECT EQUATORIAL ZERO foundation validation: PASS');
console.log('CSV structure and all 15 baseline identities: PASS');
console.log('Evidence ledger header, row shape, IDs and controlled states: PASS');
console.log('Typed manifest, HOLD controls and changelog version: PASS');
console.log(`Synthetic spatial records and semantics: ${fixture.spatial_records.length} PASS`);
console.log(`Synthetic temporal records and IANA zones: ${fixture.temporal_records.length} PASS`);
console.log('Negative tests: longitude endpoints, vertical sign, reversed interval, transformation lineage: PASS');

  );
  return pattern.test(value);
}

/**
 * Validate the versioned transformation registry and return an ID lookup.
 * Only APPROVED definitions are permitted; an empty registry authorizes none.
 */
function validateTransformationRegistry(registry) {
  assert.equal(registry.registry_id, 'PEZ-TRANSFORMATION-REGISTRY-001',
    'Unexpected transformation registry ID');
  assert.ok(isValidSemVer(registry.schema_version),
    'Transformation registry schema_version must be valid SemVer 2.0.0');
  assert.ok(isValidSemVer(registry.registry_version),
    'Transformation registry registry_version must be valid SemVer 2.0.0');
  assert.ok(Array.isArray(registry.definitions), 'Transformation definitions must be an array');
  const expectedStatus = registry.definitions.length === 0
    ? 'EMPTY_NO_APPROVED_TRANSFORMATIONS'
    : 'ACTIVE_WITH_APPROVED_TRANSFORMATIONS';
  assert.equal(registry.status, expectedStatus,
    'Transformation registry status must agree with its definition count');

  const definitions = new Map();
  for (const definition of registry.definitions) {
    requireNonEmptyString(definition, 'transformation_id', 'Transformation ID');
    assert.ok(!definitions.has(definition.transformation_id),
      `Duplicate transformation_id: ${definition.transformation_id}`);
    assert.ok(isValidSemVer(definition.version),
      `Transformation ${definition.transformation_id} must have a valid SemVer 2.0.0 version`);
    assert.equal(definition.status, 'APPROVED',
      `Transformation ${definition.transformation_id} is not approved`);
    assert.ok(['COORDINATE_TRANSFORMATION','LONGITUDE_NORMALIZATION'].includes(definition.operation_type),
      `Transformation ${definition.transformation_id} has an unsupported operation_type`);
    requireNonEmptyString(definition, 'source_crs_id', 'Transformation source CRS');
    requireNonEmptyString(definition, 'target_crs_id', 'Transformation target CRS');
    assert.ok(definition.method && typeof definition.method === 'object' &&
      !Array.isArray(definition.method), 'Transformation method must be an object');
    requireNonEmptyString(definition.method, 'name', 'Transformation method name');
    requireNonEmptyString(definition.method, 'version', 'Transformation method version');
    assert.ok(definition.parameters && typeof definition.parameters === 'object' &&
      !Array.isArray(definition.parameters), 'Transformation parameters must be an object');
    assert.ok(Array.isArray(definition.dependencies), 'Transformation dependencies must be an array');
    for (const dependency of definition.dependencies) {
      requireNonEmptyString(dependency, 'name', 'Transformation dependency name');
      requireNonEmptyString(dependency, 'version', 'Transformation dependency version');
      assert.match(dependency.integrity_hash || '', /^sha256:[a-f0-9]{64}$/,
        'Transformation dependency requires a SHA-256 integrity hash');
    }
    assert.ok(definition.accuracy && typeof definition.accuracy === 'object' &&
      !Array.isArray(definition.accuracy), 'Transformation accuracy must be an object');
    assert.ok(Number.isFinite(definition.accuracy.value) && definition.accuracy.value >= 0,
      'Transformation accuracy value must be a non-negative finite number');
    requireNonEmptyString(definition.accuracy, 'unit', 'Transformation accuracy unit');
    requireNonEmptyString(definition.accuracy, 'limitations', 'Transformation accuracy limitations');
    requireNonEmptyString(definition, 'source_reference', 'Transformation source reference');
    requireNonEmptyString(definition, 'owner', 'Transformation owner');
    requireNonEmptyString(definition, 'reviewer', 'Transformation reviewer');
    assert.notEqual(definition.owner, definition.reviewer,
      'Transformation owner and reviewer must be different accountable people');
    assert.ok(hasValidUtcInstant(definition.approved_at),
      'Transformation approved_at must be a canonical UTC instant');
    requireNonEmptyString(definition, 'approval_evidence_id', 'Transformation approval evidence ID');
    definitions.set(definition.transformation_id, definition);
  }
  return definitions;
}

/** Resolve an immutable, versioned ID and enforce its expected operation type. */
function resolveTransformation(definitions, transformationId, expectedOperationType) {
  requireNonEmptyString({ transformation_id: transformationId }, 'transformation_id',
    'Transformation reference');
  const definition = definitions.get(transformationId);
  assert.ok(definition, `Unresolved transformation reference: ${transformationId}`);
  assert.equal(definition.status, 'APPROVED',
    `Transformation reference is not approved: ${transformationId}`);
  assert.equal(definition.operation_type, expectedOperationType,
    `Transformation ${transformationId} must be ${expectedOperationType}`);
  return definition;
}

/** Validate the pinned IANA backward-link registry and reject alias cycles. */
function validateIanaLinkRegistry(registry) {
  assert.equal(registry.schema_version, '1.0.0', 'Unsupported IANA link registry schema');
  assert.equal(registry.tzdb_version, '2026f', 'IANA link registry must pin tzdb 2026f');
  assert.equal(registry.source_file, 'backward', 'IANA link registry must identify the backward source file');
  assert.ok(registry.links && typeof registry.links === 'object' &&
    !Array.isArray(registry.links), 'IANA links must be an object');
  for (const [alias, target] of Object.entries(registry.links)) {
    assert.ok(isRegionStyleZoneId(alias), `Invalid IANA link alias: ${alias}`);
    assert.ok(isRegionStyleZoneId(target), `Invalid IANA link target: ${target}`);
    assert.notEqual(alias, target, `IANA alias cannot target itself: ${alias}`);
  }
  for (const alias of Object.keys(registry.links)) {
    canonicalizeIanaZoneId(alias, registry.links);
  }
  return registry.links;
}

/** Accept exact-case slash-separated IANA identifiers, not numeric offsets. */
function isRegionStyleZoneId(zoneId) {
  if (typeof zoneId !== 'string' || zoneId.length === 0) return false;
  return zoneId.split('/').every(part =>
    part.length > 0 && part !== '.' && part !== '..' && /^[A-Za-z0-9_+-]+$/.test(part));
}

/** Follow exact-case backward links to a stable identity and reject cycles. */
function canonicalizeIanaZoneId(zoneId, links) {
  let current = zoneId;
  const visited = new Set();
  while (Object.hasOwn(links, current)) {
    assert.ok(!visited.has(current), `IANA time-zone alias cycle detected at ${current}`);
    visited.add(current);
    current = links[current];
  }
  return current;
}

/** Match the accepted IANA identity against ICU's possibly legacy canonical name. */
function validateIanaZoneId(zoneId, links) {
  assert.ok(isRegionStyleZoneId(zoneId),
    `Zone ID must be an exact-case IANA region-style identifier, not an offset: ${zoneId}`);
  let runtimeZone;
  assert.doesNotThrow(() => {
    runtimeZone = new Intl.DateTimeFormat('en', { timeZone: zoneId }).resolvedOptions().timeZone;
  }, `Unknown or unsupported IANA time zone: ${zoneId}`);
  assert.equal(canonicalizeIanaZoneId(zoneId, links), canonicalizeIanaZoneId(runtimeZone, links),
    `Zone ID is not canonically equivalent under pinned IANA tzdb links: ${zoneId}`);
}

function validateSpatialRecord(record, transformationDefinitions = new Map()) {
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
      requireNonEmptyString(record, 'normalization_transformation_id',
        'Differing original/canonical longitude normalization');
      resolveTransformation(transformationDefinitions, record.normalization_transformation_id,
        'LONGITUDE_NORMALIZATION');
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
    requireNonEmptyString(record, 'transformation_id', 'Transformed coordinates transformation_id');
    resolveTransformation(transformationDefinitions, record.transformation_id,
      'COORDINATE_TRANSFORMATION');
  } else {
    assert.ok(record.transformation_id == null,
      'Untransformed coordinates must not carry transformation_id');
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

const transformationRegistry = JSON.parse(readFileSync(root + 'TRANSFORMATION-REGISTRY.json', 'utf8'));
const transformationDefinitions = validateTransformationRegistry(transformationRegistry);
const ianaLinkRegistry = JSON.parse(readFileSync(root + 'IANA-TIME-ZONE-LINKS.json', 'utf8'));
const ianaZoneLinks = validateIanaLinkRegistry(ianaLinkRegistry);

const fixture = JSON.parse(readFileSync(root + 'fixtures/geo-time-fixtures.json', 'utf8'));
assert.equal(fixture.fixture_status, 'SYNTHETIC_TEST_DATA_NOT_AUTHORITATIVE');
assert.ok(fixture.spatial_records.length >= 3, 'At least three spatial fixtures are required');
assert.ok(fixture.temporal_records.length >= 3, 'At least three temporal fixtures are required');

const spatialIds = new Set();
for (const record of fixture.spatial_records) {
  assert.ok(!spatialIds.has(record.spatial_record_id), 'Spatial IDs must be unique');
  spatialIds.add(record.spatial_record_id);
  validateSpatialRecord(record, transformationDefinitions);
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
  validateIanaZoneId(record.zone_id, ianaZoneLinks);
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


assert.equal(transformationDefinitions.size, 0,
  'The checked-in transformation registry intentionally authorizes no operations');
assert.throws(() => resolveTransformation(transformationDefinitions, 'DOES-NOT-EXIST',
  'COORDINATE_TRANSFORMATION'), /Unresolved transformation reference/);
assert.throws(() => resolveTransformation(transformationDefinitions, 'DOES-NOT-EXIST',
  'LONGITUDE_NORMALIZATION'), /Unresolved transformation reference/);

const testTransformationDefinitions = validateTransformationRegistry({
  registry_id:'PEZ-TRANSFORMATION-REGISTRY-001',
  schema_version:'1.0.0',
  registry_version:'1.0.0',
  status:'ACTIVE_WITH_APPROVED_TRANSFORMATIONS',
  definitions:[
    {
      transformation_id:'TEST-COORDINATE-OP-V1', version:'1.0.0', status:'APPROVED',
      operation_type:'COORDINATE_TRANSFORMATION',
      source_crs_id:'EPSG:4326', target_crs_id:'EPSG:4326',
      method:{name:'Synthetic identity operation',version:'1.0.0'},
      parameters:{}, dependencies:[],
      accuracy:{value:0,unit:'m',limitations:'Synthetic test definition only'},
      source_reference:'https://example.invalid/synthetic-test',
      owner:'test-owner', reviewer:'test-reviewer',
      approved_at:'2026-11-19T00:00:00Z', approval_evidence_id:'TEST-EVIDENCE-001'
    },
    {
      transformation_id:'TEST-LONGITUDE-NORMALIZATION-V1', version:'1.0.0', status:'APPROVED',
      operation_type:'LONGITUDE_NORMALIZATION',
      source_crs_id:'EPSG:4326', target_crs_id:'EPSG:4326',
      method:{name:'Synthetic longitude-domain normalization',version:'1.0.0'},
      parameters:{domain:'LON_NEG180_POS180'}, dependencies:[],
      accuracy:{value:0,unit:'degree',limitations:'Synthetic test definition only'},
      source_reference:'https://example.invalid/synthetic-normalization-test',
      owner:'test-owner', reviewer:'test-reviewer',
      approved_at:'2026-11-19T00:00:00Z', approval_evidence_id:'TEST-EVIDENCE-002'
    }
  ]
});
assert.doesNotThrow(() => resolveTransformation(testTransformationDefinitions,
  'TEST-COORDINATE-OP-V1','COORDINATE_TRANSFORMATION'));
assert.doesNotThrow(() => resolveTransformation(testTransformationDefinitions,
  'TEST-LONGITUDE-NORMALIZATION-V1','LONGITUDE_NORMALIZATION'));
assert.throws(() => resolveTransformation(testTransformationDefinitions,
  'TEST-COORDINATE-OP-V1','LONGITUDE_NORMALIZATION'), /must be LONGITUDE_NORMALIZATION/);
assert.throws(() => validateTransformationRegistry({
  registry_id:'PEZ-TRANSFORMATION-REGISTRY-001',schema_version:'1.0.0',
  registry_version:'1.0.0',status:'ACTIVE_WITH_APPROVED_TRANSFORMATIONS',
  definitions:[{...testTransformationDefinitions.get('TEST-COORDINATE-OP-V1'),status:'PENDING'}]
}), /not approved/);
assert.throws(() => validateTransformationRegistry({
  registry_id:'PEZ-TRANSFORMATION-REGISTRY-001',schema_version:'1.0.0',
  registry_version:'1.0.0',status:'ACTIVE_WITH_APPROVED_TRANSFORMATIONS',
  definitions:[
    testTransformationDefinitions.get('TEST-COORDINATE-OP-V1'),
    testTransformationDefinitions.get('TEST-COORDINATE-OP-V1')
  ]
}), /Duplicate transformation_id/);

const transformedTestRecord = {
  spatial_record_id:'APPROVED-TRANSFORMATION-TEST',latitude:0,longitude:0,
  longitude_domain_id:'LON_NEG180_POS180',crs_id:'EPSG:4326',
  axis_order:'latitude-longitude',source_id:'SYNTHETIC-FIXTURE',
  accuracy_note:'Synthetic regression fixture',validity_model:'UNBOUNDED',
  is_transformed:true,transformation_id:'TEST-COORDINATE-OP-V1',
  observed_at_utc:null,observed_at_source_scale:null,observed_at_source_reading:null,
  valid_from_utc:null,valid_to_utc:null
};
assert.doesNotThrow(() => validateSpatialRecord(transformedTestRecord,testTransformationDefinitions),
  'A transformed record resolves to an approved, versioned coordinate operation');
assert.throws(() => validateSpatialRecord({
  ...transformedTestRecord,spatial_record_id:'UNRESOLVED-TRANSFORMATION-TEST',
  transformation_id:'DOES-NOT-EXIST'
},testTransformationDefinitions), /Unresolved transformation reference/);
assert.throws(() => validateSpatialRecord({
  ...transformedTestRecord,spatial_record_id:'WRONG-TRANSFORMATION-TYPE-TEST',
  transformation_id:'TEST-LONGITUDE-NORMALIZATION-V1'
},testTransformationDefinitions), /must be COORDINATE_TRANSFORMATION/);
assert.throws(() => validateSpatialRecord({
  ...transformedTestRecord,spatial_record_id:'UNTRANSFORMED-WITH-ID-TEST',
  is_transformed:false
},testTransformationDefinitions), /must not carry transformation_id/);
assert.doesNotThrow(() => validateSpatialRecord({
  ...transformedTestRecord,spatial_record_id:'LONGITUDE-NORMALIZATION-TEST',
  longitude:-180,original_longitude:180,
  normalization_transformation_id:'TEST-LONGITUDE-NORMALIZATION-V1',
  is_transformed:false,transformation_id:null
},testTransformationDefinitions));
assert.throws(() => validateSpatialRecord({
  ...transformedTestRecord,spatial_record_id:'UNRESOLVED-NORMALIZATION-TEST',
  longitude:-180,original_longitude:180,
  normalization_transformation_id:'DOES-NOT-EXIST',
  is_transformed:false,transformation_id:null
},testTransformationDefinitions), /Unresolved transformation reference/);
assert.throws(() => validateSpatialRecord({
  ...transformedTestRecord,spatial_record_id:'WRONG-NORMALIZATION-TYPE-TEST',
  longitude:-180,original_longitude:180,
  normalization_transformation_id:'TEST-COORDINATE-OP-V1',
  is_transformed:false,transformation_id:null
},testTransformationDefinitions), /must be LONGITUDE_NORMALIZATION/);

assert.equal(canonicalizeIanaZoneId('Asia/Calcutta',ianaZoneLinks),'Asia/Kolkata');
assert.equal(canonicalizeIanaZoneId('Asia/Kolkata',ianaZoneLinks),'Asia/Kolkata');
assert.doesNotThrow(() => validateIanaZoneId('Asia/Kolkata',ianaZoneLinks),
  'A canonical IANA zone ID is accepted even when ICU returns its legacy link name');
assert.doesNotThrow(() => validateIanaZoneId('Asia/Calcutta',ianaZoneLinks),
  'A valid IANA backward-compatible zone link is accepted');
assert.throws(() => validateIanaZoneId('asia/Kolkata',ianaZoneLinks),
  'Zone identity comparison remains exact-case');
assert.throws(() => validateIanaZoneId('Not/ARealZone',ianaZoneLinks),
  /Unknown or unsupported IANA time zone/);
assert.throws(() => canonicalizeIanaZoneId('Cycle/A',{'Cycle/A':'Cycle/B','Cycle/B':'Cycle/A'}),
  /alias cycle detected/);

console.log('PROJECT EQUATORIAL ZERO foundation validation: PASS');
console.log('CSV structure and all 15 baseline identities: PASS');
console.log('Evidence ledger header, row shape, IDs and controlled states: PASS');
console.log('Typed manifest, HOLD controls and changelog version: PASS');
console.log(`Synthetic spatial records and semantics: ${fixture.spatial_records.length} PASS`);
console.log(`Synthetic temporal records and IANA zones: ${fixture.temporal_records.length} PASS`);
console.log('Negative tests: longitude endpoints, vertical sign, reversed interval, transformation lineage: PASS');
