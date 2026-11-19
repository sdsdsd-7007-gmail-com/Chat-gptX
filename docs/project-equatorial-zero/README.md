# PROJECT EQUATORIAL ZERO

**Release:** 1.0.0-draft  
**Lifecycle:** DESIGN / IMPLEMENTATION CANDIDATE — NOT PRODUCTION  
**Parent:** QQQ  
**Linked systems:** Project Q, Project Z, QZ (human-facing alias: Q&Z), Market X  
**Canonical project ID:** PEZ-001

## Decision

Establish PROJECT EQUATORIAL ZERO as a distinct master project under QQQ. It owns the Earth–space–time reference model and geospatial/time intelligence contracts. It does not create duplicate copies of QQQ engines or replace the original 15 strategic intelligence units.

## Purpose

Provide a traceable, standards-based, civilian framework for representing Earth systems, coordinates, reference frames, civil time, historical chronology, environmental context and human development. All outputs must expose source provenance, uncertainty, temporal validity, spatial reference system and review status.

## Four master domains

1. **Knowledge:** research, evidence, source lineage, historical and scientific knowledge.
2. **Time:** historical timelines, UTC/TAI/UT1, legal local time, chronology and future scenarios.
3. **Space:** Earth systems, latitude/longitude, reference frames, geospatial layers, IDL and environmental geography.
4. **Human:** people-centred outcomes, public services, humanitarian context, values, communication and decision quality.

The source framework defines Earth as an integrated system: land, water, air, life, geological systems, human systems and space. This project preserves that framing while making data contracts explicit.

## Six delivery branches

| ID | Branch | Scope |
|---|---|---|
| PEZ-B01 | Earth Systems | Land, water, atmosphere, biosphere, geology and human systems |
| PEZ-B02 | Equatorial Geography | Equator, hemispheres, meridians, parallels and reference locations |
| PEZ-B03 | Global Time | UTC, TAI, UT1, time zones, daylight-saving rules and date-line effects |
| PEZ-B04 | Geospatial Data | CRS, geodesy, maps, remote sensing metadata and spatial quality |
| PEZ-B05 | Chronology | Historical timelines, event time, temporal uncertainty and scenario horizons |
| PEZ-B06 | Human & Environmental Development | Civilian outcomes, resilience, environmental and sustainable-development indicators |

## Architecture and responsibility boundaries

- **QQQ:** portfolio governance, orchestration, cross-project learning and controlled recommendations.
- **Project Q:** knowledge, source provenance, research, policy and evidence governance.
- **Project Z:** its existing strategic pillars and security/continuity capabilities; no permission bypass.
- **QZ / Q&Z:** shared integration contracts, synchronization, telemetry and assurance; no self-approval.
- **PROJECT EQUATORIAL ZERO:** Earth/time/geospatial domain model, datasets, transformations and quality contracts.
- **Market X:** presentation and decision-support layer; it consumes approved, versioned outputs and does not become a source of truth.

The 15-unit catalogue is preserved in `UNIT-REGISTRY.csv`. Supporting specialists such as Q-Geospatial, Q-Chronology, Q-Quality and Q-Governance are extensions, not replacements.

## Spatial and temporal reference policy

- Use **WGS 84** where appropriate for GNSS interchange and common mapping workflows; record the exact realization/epoch when precision requires it.
- Use **ITRF** realizations (for example, ITRF2020) for high-precision, time-dependent terrestrial reference work; never silently treat WGS 84 and ITRF as interchangeable at all precisions.
- Every coordinate record must carry a CRS identifier, axis order, units, coordinate epoch when relevant, accuracy/uncertainty and source.
- Use **UTC** as the civil-time interchange baseline; represent TAI and UT1 only with explicit scale labels and conversion provenance.
- Use **IANA Time Zone Database** identifiers (for example, `Africa/Kampala`) for jurisdictional civil time. A longitude alone cannot determine a legal local time or daylight-saving rule.
- The validator uses the pinned IANA tzdb 2026f backward-link registry to compare zone identity. Exact-case IANA aliases are accepted only when their link chain resolves to the same identity as the runtime ICU zone; runtime recognition is still required.
- Distinguish the geographic Equator (0° latitude), Greenwich meridian (0° longitude), and International Date Line. They are not the same reference.
- Store instants in a normalized timestamp plus original zone identifier and local representation when relevant. Preserve leap-second handling policy explicitly.


## Transformation controls

- Every coordinate operation and longitude normalization must resolve to an approved, versioned definition in `TRANSFORMATION-REGISTRY.json`.
- `transformation_id` references a `COORDINATE_TRANSFORMATION`; `normalization_transformation_id` references a `LONGITUDE_NORMALIZATION`.
- Unresolved IDs, wrong operation types, duplicate registry IDs and non-approved definitions are rejected.
- The current registry is intentionally empty. The design scaffold does not yet authorize a live coordinate transformation or longitude-normalization operation.

## Data lifecycle

`REGISTER SOURCE → INGEST → VALIDATE → NORMALIZE → TRANSFORM → REVIEW → PUBLISH VERSIONED OUTPUT → MONITOR → CORRECT`

No value is silently imputed. Unknown, missing, stale, disputed or low-confidence values remain explicitly labelled. Every derived dataset records source IDs, transformation version, processing time, CRS/time scale, units, uncertainty and reviewer.

## Governance and release gates

1. **G0 Scope:** project identity, owner roles, data classification and boundaries.
2. **G1 Source:** source register, rights/licensing, provenance and freshness.
3. **G2 Model:** coordinate/time schemas and transformation rules.
4. **G3 Validation:** schema, range, topology, temporal and reproducibility tests.
5. **G4 Review:** independent review of material claims and methods.
6. **G5 Release:** signed/attributable approval, immutable evidence reference, version and rollback plan.

The project remains draft until a named accountable owner and independent reviewer are assigned and the gates are evidenced. A passing offline validator proves only the checks it runs.

## Initial KPIs (targets are proposals, not measured results)

| KPI | Definition | Initial acceptance rule |
|---|---|---|
| Provenance completeness | Records with source ID, date, rights and lineage / all records | 100% for published records |
| CRS completeness | Spatial records with valid CRS and units / spatial records | 100% |
| Temporal completeness | Time records with explicit scale/zone and precision / time records | 100% |
| Validation pass rate | Passed checks / executed checks | Report count and denominator; no hidden skips |
| Reproducibility | Rebuilds yielding same declared output under pinned inputs | 100% for deterministic fixtures |
| Review coverage | Material releases with attributable independent review | 100% before production |
| Stale-data rate | Published records past freshness policy / published records | Threshold set per dataset, not globally |

## Safety and privacy boundary

This is a civilian public-interest system. Use lawful public/open or properly licensed sources, aggregate statistics and privacy-preserving methods. Do not build covert surveillance, private-person profiling, unauthorized interception, targeting lists, offensive cyber capabilities or systems that infer sensitive traits about individuals. Human review is mandatory for consequential recommendations.

## Source documents and interpretation

The source PDF `الاستوائي.pdf` supplies the four-domain framing, integrated Earth concept, original 15-unit catalogue and broad technical project landscape. It does not provide a complete coordinate/time data model; the standards policy above is an explicit engineering design extension, not a quotation from that PDF.

## Current status

This repository branch contains a design and validation scaffold only. It does not establish live GIS feeds, production databases, Dropbox synchronization, Odoo integration, satellite access, operational automation or independent approval.
