# Coordinate and Time Data Contract

**Contract ID:** PEZ-DATA-001 · **Status:** Draft

## Spatial record (required fields)

| Field | Type | Rule |
|---|---|---|
| spatial_record_id | string | Stable unique identifier |
| latitude | decimal | Degrees; -90 through +90 |
| longitude | decimal | Degrees; normalized to declared convention |
| crs_id | string | Explicit authority/code (for example EPSG identifier) |
| axis_order | enum | Explicitly latitude-longitude or longitude-latitude |
| coordinate_epoch | date/decimal/null | Required for time-dependent high-precision coordinates |
| horizontal_accuracy_m | decimal/null | Metres; null only with an explicit reason |
| vertical_value_m | decimal/null | Metres; height type must be separately declared |
| vertical_crs_id | string/null | Required when vertical_value_m is populated |
| source_id | string | Foreign key to source registry |
| observed_at | timestamp/null | Observation instant, not ingestion time |
| valid_from / valid_to | timestamp/null | Valid-time interval when applicable |
| transformation_id | string/null | Versioned transformation provenance |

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

## Coordinate and time validation

- Reject latitude outside [-90, +90].
- Reject longitude outside the declared domain; normalize only through a named, tested transformation.
- Reject missing/unknown CRS, axis order or units.
- Do not mix ellipsoidal height, orthometric height and depth.
- Reject time values without a declared time scale when the distinction matters.
- Reject unknown IANA zone identifiers; do not infer legal time from longitude.
- Preserve original source values and transformation lineage.
- Record observation time separately from ingestion and publication times.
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
