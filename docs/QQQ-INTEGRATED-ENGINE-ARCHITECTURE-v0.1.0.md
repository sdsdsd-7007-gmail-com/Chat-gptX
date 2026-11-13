# QQQ Integrated Intelligence Architecture v0.1.0

Status: integration design and code prototypes; not a deployed service.

## Architecture flow

1. TIME + GEO + EVENT produce validated, versioned event records.
2. DATA validates shape, provenance and quality before records enter a store.
3. EVIDENCE attaches source identifiers, verification state and decision references.
4. SCAN + ANALYZE define a strategic problem, baseline, constraints and stakeholders.
5. SCENARIO records alternative futures, assumptions, time horizon and uncertainty.
6. CHOOSE ranks options using explicit weighted criteria and risk adjustments.
7. RISK tracks likelihood, impact, mitigation owner and residual risk.
8. PLAN translates an approved choice into milestones, owners, dependencies and acceptance tests.
9. MEASURE calculates delivery, outcome, evidence, risk and learning KPIs.
10. REVIEW records variance, lessons, decisions and the next controlled iteration.

## Separation of authority

| Plane | Components | Authority |
|---|---|---|
| Data plane | TIME, GEO, EVENT, DATA | Validate and normalize records |
| Intelligence plane | SCAN, ANALYZE, SCENARIO, LEARNING | Explain and compare; no operational authority |
| Decision support plane | CHOOSE, RISK, KPI | Recommend and measure; cannot approve |
| Control plane | GOVERNANCE, approval boundary | Enforce permissions and require accountable approval |
| Evidence plane | EVIDENCE, version ledger | Preserve provenance, versions and decision trail |
| Operations plane | PLAN, AUTOMATION, RESILIENCE | Execute only after separately authorized release |

## End-to-end release gates

- G0 Scope: named objective, owner, users and non-goals.
- G1 Evidence: sources, timestamps, data-quality checks and uncertainty recorded.
- G2 Design: alternatives, criteria, risks, stakeholders and rollback considered.
- G3 Verification: contract, unit, integration, security and recovery tests pass on the exact commit.
- G4 Approval: authorized reviewer signs the exact version and scope.
- G5 Controlled operation: limited environment, monitoring, stop conditions and rollback.
- G6 Production: operational owner accepts evidence, risks, recovery and support responsibilities.

Passing one gate does not imply passing the next. A CI green result is not operational approval.

## Required decision record

Every strategic decision should retain: decision ID, objective, scope, options, criteria and weights, evidence IDs, assumptions, risk register, selected option, dissent/limitations, accountable approver, code/schema version, commit SHA, test run, review date and outcome.

## Current implementation boundary

Implemented prototypes: event/time/geo validation, learning KPI calculations, weighted strategic option comparison, simple risk scoring, strategy KPI calculations, schemas, documentation and CI workflow.

Not implemented or verified: scenario probability calibration, live source collection, workflow scheduler, tenant identity/RLS, trusted approval signing, append-only immutable evidence storage, external model routing, automated rollback, database recovery proof, or production deployment.

No production data or external credentials are connected. The strategic module always returns executionAuthorized=false. Production remains HOLD.
