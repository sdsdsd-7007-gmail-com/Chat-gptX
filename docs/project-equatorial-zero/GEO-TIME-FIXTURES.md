# Synthetic Geospatial and Time Fixtures

**Fixture ID:** PEZ-GEO-TIME-FIXTURES-001  
**Status:** Synthetic test data only; not authoritative survey, navigation, legal-time or real-time observations.

## Coverage

- Kampala, Greenwich and Quito illustrative reference points.
- Explicit EPSG:4326 CRS and latitude/longitude axis order.
- UTC instants rendered with IANA zones: Etc/UTC, Africa/Kampala, Europe/London and America/Guayaquil.
- Valid and invalid latitude/longitude boundary checks.

## Run

```bash
node scripts/validate-project-equatorial-zero.mjs
```

## Limitations

- Fixture coordinates are illustrative and must not be used for surveying, navigation, property boundaries or safety-critical decisions.
- Runtime IANA recognition confirms that the runner accepts the identifier; it does not certify that its tzdb release is current or that a jurisdictional rule is legally correct.
- TAI and UT1 conversion accuracy is not tested here. Those require authoritative time-scale data and explicit leap-second / Earth-orientation parameter provenance.
- The fixture timestamp is a fixed regression value, not a claim about the current time.
