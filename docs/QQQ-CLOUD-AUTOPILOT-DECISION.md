# QQQ Cloud Automation — Selection Decision v1.0.0

## Decision

**Recommended target:** existing private GitHub repository + existing Supabase staging project + Vercel preview only after verifying an existing linked project. Do not create a new Vercel project or deploy production as part of this decision.

This is a staged, reviewable build target—not an always-on autonomous service. The repository already contains a Node.js 24, dependency-free validation foundation, ASSD study/proposal logic, four subengine evaluators, and a GitHub Actions validation workflow. The README explicitly describes these as a starter implementation rather than a deployed service.

## Weighted evaluation formula

For each option:

`Score = 100 × Σ(weight_i × rating_i) / 5`

Each rating is on a 1–5 scale. Weights:

| Dimension | Weight | What is evaluated |
|---|---:|---|
| Reliability | 25% | Observable health, recovery path, failure isolation |
| Security | 25% | Least privilege, trusted approvals, secret isolation |
| Evidence | 20% | Traceable source, audit trail, reproducible checks |
| Integration fit | 15% | Fit with existing repo, schemas and staging components |
| Cost efficiency | 10% | Reuse of existing resources and bounded run cost |
| Reversibility | 5% | Ability to stop/revert without production impact |

A score is necessary but not sufficient. A candidate is eligible only if all mandatory gates are true: `reviewable`, `stagingOnly`, and `rollbackDefined`. Missing/unknown gates fail closed. Minimum score: 70/100. The scoring function is implemented in `src/engines/selection-engine.mjs`.

## Comparative assessment

The ratings below are **ESTIMATED architectural judgments**, not measured service-level results. They must be replaced with observed cost, uptime, security and test evidence during staging.

| Option | Reliability | Security | Evidence | Integration | Cost | Reversibility | Score |
|---|---:|---:|---:|---:|---:|---:|---:|
| Reuse GitHub + Supabase staging + Vercel preview | 4 | 4 | 4 | 5 | 5 | 5 | **86.00** |
| Vercel-only orchestration | 3 | 3 | 2 | 3 | 4 | 4 | 59.00 |
| New custom cloud / always-on daemon stack | 3 | 3 | 2 | 2 | 2 | 2 | 52.00 |

The first option wins because it reuses known infrastructure, supports source review and versioning, retains the existing staging boundary, and avoids adding a new always-on compute bill. The Vercel portion is conditional: use an already linked preview project only after confirming its identity and environment. If none exists, keep the dashboard local/repository-based until a separate project-creation decision.

## Engine architecture

| Engine | Responsibility | Default authority |
|---|---|---|
| Q-TRUST | Identity, authorization, evidence provenance, audit policy | Read/validate; deny by default |
| QZ-INTEGRATION | Versioned contracts, ingestion adapters, reconciliation | Staging-only; no external writes |
| QQQ-ORCHESTRATOR | Route bounded tasks and manage lifecycle state | Queue/propose only |
| QQQ-RESEARCH | Discover and assess source material | Read-only |
| QQQ-VERIFY | Independent checks, contract tests, exact-head CI evidence | Verify/report |
| QQQ-LEARN | Lessons, regression tests, versioned improvement proposals | Propose only |
| QQQ-KPI | Quality, latency, reliability, cost and coverage calculations | Measure/report |
| QQQ-OPS | Health checks, alerting, recovery and runbook tracking | Alert/hold; no privileged repair |

These are logical engines, not claims that eight deployed services exist. Start as modular code and scheduled staging jobs; split into services only when measured scale, isolation or reliability requirements justify it.

## Lifecycle and authorization

`DISCOVER → VALIDATE → SCORE → PROPOSE → HUMAN REVIEW → STAGING TEST → VERIFY → ADOPT OR REJECT → MEASURE → LEARN`

- Scheduled jobs may collect evidence and produce reports/proposals within their configured permissions.
- No job may approve its own proposal, modify protected policy, change secrets, merge a PR, trigger production deployment, or spend money.
- Unknown evidence is not a pass. Missing heartbeats are UNKNOWN, not healthy.
- Each run records engine/version, input references, timestamp, decision, score, failed gates, owner/reviewer and artifact references.
- Stop/hold on stale evidence, failed CI, permission drift, unexpected cost, failed rollback, or missing independent review.
- A scheduled automation is not a continuously running daemon; its actual schedule and last-run result must be inspected independently.

## Staging KPIs

Establish baselines before setting targets:
- Exact-head CI pass rate = passing required checks / completed required checks.
- Evidence completeness = runs with all mandatory provenance fields / total runs.
- Gate bypass count = number of attempts to bypass a required gate (target: zero).
- Recovery success = successful tested recoveries / recovery drills.
- Cost per verified run = attributable platform cost / verified runs.
- Freshness compliance = evidence updated within its declared TTL / evidence items requiring freshness.

Do not publish a confidence score, latency target, uptime claim or financial benefit as achieved until it is measured from a defined sample and source.

## Current disposition

- Repository default branch observed as `main`; repository is private and connected write permission was available.
- A feature branch was created for this isolated change.
- Supabase staging is the intended database boundary, but no schema, secret, scheduled job or database write was changed by this decision.
- Vercel project linkage and preview environment have not yet been verified; no project was created and no deployment was triggered.
- Existing PR/CI history contains failed checks and incomplete log visibility. New code must be judged only by checks on its exact commit.
- Production: **HOLD / NOT APPROVED**.

## Next verification gates

1. Run Node.js 24 tests on the exact PR head.
2. Review the diff and evaluator tests independently.
3. Verify Supabase staging schema, RLS, service-role boundary, backups and restore path before any integration write.
4. Verify an existing Vercel project and preview-only configuration before any preview deployment.
5. Record actual cost, security and reliability evidence; update estimated ratings.
6. Obtain human approval before enabling any job that mutates external state.

**Decision type:** architecture recommendation and reviewable implementation proposal.  
**Not claimed:** production readiness, continuous background execution, complete integrations, or human approval.
