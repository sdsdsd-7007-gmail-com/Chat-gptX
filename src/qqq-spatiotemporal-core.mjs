const ISO_WITH_ZONE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/;

const ALLOWED_EVENT_FIELDS = new Set([
  'eventId', 'eventType', 'occurredAt', 'timeZone', 'geo',
  'source', 'version', 'confidence', 'evidenceId', 'status'
]);

function isRecord(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function isValidIsoDateTime(value) {
  if (typeof value !== 'string' || !ISO_WITH_ZONE.test(value)) return false;
  const datePart = value.slice(0, 10);
  if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(datePart)) return false;
  const midnight = Date.parse(datePart + 'T00:00:00Z');
  return Number.isFinite(midnight) &&
    new Date(midnight).toISOString().slice(0, 10) === datePart &&
    Number.isFinite(Date.parse(value));
}

function isValidTimeZone(value) {
  if (typeof value !== 'string' || value.length === 0) return false;
  try {
    new Intl.DateTimeFormat('en', { timeZone: value }).format(0);
    return true;
  } catch {
    return false;
  }
}

function validateGeo(geo, errors) {
  if (geo === undefined || geo === null) return null;
  if (!isRecord(geo)) {
    errors.push('geo must be an object when provided');
    return null;
  }
  const unsupportedGeoFields = Object.keys(geo).filter(key => !['latitude', 'longitude', 'srid'].includes(key));
  if (unsupportedGeoFields.length) errors.push('geo contains unsupported fields');
  const { latitude, longitude, srid = 4326 } = geo;
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    errors.push('geo.latitude must be a finite number between -90 and 90');
  }
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    errors.push('geo.longitude must be a finite number between -180 and 180');
  }
  if (srid !== 4326) errors.push('geo.srid must be 4326 (WGS 84)');
  if (errors.length) return null;
  return { latitude, longitude, srid: 4326 };
}

/** Validate and normalize a QQQ event without network or database access. */
export function validateSpatioTemporalEvent(input) {
  const errors = [];
  if (!isRecord(input)) return { valid: false, errors: ['event must be an object'] };
  const fieldLimits = { eventId: 128, eventType: 128, source: 256, version: 64 };
  for (const [field, maxLength] of Object.entries(fieldLimits)) {
    if (typeof input[field] !== 'string' || input[field].trim().length === 0) {
      errors.push(field + ' is required');
    } else if (input[field].trim().length > maxLength) {
      errors.push(field + ' exceeds maximum length ' + maxLength);
    }
  }
  const unsupportedFields = Object.keys(input).filter(key => !ALLOWED_EVENT_FIELDS.has(key));
  if (unsupportedFields.length) errors.push('event contains unsupported fields');
  const datePart = typeof input.occurredAt === 'string' ? input.occurredAt.slice(0, 10) : '';
  const validCalendarDate = /^\d{4}-\d{2}-\d{2}$/.test(datePart) &&
    Number.isFinite(Date.parse(datePart + 'T00:00:00Z')) &&
    new Date(Date.parse(datePart + 'T00:00:00Z')).toISOString().slice(0, 10) === datePart;
  if (typeof input.occurredAt !== 'string' || !ISO_WITH_ZONE.test(input.occurredAt) ||
      !validCalendarDate || !Number.isFinite(Date.parse(input.occurredAt))) {
    errors.push('occurredAt must be valid ISO-8601 with Z or explicit UTC offset');
  }
  if (!isValidTimeZone(input.timeZone) || input.timeZone.length > 64) {
    errors.push('timeZone must be a valid IANA identifier of at most 64 characters');
  }
  if (input.confidence !== undefined &&
      (!Number.isFinite(input.confidence) || input.confidence < 0 || input.confidence > 1)) {
    errors.push('confidence must be between 0 and 1');
  }
  if (input.evidenceId !== undefined &&
      (typeof input.evidenceId !== 'string' || input.evidenceId.trim().length === 0 || input.evidenceId.length > 256)) {
    errors.push('evidenceId must be a non-empty string when provided');
  }
  if (input.status !== undefined && !['pending', 'verified', 'rejected', 'quarantined'].includes(input.status)) {
    errors.push('status must be pending, verified, rejected or quarantined');
  }
  const geo = validateGeo(input.geo, errors);
  if (errors.length) return { valid: false, errors };
  return {
    valid: true,
    event: {
      eventId: input.eventId.trim(),
      eventType: input.eventType.trim(),
      occurredAt: new Date(Date.parse(input.occurredAt)).toISOString(),
      timeZone: input.timeZone,
      geo,
      source: input.source.trim(),
      version: input.version.trim(),
      ...(input.confidence !== undefined && { confidence: input.confidence }),
      ...(input.evidenceId !== undefined && { evidenceId: input.evidenceId }),
      status: input.status ?? 'pending'
    }
  };
}

export function calculateEventLagMs(occurredAt, referenceAt) {
  if (!isValidIsoDateTime(occurredAt) || !isValidIsoDateTime(referenceAt)) {
    throw new TypeError('occurredAt and referenceAt must be valid ISO-8601 date-time values with explicit UTC offsets');
  }
  const occurred = Date.parse(occurredAt);
  const reference = Date.parse(referenceAt);
  return Math.max(0, reference - occurred);
}

/** Haversine distance between WGS-84 points, returned in metres. */
export function distanceBetweenGeoPointsMetres(a, b) {
  for (const [label, point] of [['a', a], ['b', b]]) {
    if (!isRecord(point) || !Number.isFinite(point.latitude) ||
        !Number.isFinite(point.longitude) || point.latitude < -90 ||
        point.latitude > 90 || point.longitude < -180 || point.longitude > 180) {
      throw new TypeError(label + ' must contain valid latitude and longitude');
    }
  }
  const radians = degrees => degrees * Math.PI / 180;
  const dLat = radians(b.latitude - a.latitude);
  const dLon = radians(b.longitude - a.longitude);
  const lat1 = radians(a.latitude);
  const lat2 = radians(b.latitude);
  const rawH = Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  const h = Math.min(1, Math.max(0, rawH));
  return 6371008.8 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}
