# Synthetic Geospatial and Time Fixtures

**Fixture ID:** PEZ-GEO-TIME-FIXTURES-001  
**Status:** Synthetic test data only; not authoritative survey, navigation, legal-time or real-time observations.

## Coverage

- Kampala, Greenwich and Quito illustrative geographic reference points.
- PEZ-GEO-1 geographic CRS profile (EPSG:4326, degrees) and explicit axis order.
- UTC wire instants rendered with IANA zones: Etc/UTC, Africa/Kampala, Europe/London, America/Guayaquil and Asia/Kolkata. The Asia/Kolkata fixture checks identity resolution when ICU exposes the backward-compatible Asia/Calcutta link.
- All three spatial records use `validity_model: UNBOUNDED`: both validity endpoints are null, meaning each synthetic point is timeless test data with no asserted temporal validity window.
- Temporal records include explicit source time scale, leap-second policy, nullable local-time presentation and uncertainty fields.

## Run

```bash
node scripts/validate-project-equatorial-zero.mjs
```

## IANA identity fixture

The validator uses the pinned IANA tzdb 2026f `backward` link data. It follows exact-case alias links and compares their resolved identity with ICU's runtime zone identity. Runtime recognition is still required; the alias map is not a replacement for installed time-zone rules.

## Limitations

- Fixture coordinates are illustrative and must not be used for surveying, navigation, property boundaries or safety-critical decisions.
- Runtime zone recognition is a smoke test, not certification of current tzdb or jurisdictional legal-time correctness.
- TAI and UT1 conversion accuracy is not tested. TAI/UT1 source readings are retained separately; conversion requires authoritative leap-second / IERS Earth-orientation data and a versioned method.
- The fixture timestamp is a fixed regression value, not a claim about current time.
