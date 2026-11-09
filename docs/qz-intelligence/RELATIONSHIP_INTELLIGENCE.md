# Relationship Intelligence & Synchronization
**Proposed engine IDs:** QZ-RIE-001 and QZ-SYNC-001  
**Status:** DESIGN ONLY — not a live service.

## Relationship subunits
| ID | Subunit | Method / guardrail |
|---|---|---|
| RIE-01 | Dependency mapping | Directed graph with evidence for direction and mechanism |
| RIE-02 | Statistical association | Check sample size, lag, confounders and multiple testing |
| RIE-03 | Causal hypothesis testing | Suitable causal design; untested claims remain hypotheses |
| RIE-04 | System dynamics | Feedback, delays, accumulations and validation |
| RIE-05 | Scenario sensitivity | Base/adverse/severe assumptions; not predictions by default |
| RIE-06 | Country comparison | Harmonize units, periods and definitions |
| RIE-07 | Conflict reconciliation | Compare source, date, definition, method and revision |
| RIE-08 | Portfolio prioritization | Transparent benefit/cost/time/risk trade-offs |
| RIE-09 | Outcome feedback | Compare outcomes with preregistered expectations |
| RIE-10 | Independent verification | Reproduce calculations and review counterevidence |

## Example: import-linked procurement relationship map
FX quote and validity ─┐  
Supplier quote/lead time ─┤  
Freight/insurance ────────┼→ LANDED COST → CASH / WORKING CAPITAL  
Taxes and duties ─────────┘  
Forecast demand + approved safety stock + usable stock + confirmed incoming → REPLENISHMENT  
Replenishment → inventory availability → delivery/service → measured customer outcome  
Cash availability → capital capacity → measured outcome  
Measured outcome → reforecast and review → next cycle

This is a candidate relationship map, not verified causal estimates. Populate with authorized data before drawing conclusions.

## Synchronization event contract
The relationship payload is nested inside the shared canonical event envelope in `TARGET_ARCHITECTURE_AND_INTEGRATION_MAP.md`; it is not a competing event schema. The outer envelope must include `event_id`, `schema_version`, producer/workload identity, `project_id`, `run_id`, `parent_record_id`, `source_id`, `source_revision_or_hash`, `content_digest`, `event_time`, `observed_at`, `retrieved_at`, `idempotency_key`, `permission_state`/`permission_basis`, `reconciliation_checkpoint_id`, and lifecycle/evidence/freshness/review states. The relationship-specific payload carries `country_scope`, `factor_scope`, typed relationships/findings, supporting `evidence_ids`, observation period, uncertainty, dependencies, recommendations, KPI references, owner and next review. Required fields, enum values, digest construction and compatibility rules must be enforced by a versioned schema and CI. Missing source revisions or permission metadata remain explicitly unavailable/unknown; they are never inferred.

## Reconciliation policy
1. Preserve original findings and source lineage.
2. Detect duplicates using stable source IDs/content digests and metadata.
3. Compare definitions, units, periods, revisions and methodology.
4. If conflict remains, preserve both findings with an unresolved-conflict status.
5. Escalate material conflicts to a named reviewer.
6. Never average conflicting estimates without a defensible method.
7. A reconciled/canonical view may be published only after conflict resolution and lineage validation. A separate diagnostic view may expose a conflict for triage only when it is explicitly marked `BLOCKED_CONFLICT`, preserves both source records, and cannot be consumed as a verified/canonical value.
8. `BLOCKED_CONFLICT` records must be excluded from accepted KPIs, forecasts, model promotion and recommendations; no downstream write/action may proceed from an unresolved conflict.
9. Keep audit history and a previous validated version.
10. Never copy permissions from a more privileged project during synchronization.

## Bounded scheduling
Trigger on a new/revised source, freshness expiry, schema change, material risk threshold, scheduled review or approved request. Deduplicate events; use idempotency keys; enforce concurrency and cost budgets; support cancellation; record skipped and failed jobs. Continuous eligibility is not unlimited execution.

## Sustainable-value ranking
Record expected benefit and evidence strength; time, capital and effort; downside risk and uncertainty; reversibility; customer/safety/privacy/legal impact; dependencies; measurement plan and owner. Safety, legal and authorization constraints are hard gates, not tradeable score components.
