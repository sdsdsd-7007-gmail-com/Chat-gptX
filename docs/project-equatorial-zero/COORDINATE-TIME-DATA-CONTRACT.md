# Coordinate and Time Data Contract

**Contract ID:** PEZ-DATA-001 · **Status:** Draft · **Profile:** PEZ-GEO-1

## Spatial record

| Field | Type | Rule |
|---|---|---|
| spatial_record_id | string | Stable unique identifier |
| latitude | decimal | Degrees; inclusive range [-90, +90] |
| longitude | decimal | Canonical longitude in the declared domain |
| longitude_domain_id | enum | Required: `LON_NEG180_POS180` or `LON_0_360` |
| original_longitude | decimal/null | Unnormalized source value, if normalization was required |
| normalization_transformation_id | string/null | Required iff original_longitude is populated and differs from canonical longitude |
| crs_id | string | PEZ-GEO-1 accepts geographic CRS EPSG:4326 only; coordinate units are degrees |
| axis_order | enum | Explicitly `latitude-longitude` or `longitude-latitude`; stored fields remain named, never positional |
| coordinate_epoch | date/decimal/null | Required for time-dependent high-precision coordinates |
| horizontal_accuracy_m | decimal/null | Metres; null requires accuracy_note |
| accuracy_note | string/null | Required when horizontal_accuracy_m is null |
| vertical_value_m | decimal/null | Metres; requires vertical_type, vertical_positive_direction and vertical_crs_id |
| vertical_type | enum/null | `ELLIPSOIDAL_HEIGHT`, `ORTHOMETRIC_HEIGHT`, or `DEPTH` |
| vertical_positive_direction | enum/null | `UP` for height types or `DOWN` for depth |
| vertical_crs_id | string/null | Identifies the vertical reference |
| source_id | string | Foreign key to source registry |
| observed_at_utc | RFC3339 string/null | UTC wire instant only; explicit `Z` required |
| observed_at_source_scale | enum/null | `UTC`, `TAI`, or `UT1`; records the scale of the source reading |
| observed_at_source_reading | string/null | Original TAI/UT1 reading, retained verbatim when source scale is non-UTC |
| valid_from_utc / valid_to_utc | RFC3339 string/null | UTC wire instants; explicit `Z` required |
| validity_model | enum | `BOUNDED`, `OPEN_START`, `OPEN_END`, or `UNBOUNDED` |
| is_transformed | boolean | Required explicit transformation status; true requires transformation_id |\n| transformation_id | string/null | Required for any coordinate transformation; stable versioned definition |

### Longitude domains

- `LON_NEG180_POS180`: canonical interval **[-180, 180)**.
- `LON_0_360`: canonical interval **[0, 360)**.
- The value in `longitude` MUST always be inside its declared canonical interval. Out-of-range source values belong in `original_longitude`; normalization requires a named, versioned `normalization_transformation_id`. Validators never silently normalize.
- Domain semantics are independent of axis order.

### CRS profile

- PEZ-GEO-1 is deliberately limited to geographic coordinates in EPSG:4326, degrees, with explicit axis-order metadata.
- Projected coordinates are not accepted in latitude/longitude fields. A future projected profile must define separate easting/northing fields, linear units, projected CRS and transformation rules before use.
- EPSG:4326 is a geographic CRS; axis order in this project is an explicit serialization choice and must not be inferred from authority axis order.
- High-precision, time-dependent work requires a separately approved reference-frame profile, coordinate epoch and transformation provenance. PEZ-GEO-1 does not claim survey-grade accuracy.

### Vertical semantics

- Ellipsoidal and orthometric heights are positive up; depth is positive down.
- A vertical value without a compatible vertical CRS, type and sign direction is invalid. Do not infer a geoid model or vertical datum from EPSG:4326.

## Temporal record

| Field | Type | Rule |
|---|---|---|
| temporal_record_id | string | Stable unique identifier |
| instant_utc | RFC3339 string | Canonical wire representation; explicit `Z`, UTC only |
| source_time_scale | enum | `UTC`, `TAI`, or `UT1`; describes the original source reading |
| source_scale_reading | string/null | Required verbatim source reading when source_time_scale is TAI or UT1 |
| zone_id | IANA identifier/null | Required for jurisdictional civil-time rendering |
| local_time | string/null | Presentation value; never sole stored instant |
| calendar | string | Explicit calendar system |
| precision | string | Declared precision; not accuracy |
| leap_second_policy | string | Explicit policy for source and conversion handling |
| source_id | string | Source provenance |
| uncertainty | string/null | Quantified or qualified uncertainty |

## Time serialization and interval rules

- Wire instants are RFC 3339 UTC strings ending in `Z`. Numeric offsets and naive local timestamps are not accepted in canonical storage.
- `source_time_scale` records the scale of the source reading; it does not change the meaning of `instant_utc`. TAI/UT1 source readings must be retained in `source_scale_reading` and must not be converted unless authoritative leap-second / IERS Earth-orientation data, version, provenance and conversion method are available.
- TAI and UT1 are not represented by appending `Z` to their clock readings. Such a reading would be misinterpreted as UTC.
- Validity intervals are half-open: **[valid_from_utc, valid_to_utc)**.
- `validity_model` governs null endpoints: BOUNDED requires both; OPEN_START requires null start and finite end; OPEN_END requires finite start and null end; UNBOUNDED requires both null. Dataset documentation must justify any open model.
- When both endpoints exist, require `valid_from_utc < valid_to_utc`; equality or reversal is invalid.
- Observation, validity, ingestion and publication times are distinct.

## Validation requirements

- Reject latitude outside [-90, +90] and longitude outside its selected canonical interval.
- Reject missing or non-EPSG:4326 CRS under PEZ-GEO-1, unknown axis order or non-degree units.
- Reject vertical values without compatible type, sign and vertical CRS.
- Reject invalid calendar dates, non-UTC wire instants, missing source scale and incomplete TAI/UT1 provenance.
- Reject invalid validity_model/null-endpoint combinations and reversed intervals.
- Reject transformed coordinates without a resolvable, versioned transformation definition.
- Reject non-canonical or unknown IANA zone identifiers; never infer legal time from longitude.
- Preserve original source values and transformation lineage.

## Reference standards

- EPSG Geodetic Parameter Dataset: https://epsg.org/
- IERS Conventions and terrestrial reference systems: https://www.iers.org/
- ITRF reference frames: https://itrf.ign.fr/
- IANA Time Zone Database: https://www.iana.org/time-zones
- RFC 3339: https://www.rfc-editor.org/rfc/rfc3339

## Core distinctions

- Equator = 0° latitude; Greenwich meridian = 0° longitude.
- International Date Line is a conventional date boundary, not one immutable geodetic meridian.
- UTC, TAI and UT1 are distinct time scales.
- WGS 84 and ITRF are related but not interchangeable for every high-precision/time-dependent use.
