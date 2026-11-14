import test from 'node:test';
import assert from 'node:assert/strict';
import { validateSpatioTemporalEvent, calculateEventLagMs, distanceBetweenGeoPointsMetres } from '../src/qqq-spatiotemporal-core.mjs';

const event = {
  eventId: 'evt-001', eventType: 'learning.review.completed',
  occurredAt: '2026-11-13T10:00:00+03:00', timeZone: 'Africa/Kampala',
  geo: { latitude: 0.3476, longitude: 32.5825, srid: 4326 },
  source: 'synthetic-test', version: '0.1.0', confidence: 0.95, evidenceId: 'ev-001'
};

test('normalizes valid timestamp to UTC and retains IANA zone', () => {
  const result = validateSpatioTemporalEvent(event);
  assert.equal(result.valid, true);
  assert.equal(result.event.occurredAt, '2026-11-13T07:00:00.000Z');
  assert.equal(result.event.timeZone, 'Africa/Kampala');
});
test('rejects timestamps without explicit timezone offset', () => {
  const result = validateSpatioTemporalEvent({ ...event, occurredAt: '2026-11-13T10:00:00' });
  assert.equal(result.valid, false);
  assert.match(result.errors.join(' '), /explicit UTC offset/);
});
test('rejects invalid coordinates and confidence', () => {
  const result = validateSpatioTemporalEvent({ ...event, geo: { latitude: 91, longitude: 200 }, confidence: 1.1 });
  assert.equal(result.valid, false);
  assert.ok(result.errors.length >= 3);
});
test('allows events without location', () => {
  const result = validateSpatioTemporalEvent({ ...event, geo: undefined });
  assert.equal(result.valid, true);
  assert.equal(result.event.geo, null);
});
test('calculates non-negative event lag', () => {
  assert.equal(calculateEventLagMs('2026-11-13T00:00:00Z', '2026-11-13T00:00:02Z'), 2000);
  assert.equal(calculateEventLagMs('2026-11-13T00:00:02Z', '2026-11-13T00:00:00Z'), 0);
});
test('calculates approximate distance between geographic points', () => {
  const metres = distanceBetweenGeoPointsMetres({ latitude: 0, longitude: 0 }, { latitude: 0, longitude: 1 });
  assert.ok(metres > 111000 && metres < 112000);
});
test('rejects malformed distance points', () => {
  assert.throws(() => distanceBetweenGeoPointsMetres({}, { latitude: 0, longitude: 0 }), /valid latitude/);
});

test('rejects impossible calendar dates and unsupported event states', () => {
  const badDate = validateSpatioTemporalEvent({ ...event, occurredAt: '2026-02-30T10:00:00Z' });
  assert.equal(badDate.valid, false);
  const badStatus = validateSpatioTemporalEvent({ ...event, status: 'approved-without-review' });
  assert.equal(badStatus.valid, false);
  assert.match(badStatus.errors.join(' '), /status must be/);
});

test('rejects unsupported fields and overlong identifiers', () => {
  const extra = validateSpatioTemporalEvent({ ...event, admin: true });
  assert.equal(extra.valid, false);
  const longId = validateSpatioTemporalEvent({ ...event, eventId: 'x'.repeat(129) });
  assert.equal(longId.valid, false);
});

test('rejects inherited-property event objects', () => {
  const inherited = Object.create({ eventId: event.eventId });
  const ownFields = { ...event };
  delete ownFields.eventId;
  Object.assign(inherited, ownFields);
  assert.equal(validateSpatioTemporalEvent(inherited).valid, false);
});

test('omits absent optional fields from normalized events', () => {
  const input = { ...event };
  delete input.confidence;
  delete input.evidenceId;
  const result = validateSpatioTemporalEvent(input);
  assert.equal(result.valid, true);
  assert.equal(Object.hasOwn(result.event, 'confidence'), false);
  assert.equal(Object.hasOwn(result.event, 'evidenceId'), false);
  assert.equal(validateSpatioTemporalEvent(result.event).valid, true);
});

test('requires explicit offsets for both event-lag timestamps', () => {
  assert.throws(() => calculateEventLagMs('2026-11-13T00:00:00', '2026-11-13T00:00:02Z'), /explicit UTC offsets/);
  assert.throws(() => calculateEventLagMs('2026-11-13T00:00:00Z', '2026-11-13T00:00:02'), /explicit UTC offsets/);
  assert.throws(() => calculateEventLagMs('2026-02-30T00:00:00Z', '2026-03-01T00:00:00Z'), /explicit UTC offsets/);
});

test('clamps a floating-point haversine value slightly above one for antipodal points', () => {
  const metres = distanceBetweenGeoPointsMetres(
    { latitude: 80.4825925460571, longitude: -131.14517631148323 },
    { latitude: -80.4825925460571, longitude: 48.85482368851677 }
  );
  assert.ok(Number.isFinite(metres));
  assert.ok(metres > 20000000 && metres < 20020000);
});
