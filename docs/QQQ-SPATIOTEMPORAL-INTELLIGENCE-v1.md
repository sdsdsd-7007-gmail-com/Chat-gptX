# QQQ Spatiotemporal Intelligence — v1.0

**Status:** design specification / non-deployed
**Scope:** shared logical capability for Q, Z, Q&Z, QQQ, SIN, QGS and country nodes.
**Authority:** read-only by default; recommendations only unless a separately authorized execution adapter is configured.

## 1. Purpose

Provide a consistent model for reasoning about **what** happened, **where** it happened, **when** it happened, how it relates to other events, and which evidence supports the record. Space and time are first-class dimensions, not decorative metadata.

This specification does not claim live geospatial feeds, continuous clocks, daemons, sensors or country telemetry are connected.

## 2. Logical engines

| Engine | Responsibility | Default authority |
|---|---|---|
| CHRONOS | UTC event time, source time, ingestion time, ordering, clock-quality and temporal windows | Read/validate |
| GEOSPATIAL | Coordinates, CRS, geometry, administrative hierarchy, spatial uncertainty | Read/validate |
| ST-DATA | Versioned event records, bitemporal history and data contracts | Read/write isolated test only |
| RELATION | Spatial-temporal links, dependencies and event relationships | Analyze/recommend |
| SAF | Multimodal input quality: audio/transcript, visual observations and contextual interpretation | Analyze; no unsupported inference |
| COUNTRY-CONTEXT | Jurisdiction, local timezone, administrative geography, source rules and data residency | Read-only |
| EVIDENCE-PROVENANCE | Source identity, retrieval time, content digest, signatures where available, corrections and retractions | Verify/reject |
| FORECAST & SCENARIO | Time-windowed scenario analysis with uncertainty and explicit assumptions | Simulation only |

Implement as modules within a bounded service first. Split into services only when measured scale, isolation, ownership or reliability requires it.

## 3. Canonical event model

Every event must distinguish:
- `occurred_at`: claimed event time in RFC 3339 with explicit offset, normalized to UTC for comparison; it may be `null` only when the source provides no event time, in which case `time_quality` MUST be `unknown`. Null is a valid unknown-time state, not a malformed timestamp. Never invent an occurrence time.
- `recorded_at`: trusted system time when the record was persisted.
- `observed_at`: time the source or sensor says it observed the event, if different.
- `valid_from` / `valid_to`: period during which the assertion is considered valid.
- `source_timezone`: IANA timezone identifier, not a manually guessed fixed offset.
- `time_quality`: trusted, source-asserted, estimated, unknown.
- `position`: coordinates or geometry plus an explicit coordinate reference system (CRS).
- `spatial_accuracy_m`: stated uncertainty; null when unknown.
- `administrative_context`: country/region/district identifiers with source and version.
- `relations`: typed, directed links with provenance and validity interval.
- `evidence`: source reference, publisher/owner, retrieval time, content digest and authentication status.
- `epistemic_status`: fact, source_claim, estimate, hypothesis, interpretation or unknown.

Never infer a precise location from a country name, or a precise event time from an undated report. Preserve source precision and uncertainty.

## 4. Bitemporal integrity

Maintain both:
1. **Valid time** — when the fact/event is said to apply in the real world.
2. **Transaction time** — when the system learned and recorded it.

Corrections append a superseding record; do not silently overwrite historical claims. This permits reconstruction of both the current best understanding and what the system knew at a past decision time.

All persisted timestamps use UTC RFC 3339. Preserve the original offset and IANA timezone when supplied. Daylight-saving changes are resolved using the IANA timezone database. Leap-second and clock-smear handling must be explicitly defined by each trusted time source; do not assume all runtimes represent leap seconds identically.

## 5. Spatial integrity

- Store CRS identifiers explicitly; use WGS 84 / EPSG:4326 for geographic longitude/latitude only when that is the actual source CRS.
- Validate latitude and longitude ranges and coordinate order.
- Never mix degrees, projected metres and local grid coordinates without an explicit transformation.
- Retain source geometry, transformation method/version and uncertainty.
- Country/administrative boundaries are versioned reference datasets; boundary changes must not rewrite historical event provenance.
- Spatial joins must state their geometry, boundary dataset, tolerance and method.

## 6. Engine workflow

```text
INGEST SOURCE
    -> VALIDATE SCHEMA / PROVENANCE
    -> NORMALIZE TIME (PRESERVE ORIGINAL)
    -> VALIDATE CRS / POSITION / UNCERTAINTY
    -> LINK RELATIONS
    -> CLASSIFY EPISTEMIC STATUS
    -> ANALYZE / SIMULATE
    -> EVIDENCE REVIEW
    -> RECOMMEND
    -> AUTHORIZED ACTION (IF ALLOWED)
    -> POST-ACTION VERIFICATION
    -> APPEND VERSIONED OUTCOME
```

A failed time, coordinate, provenance or schema check quarantines the record; it must not silently enter trusted analytics.

## 7. Country-node integration

Each country node carries a versioned context pack:
- ISO country code and jurisdiction owner;
- IANA timezone identifiers and UTC handling policy;
- approved administrative-boundary dataset and version;
- approved geospatial and statistical sources with freshness windows;
- applicable privacy, data-residency and public-sector requirements;
- local-language source metadata and translation confidence;
- local owner, reviewer, escalation path and review cadence.

A global template does not authorize country-specific conclusions. Local data, jurisdictional review and evidence are required.

## 8. KPI dictionary

| KPI | Measurement | Required qualification |
|---|---|---|
| Temporal Parse Validity | Valid timestamp records / timestamp records assessed | Report source and timezone failures separately |
| Temporal Freshness | Records within domain-specific freshness window / monitored records | Show age distribution and stale-source count |
| Spatial Validity | Records with valid CRS, coordinate order and range / spatial records assessed | Do not confuse syntactic validity with positional accuracy |
| Spatial Accuracy Coverage | Records with a source-backed accuracy estimate / spatial records | Unknown accuracy remains unknown |
| Provenance Coverage | Records with source, retrieval time, version and evidence reference / records assessed | Digest is integrity evidence, not proof of truth |
| Bitemporal Completeness | Records with valid-time and transaction-time fields / records requiring both | Report exceptions |
| Relationship Integrity | Validated links with resolvable endpoints and provenance / links assessed | Correlation is not causation |
| Country Context Freshness | Fresh elements within the review window / all monitored country-context elements in the same measured population × 100 | Report per country; if no elements are monitored, report N/A (not zero); keep stale and unknown counts visible |
| Correction Latency | Time from authoritative correction to downstream reconciliation | State measurement window and source |
| Geospatial Transformation Error | Measured error against independent control/reference points | Include CRS, method, sample size and confidence |

Targets are set only after a baseline and domain-specific risk assessment. No default 100% performance claim.

## 9. Time-space reasoning model

A conceptual feature vector may be expressed as:

`ST = f(location, event\_time, valid\_time, relations, evidence, uncertainty, context)`

This is a schema for analysis, not a universal predictive law. Model outputs must identify input versions, time window, spatial resolution, assumptions, uncertainty and evaluation dataset.

## 10. Acceptance tests

- Reject invalid timestamps, missing timezone offsets and impossible calendar values.
- Preserve original timestamp and offset when normalizing to UTC.
- Test DST transitions using named IANA zones.
- Reject invalid coordinate ranges, swapped axes and missing CRS.
- Test transformations against independent reference points and declared tolerances.
- Ensure a correction creates a superseding record and preserves prior transaction-time history.
- Ensure stale or unauthenticated sources cannot be labelled verified.
- Ensure missing precision remains unknown rather than being fabricated.
- Verify country boundary/version changes do not rewrite historical evidence.
- Verify all relations resolve to versioned records and retain provenance.
- Verify a failed gate quarantines the event and blocks downstream trusted decisions.

## 11. Release gates

**Design complete** means this specification and its schemas are reviewed.
**Implemented** requires source code and contract tests.
**Tested** requires exact-head CI and reproducible test artifacts.
**Staging-verified** requires authorized staging data and operational acceptance.
**Online-verified** requires a named deployed service, authenticated health endpoint, fresh heartbeat, telemetry, owner and incident/rollback procedure.
**Production release** additionally requires signed approval from an approver independent of both requester and executor, bound to the exact artifact digest, version and production scope, as defined in `QQQ-ADVANCED-INTELLIGENCE-SUBPROJECTS-v1.md`.

Until those gates are satisfied, the status is **DESIGN ONLY / RUNTIME NOT VERIFIED / PRODUCTION HOLD**.
