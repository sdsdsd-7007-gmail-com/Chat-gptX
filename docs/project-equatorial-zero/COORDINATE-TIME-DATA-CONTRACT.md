# Coordinate and Time Data Contract

**Contract ID:** PEZ-DATA-001 · **Status:** Draft

## Spatial record (required fields)

| Field | Type | Rule |
|---|---|---|
| spatial_record_id | string | Stable unique identifier |
| latitude | decimal | Degrees; inclusive range [-90, +90] |
| longitude | decimal | Degrees; range and endpoint semantics are selected by required longitude_domain_id |
| longitude_domain_id | enum | Required: `LON_NEG180_POS180` or `LON_0_360`; definitions below |
| crs_id | string | Explicit authority/code (for example EPSG identifier) |
| axis_order | enum | Explicitly latitude-longitude or longitude-latitude |
| coordinate_epoch | date/decimal/null | Required for time-dependent high-precision coordinates |
| horizontal_accuracy_m | decimal/null | Metres; null only with an explicit reason |
| vertical_value_m | decimal/null | Metres; if populated, vertical_type, vertical_positive_direction and vertical_crs_id are required |
| vertical_type | enum/null | `ELLIPSOIDAL_HEIGHT`, `ORTHOMETRIC_HEIGHT`, or `DEPTH`; required iff vertical_value_m is populated |
| vertical_positive_direction | enum/null | `UP` for height types or `DOWN` for depth; required iff vertical_value_m is populated |
| vertical_crs_id | string/null | Required iff vertical_value_m is populated; must identify the vertical reference |
| source_id | string | Foreign key to source registry |
| observed_at | ISO-8601 string/null | Observation instant with explicit `Z` or numeric UTC offset; time scale declared in observed_at_time_scale |
| observed_at_time_scale | enum/null | `UTC`, `TAI`, or `UT1`; required iff observed_at is populated |
| valid_from / valid_to | ISO-8601 string/null | Explicit `Z` or numeric UTC offset; both endpoints use valid_time_scale |
| valid_time_scale | enum/null | `UTC`, `TAI`, or `UT1`; required iff either validity endpoint is populated |
| transformation_id | string/null | Required for transformed coordinates; stable reference to a versioned transformation definition |

### Longitude domain registry

- `LON_NEG180_POS180`: canonical interval **[-180, 180)**. -180 is included; +180 is excluded and normalizes to -180 through an explicitly named transformation.
- `LON_0_360`: canonical interval **[0, 360)**. 0 is included; 360 is excluded and normalizes to 0 through an explicitly named transformation.
- A producer MUST send a longitude already in the declared canonical interval or provide the original value plus a named normalization transformation. Validators MUST NOT silently normalize values.
- Domain IDs are independent of CRS axis order. Axis order determines tuple ordering; longitude_domain_id determines longitude value semantics.

### Vertical value semantics

- `ELLIPSOIDAL_HEIGHT` and `ORTHOMETRIC_HEIGHT` use positive-up values.
- `DEPTH` uses positive-down values.
- A record with a vertical value but missing or inconsistent type, direction or vertical CRS is invalid. Do not infer a geoid model or vertical datum from a horizontal CRS.

## Temporal record (required fields)

| Field | Type | Rule |
|---|---|---|
| temporal_record_id | string | Stable unique identifier |
| instant | ISO-8601 string | Include UTC offset or Z; do not use an ambiguous local timestamp |
| time_scale | enum | UTC, TAI, UT1, or explicitly defined scale |
| zone_id | IANA identifier/null | Required for jurisdictional civil-time rendering |
| local_time | string/null | Presentation value; never the sole stored instant |
| calendar | string | Explicit calendar system |
| precision | string | Declared precision; precision is not accuracy |
| leap_second_policy | string | Explicit handling rule for leap-second-aware systems |
| source_id | string | Source provenance |
| uncertainty | string/null | Quantified or qualified uncertainty |

## Time serialization and interval rules

- All serialized instants use RFC 3339 / ISO-8601 extended form with `Z` or an explicit numeric UTC offset. Naive local timestamps are invalid.
- Every timestamp has a separately declared time scale. UTC, TAI and UT1 are not interchangeable; conversion requires authoritative leap-second or Earth-orientation data and a versioned conversion method.
- Validity intervals are half-open: **[valid_from, valid_to)**. The start is inclusive and the end is exclusive.
- If both endpoints exist, they MUST use the same declared time scale and satisfy `valid_from < valid_to`. Equal or reversed endpoints are rejected. A missing endpoint is allowed only when the dataset's documented model explicitly permits an open interval.
- Observation time, valid time, ingestion time and publication time are distinct fields and must not be substituted for one another.

## Coordinate and time validation

- Latitude values outside [-90, +90] are invalid.
- Longitude values outside the interval selected by longitude_domain_id are invalid; normalization must never be silent.
- Missing or unknown CRS, axis order, units or longitude domain invalidates the record.
- Reject vertical values without a compatible vertical type, sign direction and vertical CRS.
- Reject timestamps without explicit offsets or a declared time scale.
- Reject validity intervals with mismatched scales, equal endpoints or start after end.
- Reject transformed coordinates without transformation_id and a resolvable transformation definition.
- Reject unknown IANA zone identifiers; do not infer legal time from longitude.
- Preserve original source values and transformation lineage.
- Apply freshness policies per dataset; never assume all data is real-time.

## Reference standards

- EPSG Geodetic Parameter Dataset: https://epsg.org/
- IERS Conventions and terrestrial reference systems: https://www.iers.org/
- ITRF reference frames: https://itrf.ign.fr/
- IANA Time Zone Database: https://www.iana.org/time-zones
- NOAA National Geodetic Survey: https://www.ngs.noaa.gov/

## Core distinctions

- Equator = 0° latitude.
- Greenwich meridian = 0° longitude.
- International Date Line = conventional date boundary, not a single immutable geodetic meridian.
- UTC = civil-time reference; TAI and UT1 are different time scales.
- WGS 84 and ITRF are related global terrestrial reference systems but must not be treated as identical for every high-precision/time-dependent use case.
