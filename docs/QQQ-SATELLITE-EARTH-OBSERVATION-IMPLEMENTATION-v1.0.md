# QQQ Satellite & Earth Observation Intelligence — v1.0.0

**Status:** IMPLEMENTATION STARTER / NOT CONNECTED / NOT APPROVED FOR PRODUCTION  
**Branch:** `feature/qqq-earth-observation-intelligence-v1`  
**Scope:** Civil, environmental, scientific and public-benefit Earth-observation analytics.  
**Control model:** Read-only by default; human approval for consequential changes.

## 1. Executive decision

Build one provider-neutral Earth-observation capability that can discover, ingest, validate, process, publish and learn from permitted satellite and geospatial data. Do not build one bespoke pipeline per satellite provider. Keep provider adapters replaceable and all source rights, provenance, timestamps and processing versions explicit.

This release adds a versioned scene metadata contract, a vendor-neutral example source registry, deterministic KPI calculations and tests. It does **not** connect to a satellite provider, retrieve imagery, create cloud infrastructure, deploy a service, or establish continuous operation.

## 2. Target architecture

1. **Source discovery:** provider catalogues and STAC-compatible discovery; record collection, item ID, coverage, acquisition time, publication time, processing level and licensing.
2. **Rights gate:** require review of licence, permitted use, jurisdiction, export controls and data residency before ingestion. Unknown rights block use.
3. **Immutable landing zone:** preserve source object, checksum, catalogue reference and retrieval timestamp. Do not overwrite original assets.
4. **Ingestion control:** idempotent item identity, bounded retries, queue backpressure, dead-letter quarantine and explicit duplicate handling.
5. **Validation:** schema, timestamp, CRS, geometry, checksum, media type, calibration and quality metadata checks.
6. **Processing:** versioned, reproducible transformations. Preserve parameters, code version, model version and source asset references.
7. **Analytics:** environmental change, flood/water extent, vegetation and land-cover analysis with uncertainty and independent validation.
8. **Publication:** maps, reports and APIs with source lineage, observation window, geographic scope and confidence.
9. **Feedback:** compare predictions with reference observations, investigate errors, version improvements and re-run regression tests.

## 3. Standards and formats

Prefer interoperable interfaces and portable formats when supported by the chosen provider and workflow:

- **STAC** for spatiotemporal asset catalogues and discovery.
- **OGC API** family for interoperable geospatial services.
- **openEO** for portable Earth-observation processing workflows.
- **COG** for cloud-optimized raster access.
- **GeoParquet** for columnar geospatial vector data.
- **NetCDF-CF / Zarr** for multidimensional scientific datasets.

Do not claim standards conformance merely because a format name appears in configuration. Add conformance tests against the selected implementation and version.

## 4. Data and trust boundaries

- Publicly discoverable does not mean unrestricted. Validate licence and terms per collection and asset.
- Never place API keys, tokens, passwords or private imagery in the registry, source code, issues or telemetry.
- Record acquisition, publication, retrieval, ingestion and processing timestamps separately in UTC; preserve source time metadata.
- Keep raw data immutable; derived outputs are versioned and traceable to inputs.
- Quarantine unknown rights, invalid checksums, invalid timestamps, missing CRS, corrupt assets and unverified provenance.
- Do not infer missing coverage or uncertain detections as negative observations.
- No individual tracking, person-level surveillance, tactical military targeting, weapon support, or control commands for aircraft, drones, satellites or vehicles. Vehicle-related scope is limited to passive health telemetry, simulation and human-supervised decision support.

## 5. KPI dictionary

All KPIs must include numerator, denominator, unit, time window, collection, geography, data version and evidence reference. A zero denominator returns `null`, not a fabricated 0% or 100%.

| KPI | Formula | Interpretation |
|---|---|---|
| Ingestion completeness | ingested eligible assets / expected eligible assets × 100 | Catalogue-to-ingestion coverage |
| Provenance coverage | outputs with validated source lineage / all outputs × 100 | Traceability |
| Processing success | successful jobs / all completed jobs × 100 | Pipeline reliability |
| P50/P95 latency | percentile of ingestion time − acquisition time | Timeliness; not a real-time guarantee |
| Precision | TP / (TP + FP) | Detection correctness |
| Recall | TP / (TP + FN) | Detection coverage |
| F1 | 2 × precision × recall / (precision + recall) | Balanced detection quality |
| Reproducibility | outputs reproducible from pinned inputs/code/parameters / tested outputs × 100 | Repeatability |
| Recovery success | successful restore drills / planned restore drills × 100 | Recovery evidence |

The starter implementation in `src/earth-observation-kpis.mjs` calculates completeness, provenance, processing success, latency percentiles and detection metrics from supplied counts. It does not fetch metrics from a live pipeline and cannot establish truth of the supplied counts.

## 6. Milestones and acceptance gates

| Milestone | Deliverable | Acceptance evidence | Initial state |
|---|---|---|---|
| M0 Governance | scope, rights gate, threat/privacy boundary | reviewed decision record | DOCUMENTED |
| M1 Contracts | scene metadata schema and source registry | schema validation and version review | IMPLEMENTED IN BRANCH |
| M2 KPI core | deterministic KPI functions | unit tests, edge cases, zero-denominator behavior | IMPLEMENTED IN BRANCH; CI PENDING |
| M3 Sample dataset | permitted sample scenes and checksums | source licence, immutable sample manifest | NOT STARTED |
| M4 Adapter | bounded Copernicus STAC catalogue search client | mocked pagination, HTTPS/origin checks, response validation and page-limit tests | IMPLEMENTED IN BRANCH; LIVE CONNECTIVITY NOT VERIFIED |
| M5 Processing | one civil environmental use case | reproducible output and independent reference validation | NOT STARTED |
| M6 Cloud resilience | storage, queue, observability, backup and recovery | fault injection and restore-drill evidence | NOT STARTED |
| M7 Operational readiness | cost, security, access, runbook and support | independent review and signed acceptance | NOT STARTED |
| M8 Scale-out | additional sources/collections | adapter conformance and regression evidence | NOT STARTED |

No milestone is complete solely because its documentation exists. The branch implementation remains unmerged until CI, review and owner acceptance are complete.

## 7. Learning and improvement protocol

For each review cycle:
1. Capture a dated source/standards change and distinguish verified fact from assumption.
2. Record the current baseline and its evidence.
3. Compare expected versus observed KPI values.
4. Classify the gap: source, rights, metadata, ingestion, processing, model, reference data, cloud, cost or operations.
5. Propose one bounded change with a measurable expected effect.
6. Test on a pinned sample dataset and compare against the prior version.
7. Require independent review for changes to rights, security, model thresholds or operational policy.
8. Promote only if acceptance tests pass; otherwise reject or roll back and preserve the prior version.

Learning metrics: evidence coverage, reproducibility, regression pass rate, calibration error, false-positive/false-negative rates, mean time to detect and recover, and percentage of improvements with before/after evidence. Do not optimize a single score at the expense of safety, rights or data quality.

## 8. Version and release policy

- Semantic versioning: MAJOR for incompatible schema/API changes; MINOR for backward-compatible capabilities; PATCH for compatible fixes.
- Pin schema, registry, adapter, processing code, model and dataset versions in every derived product.
- Every change requires a commit, test evidence, reviewer, decision and rollback note.
- Never rewrite historical source records or treat a new model score as proof that earlier outputs were valid.
- Production status remains HOLD until rights review, adapter tests, independent validation, security review, cost review, backup/restore drills, monitoring and operational approval all pass.

## 9. Current release statement

**v1.0.0 architecture and starter implementation are proposed on an isolated feature branch.** No satellite provider is connected; no imagery was downloaded; no cloud resources or credentials were provisioned; no production data or settings were changed. CI and independent review remain pending.


## 10. Learning and operational improvement indicators

These are measurement definitions, not achieved results. Establish a baseline from a representative permitted sample before setting target thresholds.

| Indicator | Definition | Guard against |
|---|---|---|
| Evidence completeness | outputs with source, rights, checksum, time and version lineage / all outputs | Do not count a URL alone as evidence |
| Learning conversion | accepted improvements that pass independent before/after tests / improvements trialled | Avoid rewarding proposal volume |
| Regression retention | prior passing tests still passing after a change / prior passing tests | Do not delete failing tests to raise the score |
| Reproducibility rate | pinned runs that reproduce within declared tolerance / all reproduction attempts | Define tolerance per product |
| Calibration error | gap between predicted confidence and observed correctness on held-out references | Confidence is not accuracy |
| False-alarm rate | false positives / all positive detections, with sample count | Always report denominator and class imbalance |
| Miss rate | false negatives / all reference positives | Do not optimize precision alone |
| Recovery time | elapsed time from detected failure to verified service restoration | Report P50/P95 and incident scope |
| Version-lineage coverage | outputs with pinned source, schema, code, parameter and model versions / all outputs | A version label must identify an immutable artifact |

A learning cycle is accepted only when it records: hypothesis, baseline, dataset and source versions, expected effect, observed effect, uncertainty, reviewer decision, regression result and rollback reference. If the evidence is insufficient, the learning outcome is `INCONCLUSIVE`, not `IMPROVED`.

## 11. Official standards and provider references

The following documentation was consulted for this architecture. These links establish interface/standard documentation, not a live connection or a licence determination for every collection:

- Copernicus Data Space STAC catalogue: https://documentation.dataspace.copernicus.eu/APIs/STAC.html
- Copernicus Data Space API overview and quota notes: https://documentation.dataspace.copernicus.eu/APIs.html
- NASA Earthdata Common Metadata Repository API, including STAC response support and Search-After paging: https://cmr.earthdata.nasa.gov/search/site/docs/search/api.html
- OGC STAC standards family and versions: https://www.ogc.org/standards/stac/
- OGC openEO Community Standard: https://www.ogc.org/standards/openeo/
- OGC announcement of openEO as a Community Standard (12 May 2026): https://www.ogc.org/announcement/openeo-api-ogc-community-standard/
- EU Space Policy data access overview for Copernicus, EUMETSAT Data Store and WEkEO: https://eu-space.europa.eu/earth-observation/copernicus/data-access

For NASA CMR native parameter/JSON harvesting, use its documented Search-After pagination rather than deprecated deep-paging/scroll patterns. NASA CMR STAC response mode has separate paging constraints; follow the exact mode-specific documentation rather than assuming Search-After applies to every endpoint. Verify the selected provider's current authentication, quotas, usage terms and collection-specific licence before implementation.
