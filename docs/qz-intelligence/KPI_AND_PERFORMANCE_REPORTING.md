# KPI, Progress-over-Time & Performance Reporting
**Report ID:** QZ-KPI-001  
**Status:** PROPOSED — baseline and telemetry connection required.

## Reporting rules
Every KPI record needs an ID, definition, formula, unit, scope, source, publication time, observation period, retrieval time, freshness SLA, actual, baseline, target, trend window, uncertainty, owner and reviewer.

Status labels: VERIFIED, REPORTED, ESTIMATED, STALE, UNKNOWN, NOT CONNECTED and PROPOSED. Never fill unknown actuals with zero. A target is not an actual; a test pass on one commit does not validate another.

## Core KPI dictionary
| Domain | KPI | Formula / unit | Actual status |
|---|---|---|---|
| Evidence | Claim provenance coverage | Traceable material claims / claims reviewed (%) | UNKNOWN |
| Data | Freshness compliance | Records within freshness SLA / records reviewed (%) | UNKNOWN |
| Synchronization | Contract validation pass rate | Valid events / events tested (%) | UNKNOWN |
| Research | Reproducibility | Independently reproduced analyses / analyses tested (%) | UNKNOWN |
| Relationship | Supported dependency coverage | Evidence-backed edges / edges assessed (%) | UNKNOWN |
| Country | Country acceptance coverage | Accepted country projects / countries in scope (%) | UNKNOWN |
| Recommendation | Traceability | Recommendations linked to evidence, risks and owners / reviewed (%) | UNKNOWN |
| Governance | Independent review coverage | Required reviews completed / reviews required (%) | UNKNOWN |
| Performance | End-to-end task latency | Request to validated result (ms or s) | NOT CONNECTED |
| Efficiency | Cost per verified outcome | Approved resource cost / accepted outcomes | UNKNOWN |
| Quality | Validation pass rate | Checks passed / checks executed (%) | UNKNOWN |
| Reliability | Failure rate | Failed eligible runs / eligible runs (%) | NOT CONNECTED |
| Learning | Verified improvement rate | Changes meeting preregistered criteria / evaluated changes (%) | UNKNOWN |

## Graph policy
Measured actuals, approved targets and forecasts/scenarios must have distinct visual styles. Missing observations remain gaps, never zero. Show date range, unit, source, freshness, denominator/sample count and uncertainty. Latency reports should show p50, p95 and p99. Avoid misleading truncated axes. Every point must trace to source/run evidence.

## Graph A — performance over time (data contract, not measured results)
No connected telemetry series was supplied when this document was created. Therefore no numeric performance curve is plotted here. The reporting implementation should display this empty-state graphic until valid observations exist:

PERFORMANCE ↑  
Target ┄ ┄ ┄ ┄ ┄  (only after approved)  
Actuals: no observations — NOT CONNECTED  
Time → T1   T2   T3   T4   T5

Do not interpret this as zero performance. Replace with a real chart only when source, timestamps, unit, sample count and at least two valid observations are available to support a trend.

## Observed CI pipeline graph snapshot — 2026-10-29 (not production telemetry)

The QZ/ASSD report contains the 51-row workflow-run source extract and two SVG projections. The exact source snapshot is PR #9 baseline commit `617bdceb4bac99c95213de99dc05531d2afd852b`: CSV blob `c0141b6f795063841eab21dfc4591640765975c5`; duration SVG blob `1de64900546e349d563a7656069cc0e1cc370ee5`; outcome SVG blob `254e8b69490ceac2e4e1a2dcc179960faf8801ac`. The commit-pinned artefacts are [CSV run history](https://github.com/sdsdsd7007-uxx/Chat-gptX/blob/617bdceb4bac99c95213de99dc05531d2afd852b/docs/qz-intelligence/reports/CI_RUN_HISTORY_2026-10-29.csv), [duration SVG](https://github.com/sdsdsd7007-uxx/Chat-gptX/blob/617bdceb4bac99c95213de99dc05531d2afd852b/docs/qz-intelligence/reports/CI_DURATION_TREND.svg) and [outcome SVG](https://github.com/sdsdsd7007-uxx/Chat-gptX/blob/617bdceb4bac99c95213de99dc05531d2afd852b/docs/qz-intelligence/reports/CI_OUTCOME_DISTRIBUTION.svg). The observed scope is the GitHub Actions validation workflow on `feature/qz-assd-foundation` only. The 51 attempts include 36 success, 4 failure and 11 cancelled; non-cancelled success is 36/40 = 90.0%. Run-start-to-final-update durations range from 4 to 17 seconds. Linear-interpolation percentiles over all 51 attempts are p50 11s, p90 15s, p95 16s and p99 16.5s. These are CI-only observations, not product/agent performance or runtime KPIs.

These data measure **CI workflow duration**, not end-to-end agent performance, production request latency, business impact or user outcomes. The percentile method is linear interpolation on the sorted rounded whole-second values, with `n=51` and cancelled/failed attempts retained in the duration distribution; outcome-rate denominators are separately disclosed. Production-engine telemetry remains NOT CONNECTED. Preserve the Graph A empty-state rule for any uninstrumented production metric; do not infer production performance from CI timing.

![Observed CI workflow duration](reports/CI_DURATION_TREND.svg)

![Observed CI workflow outcomes](reports/CI_OUTCOME_DISTRIBUTION.svg)

## v114.0 concept-track metrics — design status

The v114.0 concept adds three design areas: MD-SIU (evidence-backed analysis and evaluation), QR-DTS (source-aware record reconciliation and recovery) and UVSGM (value-to-control mapping). These are **proposed design components**, not running services.

| Metric family | Example measure | Current status |
|---|---|---|
| Analysis quality | Provenance coverage, unsupported-claim rate, held-out calibration | NOT CONNECTED / NOT MEASURED |
| Synchronization | Duplicate updates, detected missing records, unresolved gap per verified checkpoint | PROPOSED — NOT RUN |
| Governance | Reviewed rules, tested rules, correction/appeal evidence | PROPOSED — NOT RUN |
| Post-quantum readiness | Endpoint inventory, supported versions and interoperability evidence | NOT VERIFIED |
| Recovery | Restore/reconciliation success and elapsed time on approved test data | NOT EVIDENCED |

The connected Dropbox v121.0 assurance pack remains the existing baseline; this v114.0 track must not replace it. Its proposed tests remain NOT RUN and production remains HOLD. Zero latency and permanent zero-gap synchronization are not accepted KPIs. Measure latency per comparable workload and show reconciliation gaps at defined checkpoints. Do not substitute CI workflow timing for application-runtime performance.

Related design files: [v114.0 blueprint](PROJECT_QZ_V114_OMNIVERSAL_HYPER_NEXUS_BLUEPRINT.md), [MD-SIU specification](MD_SIU_MULTI_DIMENSIONAL_INTELLIGENCE_SPEC.md), [sync reconciliation specification](SYNC_RECONCILIATION_SPEC.md), [UVSGM matrix](UVSGM_VALUES_GOVERNANCE_MATRIX.md), and [acceptance roadmap](V114_TO_NEXT_BASELINE_ROADMAP.md). The combined [v114 progress and graph report](V114_PROGRESS_AND_GRAPH_REPORT.md) separates design inventory counts from CI timing and unavailable application/runtime metrics.

## Graph B — proposed roadmap (planned time, not measured progress)
| Workstream | Planned sequence | Status at report creation |
|---|---|---|
| Registry and ownership | Phase 0, first | PROPOSED |
| Contracts and schema tests | After registry | PROPOSED |
| Factor and Uganda country pilots | After contracts | PROPOSED |
| Relationship/synchronization tests | After pilot contracts | PROPOSED |
| Authorization and threat tests | In parallel after contracts | PROPOSED |
| Controlled staging and recovery | After test readiness | BLOCKED by existing QZ release gates |
| Expansion decision | After accepted pilots | PROPOSED |

This is a dependency plan, not a calendar commitment. Owners must approve dates; report actual start/finish dates from event records.

## Graph C — reporting pipeline
Source and run telemetry → quality/freshness validation → versioned time-series store → latency p50/p95/p99 + quality rate + milestone variance + cost per verified outcome → report with provenance, gaps and uncertainty.

## Acceptance for real graphs
- Source feed and metric owner identified.
- Definition, unit and sampling interval reviewed.
- At least two valid observations before claiming a trend.
- Missingness, revisions and outliers recorded.
- Actuals and targets visually distinct.
- Points trace to source/run evidence.
- Chart generated reproducibly from versioned data.
- Reviewer checks scale, denominator and interpretation.
- Export includes timestamp and freshness status.

## Proposed cadence
Per run: status, blockers, source freshness and errors. Daily: material changes and exceptions. Weekly: time-series, milestone variance, cost and reliability. Monthly: model evaluation, country/factor coverage and governance. Enable scheduled reporting only through explicitly configured, authorized automation.


## v114.1 research expansion — 2026-11-01

The next research increment is documented in [V114.1 Research Expansion & Control Design](V114_1_RESEARCH_EXPANSION_AND_CONTROL_DESIGN.md), with a [research workstreams graph](V114_1_RESEARCH_WORKSTREAMS.svg). It adds QZ-ACP (agent identity, scoped delegation, deterministic policy and runtime evidence), QZ-CVPR (cryptographic asset inventory and CBOM before PQC migration), and QZ-WSA (workflow dependency inventory, SHA/lock coverage and provenance).

Current status is design/proposal only. No agent runtime, cryptographic scan, external partnership or new production integration was activated. App runtime latency remains NOT CONNECTED; the existing CI data is not a proxy for application performance. Stage 0 governance remains OPEN and production remains HOLD.

