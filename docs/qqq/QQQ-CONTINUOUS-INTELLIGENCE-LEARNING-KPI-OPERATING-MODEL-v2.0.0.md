# QQQ Continuous Intelligence, Learning & Improvement Operating Model
**Document ID:** QQQ-OPS-CI-LEARN-002  
**Version:** 2.0.0-proposal  
**Date:** 2026-11-27  
**Status:** Draft for review — not approved for production  
**Branch:** docs/qqq-continuous-learning-kpi-v2-20261127

## 1. Purpose
Move Q / QZ / QQQ / SIN from describing continuous improvement to demonstrating it through traceable evidence, measurable outcomes, independent verification, and controlled learning. This is a proposal and implementation plan; it does not claim runtime engines, background jobs, integrations, or production permissions are deployed.

## 2. Canonical system boundaries
- **Q:** knowledge, source provenance, identity/policy, approvals, audit foundations.
- **Z:** strategic pillars, intended outcomes, and impact.
- **QZ:** contracts, integration, telemetry, reconciliation, and assurance.
- **QQQ:** orchestration, intelligence, learning, and recommendations.
- **SIN («س»):** strategic intelligence/reporting across the shared architecture.
- **Country projects:** scoped instances using shared templates, with country/local evidence kept distinct.
Avoid duplicate master platforms or engines. Link subprojects by stable IDs and contracts.

## 3. Three-level architecture
### Strategic
Purpose, values, goals, country priorities, scenarios, risk appetite, investment, policy alignment, impact.

### Conceptual
Factors/elements/components, ontology, relations/coupling, causal hypotheses, models, research, simulations, experiment design, standards, alternatives.

### Tactical
Atomic tasks, authorized execution, evidence capture, tests, monitoring, incident/rollback, KPI measurement, corrective actions.

Every applicable record carries project_id, subproject_id, unit_id, engine_id, country_scope, factor_ids, relation_ids, owner, reviewer, version, status, source_refs, evidence_refs, timestamps, and decision_log_ref.

## 4. Reusable intelligence subprojects
1. Factor & Element Decomposition
2. Relations, Dependencies & Coupling
3. Explore, Search, Study & Research
4. Hypothesis, Scenario & Forecast
5. Experiment, Test & Benchmark
6. Recommendation & Decision Support
7. Execution & Workflow Orchestration
8. Verification, Assurance & Audit
9. Learning, Correction & Adaptation
10. Country Context & Local Verification
11. Continuity, Version & Knowledge Handover
12. Governance, Permission & Risk

Each can be decomposed into units and engines, but stop when each unit has a clear owner, contract, measurable output, test, and governance boundary. Avoid unnecessary microservices.

## 5. Universal lifecycle
**Observe → Discover → Decompose → Connect → Research → Analyze → Model → Scenario → Recommend → Review → Authorize → Test → Execute → Verify → Measure → Learn → Correct → Adapt → Improve**

Controls:
- Forecast risk is distinct from observed impact.
- Announcement/allocation is distinct from confirmed delivery.
- Design, implementation, execution, evidence, verification, approval, and deployment are separate states.
- Missing required evidence means HOLD_WITH_DATA_GAPS.
- Contradiction or invalid schema means ROLLBACK_TO_LAST_VERIFIED; preserve the rejected record in an auditable quarantine/DLQ.
- No self-approval for consequential actions; use an independent reviewer.
- External action requires valid permission and logged authorization at action time.

## 6. Development mindset and learnability
- **Curiosity:** state what is unknown before choosing a solution.
- **Intellectual humility:** label facts, estimates, hypotheses, and assumptions separately.
- **Small experiments:** prefer reversible, bounded tests over broad unverified changes.
- **Evidence over confidence:** confidence is not a substitute for a source or test.
- **Learnability:** record what changed, why, what was learned, and how the next cycle improves.
- **Systems thinking:** investigate root causes and interactions, not only symptoms.
- **Feedback discipline:** compare expected vs actual and act on the gap.
- **Blameless correction:** preserve traceability; fix the process and prevent recurrence.
- **Wisdom:** consider human benefit, fairness, proportionality, sustainability, cost, and unintended consequences.

## 7. KPI scorecard
Targets are proposed starting targets and must be calibrated after a baseline period. Never report a KPI as measured until numerator, denominator, time window, source, and calculation are available.

| KPI | Definition | Initial target | Review |
|---|---|---:|---|
| Evidence completeness | Required evidence fields present / required fields | ≥ 98% | Per batch |
| Provenance coverage | Material claims with source, date, scope / material claims | 100% | Per release |
| Verification pass rate | Passed eligible tests / executed eligible tests | ≥ 95%; critical gates 100% | Per CI run |
| Independent review coverage | Critical changes independently reviewed / critical changes | 100% | Per release |
| Contradiction escape rate | Contradictions reaching verified state | 0 | Continuous |
| Rollback recovery time | Detection-to-safe-restore duration | Baseline then improve | Incident |
| Learning action closure | Accepted lessons completed / accepted lessons due | ≥ 85% | Monthly |
| Improvement effectiveness | Improvements meeting predeclared outcome / evaluated improvements | ≥ 70% | Quarterly |
| Decision traceability | Decisions linked to rationale, owner, evidence, approval | 100% | Per decision |
| Freshness compliance | Records within source-specific freshness window | ≥ 95% | Per batch |
| Duplicate work rate | Confirmed duplicate active actions / active actions | ≤ 3% | Monthly |
| Delivery reliability | Approved tasks completed on time / approved tasks due | Baseline then improve | Monthly |
| Learnability index | Complete cycles with question, experiment, result, lesson, next change | ≥ 90% | Monthly |
| Scope/permission violations | Actions outside authorized scope | 0 | Continuous |

### KPI integrity
- Publish formula, data source, owner, window, and exclusions with each KPI.
- Keep UNKNOWN distinct from zero.
- Do not inflate pass rates by excluding failures without documenting exclusions.
- Track sample size and uncertainty; small samples do not prove general performance.
- Pair speed/productivity metrics with quality, safety, and human-impact measures.

## 8. Version control and release policy
Use semantic versioning for stable interfaces and schemas:
- **MAJOR:** breaking contract, permission, or data-model change.
- **MINOR:** backward-compatible capability or engine addition.
- **PATCH:** compatible correction, documentation, or defect fix.

Every immutable release tag and evidence manifest records source commit SHA and branch; schema/config versions; exact test results; evidence artifact hashes/locations; reviewer and approval references; environment and rollback target; known gaps, risks, and change summary.

Branch policy:
- feature branches for bounded changes;
- PR required for shared/mainline changes;
- CI must run against the exact head SHA;
- independent review for security, policy, data integrity, and production changes;
- no merge/deployment while required checks fail, are missing/stale, or refer to a different SHA;
- retain failed-run logs and artifacts;
- protect main and release tags; apply least privilege.

## 9. Milestones and acceptance gates
### M0 — Baseline & inventory
Inventory canonical repos, branches, engines, workflows, schemas, open PRs, evidence, owners, and failures.
**Exit:** reconciled registry; duplicates marked; unknowns explicitly listed.

### M1 — Governance & contracts
Define IDs, ownership, role permissions, approval policy, evidence schema, state machine, and project boundaries.
**Exit:** schema validation and policy tests pass; approval is auditable.

### M2 — Factor/relation registry
Implement factor, element, component, dependency, and relationship records.
**Exit:** sample project can be decomposed and completeness-tested without duplicate IDs.

### M3 — Research & learning loop
Add source quality, hypotheses, experiment records, expected-vs-actual comparison, lesson capture, and follow-up actions.
**Exit:** one complete learning cycle demonstrated with reproducible evidence.

### M4 — KPI & telemetry
Implement KPI definitions, calculations, freshness, quality checks, dashboards/export, and alert thresholds.
**Exit:** scorecard regenerated from source records and reconciled.

### M5 — Test & assurance
Run unit, contract, integration, regression, security, permission, rollback, and independent verification tests.
**Exit:** critical tests pass on exact commit; failures and gaps preserved.

### M6 — Uganda pilot
Apply to UG / UG_NE food-security, funding, climate, water, and local-market records. Preserve allocation/delivery and forecast/observed distinctions.
**Exit:** dated local evidence, required two-point verification, and independent review for claims promoted to verified.

### M7 — Controlled scale-out
Instantiate country templates and other domain pilots only after pilot evidence and governance review.
**Exit:** no scope leakage; shared components reused; country evidence isolated.

### M8 — Continuous improvement
Quarterly review KPI trends, model drift, incidents, cost, user benefit, lessons, and roadmap.
**Exit:** each adopted improvement has baseline, expected result, test, owner, actual result, and decision.

## 10. Action queue and priority
The ACT-0001–ACT-1000 framework is a planning envelope, not proof of execution or approval. Each action must be individually instantiated with owner, scope, dependency, acceptance test, evidence, approval, and rollback.

Priority:
1. Safety, human protection, and data integrity.
2. Open contradictions, failed critical CI, and release blockers.
3. Governance, provenance, and exact-head reproducibility.
4. Baseline KPIs and source freshness.
5. Reusable factor/relation/research/learning capabilities.
6. Country pilot evidence.
7. Expansion and optimization.

## 11. Integration with existing canonical blockers
Do not create duplicate trackers. Reconcile this model with the existing repository governance records:
- **Issue #66 — QQQ Autonomous Mesh v2.0 remaining verification/release gates:** canonical release-gate tracker for the Smart Autopilot Factory/Orchestrator and release automation. This operating model supplies reusable learning/KPI/versioning practices; issue #66 remains the operational gate ledger.
- **Issue #45 — authenticated, signed, single-use ASSD approval boundary:** critical trust/authorization dependency. Proposal fingerprinting alone is not authenticated reviewer authorization.
- **Issue #56 — GitHub Actions jobs fail before runner steps execute:** runner initialization remains unresolved; do not infer application test failures or successful test execution from jobs with no steps.
- **Issue #6 — QZ ASSD independent review and staging integration gate:** independent review, staging acceptance, trusted approval, recovery/rollback, and signed release approval remain distinct evidence requirements.

M0 must reconcile these existing records, their current exact heads, owners, and evidence before creating new action IDs. The same issue may be referenced by multiple projects, but it must have one canonical owner/status record.

## 12. Current execution truth
This document is committed on a dedicated documentation branch and proposed in PR #79. The prior exact-head workflow run #2121 / ID `46042462356` (Project QZ ASSD Validation) failed on both matrix jobs before any step executed. A retry of failed jobs was successfully requested and completed as attempt 2; both jobs again failed within seconds with `runner_id=0`, blank runner names, and empty step lists. No test command or test result is evidenced. The run's head commit was `32b6c89264332691a95dc3bf8d93eb07b7dfbe91`; PR #79's current head is `a48460680cd62169dc10af19f7c4765fc80ec4ca`, for which no workflow run or status context was returned at the latest check. The workflow configuration `.github/workflows/qz-validation.yml` declares checkout, Node.js 24 setup, and `node --test`, but configuration content is not evidence that those steps ran. Branch protection/ruleset readback was blocked by GitHub API permissions (403); protection is therefore UNKNOWN, not enabled or disabled by this check. PR #79 remains open and draft, with no submitted reviews or inline review threads. Maintain production HOLD until exact-head CI succeeds with retained logs/artifacts, independent review, trusted authorization, staging acceptance, rollback readiness, and release approval are evidenced.

## 13. Review checklist
- [ ] Scope and project boundary explicit.
- [ ] Owner, reviewer, and permission valid.
- [ ] Source and claim boundary recorded.
- [ ] Factors and relationships sufficiently complete.
- [ ] KPI baseline and target defined.
- [ ] Test plan and acceptance criteria exist.
- [ ] Exact commit SHA captured.
- [ ] Independent review completed where required.
- [ ] Results and artifacts linked.
- [ ] Decision recorded: adopt / revise / reject / hold.
- [ ] Rollback and next learning action recorded.
