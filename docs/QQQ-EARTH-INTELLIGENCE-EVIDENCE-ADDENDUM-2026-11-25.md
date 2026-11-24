# QQQ Earth Intelligence — Evidence Addendum 2026-11-25

**Document version:** 1.1.0  
**Applies to:** `feature/qqq-earth-observation-intelligence-v1`  
**Status:** Evidence-led design update; not an operational approval  
**Scope:** Civil environmental, scientific and public-benefit Earth observation only

## 1. Executive changes

This addendum records material provider and standards changes discovered during the 2026-11-25 research cycle and converts them into engineering controls.

The most important changes are:

1. Copernicus Data Space announced a new STAC catalogue endpoint on 2026-10-16. Its migration communications describe a transition window ending 2027-01-12, but a separate official presentation describes the candidate endpoint as beta and describes the transition differently. Therefore, the new endpoint is recorded as a candidate, not silently made the production default.
2. NASA's NISAR L-band VALIDATED products were released on 2026-11-06. Product maturity and processing release identifiers must be retained; known calibration and data-gap issues must be represented in analysis lineage.
3. NASA Terra will stop collecting new science observations on 2026-12-01. Historical archives remain available. Mission acquisition status and archive availability must be tracked independently.
4. openEO API 1.2 became an OGC Community Standard in May 2026. QQQ should treat it as a strong interoperability option for portable cloud processing, but must test the exact backend and process support before claiming portability.

## 2. Copernicus STAC migration control

### Verified provider facts

The Copernicus Data Space Ecosystem announcement dated 2026-10-16 identifies the candidate endpoint:

`https://stac.opensearch.dataspace.copernicus.eu/v1`

It states that the candidate and existing endpoint will run in parallel until 2027-01-12, after which the old endpoint will be replaced. The announcement reports candidate limits of 10 burst requests per second, 60 requests per minute for unauthenticated traffic per IP, and 240 requests per minute for authenticated requests with a token.

A separate official CDSE presentation describes the candidate as beta and describes the transition path differently. This discrepancy is an explicit unresolved provider question.

### Engineering decision

- Keep the existing endpoint as the default until a controlled comparison is complete.
- Keep the candidate endpoint configurable and explicitly opt-in.
- Compare `/conformance`, `/collections`, `/queryables`, item search, pagination, filtering, collection coverage and returned asset metadata on both endpoints.
- Compare a fixed, recorded set of query cases; preserve request/response fixtures and timestamps.
- Enforce rate limits in a shared scheduler across all workers and processes. A per-process delay is not a global rate limiter.
- Respect `Retry-After` on throttling responses; retries must be bounded, observable and idempotent.
- Never infer that endpoint migration changes collection licences or asset permissions.

### Adapter correction

The STAC adapter now resolves relative pagination links against the URL of the page that emitted the link, rather than against a hard-coded default endpoint. This prevents a candidate endpoint's relative `next` link from being incorrectly resolved against the old host. It also adds WGS84 longitude/latitude bounds checks for bounding boxes.

The candidate endpoint remains opt-in. These changes have been committed to the feature branch but require repository CI and independent review.

## 3. NISAR data maturity and quality lineage

NASA's NISAR mission page and ASF data guide report that L-band VALIDATED products were released on 2026-11-06, covering acquisitions beginning 2026-10-21. The ASF release notes also describe issues affecting some earlier acquisitions and modes, including calibration differences and unrecoverable data loss in a small number of modes.

Required QQQ metadata and controls:

- `product_maturity`: BETA, PROVISIONAL, VALIDATED, or UNKNOWN.
- `processing_release_id` / CRID where the provider supplies it.
- `calibration_status` and `known_issues_reference`.
- Acquisition interval and explicit data-gap flags where known.
- Analysis policy that prevents silent mixing of maturity levels or incompatible processing releases.
- Reprocessing lineage: preserve the original output and record the new processing version; never overwrite history.

A VALIDATED label is not a universal guarantee that every product, acquisition mode or downstream analysis is error-free. Quality remains product- and use-case-specific.

## 4. Mission lifecycle and continuity

NASA reports that Terra will stop collecting new science data on 2026-12-01, while its historical data records remain publicly available.

QQQ must maintain separate fields for:

- mission lifecycle state;
- instrument lifecycle state;
- last known acquisition time;
- archive availability;
- archive update/delivery latency;
- successor or substitute source;
- continuity confidence and known discontinuities.

Do not mark a historical archive as a live acquisition source. Do not silently splice a replacement mission into a time series: document sensor, calibration, spatial resolution, revisit, processing and algorithm differences, then quantify the discontinuity.

## 5. Processing interoperability

OGC published openEO API 1.2 as a Community Standard in May 2026, with openEO Processes 1.2 as a Community Practice. This supports a provider-neutral processing interface for large Earth-observation workflows.

Recommended design:

- STAC for discovery and source-item lineage.
- openEO as a portable processing interface where a backend implements the required processes.
- COG for suitable raster access; Zarr or NetCDF-CF for multidimensional scientific arrays; GeoParquet for suitable vector/tabular outputs.
- OGC API services for interoperable publication where needed.

Do not claim portability based on a client library alone. For each backend, record supported API version, process identifiers, data collections, authentication method, quotas, output formats and conformance test results.

## 6. Independent validation and uncertainty

For the first civil pilot, prefer a bounded environmental question with independent reference data, such as vegetation-change monitoring or post-fire burnt-area mapping.

Minimum evaluation protocol:

1. Freeze the study area, observation period, eligible input collections and processing version before evaluation.
2. Split reference data by geography and time to reduce leakage; do not randomly split adjacent pixels as if they were independent samples.
3. Document reference-data source, collection protocol, annotator agreement and uncertainty.
4. Report precision, recall, F1, confusion matrix, sample counts, class prevalence and confidence intervals.
5. Report spatial error and boundary uncertainty, not only pixel-level scores.
6. Stratify results by land cover, season, cloud/shadow conditions, terrain and sensor/product maturity where relevant.
7. Compare against a simple baseline and an independent reference method.
8. Mark insufficient or biased reference coverage as INCONCLUSIVE, not PASS.

No universal accuracy target should be invented before the use case, reference protocol and consequence of error are agreed.

## 7. AI-assisted development governance

AI tools may propose code, tests, documentation, research summaries and review findings. They do not become independent approvers merely by being different tools.

Required controls:

- Label each AI output as suggestion, generated patch, test result, or reviewer decision.
- Trace claims to primary provider/standards documents or peer-reviewed evidence.
- Require a human or separately accountable reviewer for security, rights, model validity and operational release.
- Treat model-generated code as untrusted until tests, static analysis and review pass.
- Never send credentials, private imagery, personal data or restricted data to an unapproved AI service.
- Keep the civil environmental scope; exclude person-level tracking, military/tactical targeting, weapon support and autonomous vehicle/drone/satellite control.
- Preserve prompts or task specifications, model/tool identity, timestamps and resulting commit references when policy permits.

## 8. Release gates and measurable indicators

| Gate | Acceptance evidence | Status |
|---|---|---|
| G1 Provider migration | Side-by-side candidate/current endpoint conformance fixtures | NOT RUN |
| G2 Rate control | Shared scheduler test across concurrent workers; 429/Retry-After test | NOT IMPLEMENTED |
| G3 NISAR lineage | Schema and tests for maturity, CRID, known issues and data gaps | NOT IMPLEMENTED |
| G4 Terra continuity | Mission/instrument/archive lifecycle registry with alert test | DOCUMENTED ONLY |
| G5 Scientific validation | Frozen independent reference set, spatial-temporal split, uncertainty report | NOT STARTED |
| G6 CI | Exact-head repository CI pass with retrievable logs | FAIL / ROOT CAUSE INCONCLUSIVE |
| G7 Independent review | Review submission by accountable reviewer | NOT STARTED |
| G8 Operational readiness | Security, cost, recovery, monitoring and owner acceptance | NOT STARTED |

Core indicators:

- Source rights coverage = assets with verified rights / assets proposed for ingestion.
- Provenance completeness = outputs with source, checksum, acquisition time, processing version and model lineage / all outputs.
- Candidate API parity = matching expected results / fixed comparison cases.
- Throttle compliance = requests within provider quota / all requests.
- Reproducibility = runs reproduced within declared tolerance / all replay attempts.
- Calibration error = confidence calibration error on held-out references.
- Spatial generalization gap = validation score difference between geographically held-out and in-region samples.
- Recovery success = successful restore drills / planned restore drills.
- Learning conversion = changes that pass independent before/after evaluation / changes trialled.

All metrics must include sample counts, time window, geography, data and code versions. Missing evidence is UNKNOWN, never silently zero or success.

## 9. Current branch actions and limitations

Committed to this feature branch during this cycle:

- STAC pagination links are resolved relative to the active page URL.
- WGS84 bounding-box limits are validated.
- Candidate endpoint is explicitly exported but not made the default.
- Tests cover candidate-host relative pagination and invalid WGS84 bounds.
- Example source registry records the candidate endpoint, migration uncertainty, rate-limit notes, Terra lifecycle and NISAR maturity policy.

Not completed:

- Exact-head CI has not been rerun and previous logs were unavailable.
- Live endpoint comparison and provider connectivity are not verified.
- No imagery has been downloaded.
- No data licence has been approved.
- No geospatial processing, scientific validation or cloud deployment has occurred.
- No independent review or operational approval has been received.

**Release decision: DRAFT / UNMERGED / PRODUCTION HOLD.**

## 10. Primary references

- Copernicus Data Space, new SFEOS STAC endpoint announcement, 2026-10-16: https://dataspace.copernicus.eu/news/2026-10-16-new-sfeos-stac-catalogue-endpoint
- Copernicus Data Space STAC API documentation: https://documentation.dataspace.copernicus.eu/APIs/STAC.html
- Copernicus Data Space catalogue APIs presentation (migration wording requires reconciliation): https://dataspace.copernicus.eu/sites/default/files/media/files/2026-10/1630_new_stac_catalogue_1.pdf
- NASA Terra mission update: https://terra.nasa.gov/terra-the-eos-flagship-2
- NASA NISAR mission and validated data announcement: https://science.nasa.gov/mission/nisar/
- ASF NISAR data availability and maturity guide: https://nisar-docs.asf.alaska.edu/availability-overview/
- ASF NISAR release notes and known issues: https://nisar-docs.asf.alaska.edu/release-notes/
- OGC openEO Community Standard announcement, 2026-05-12: https://www.ogc.org/announcement/openeo-api-ogc-community-standard/
- OGC openEO standard registry: https://www.ogc.org/standards/openeo/


## 11. Scene contract extension

The scene metadata schema now supports optional `product_maturity`, `processing_release_id`, `calibration_status`, `known_issues_reference` and `data_gap_status` fields. This preserves NISAR-style maturity and calibration lineage without making those provider-specific fields mandatory for every source. Local Draft 2020-12 validation accepted a representative VALIDATED fixture and rejected fixtures with an incompatible maturity value or a failed quality state paired with approved rights. This is local schema validation only; repository CI remains failed/inconclusive and independent review is still required.
