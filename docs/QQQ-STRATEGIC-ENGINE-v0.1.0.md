# QQQ Strategic Intelligence Engine v0.1.0

Status: prototype module; recommendation-only, no execution authority.

## Operating cycle
SCAN → ANALYZE → SCENARIO → CHOOSE → PLAN → ALIGN → EXECUTE (separately authorized) → MEASURE → REVIEW → CORRECT → ADAPT.

This release supports deterministic option scoring and a simple risk register. It does not crawl sources, forecast, approve budgets, allocate resources or execute work.

## Specialized modules
| Module | Responsibility | Evidence |
|---|---|---|
| SCAN | Frame decision, scope and stakeholders | Scope, date, owner, source register |
| ANALYZE | Compare constraints, capability and baseline | Data quality, assumptions, SWOT/PESTEL inputs |
| SCENARIO | Record plausible future conditions | Drivers, horizon, uncertainty and rationale |
| CHOOSE | Rank options against weighted criteria | Rubric, weights, evidence and conflicts |
| RISK | Assess likelihood × impact and mitigation | Owner, mitigation and review date |
| PLAN | Convert selected option into milestones | Deliverable, owner, dependency, acceptance test |
| MEASURE | Track delivery, outcomes, risks and budget | Source, period, target and data quality |
| REVIEW | Reassess assumptions and decision validity | Reviewer, decision log and change rationale |

## Decision model
Each criterion has a unique id, weight greater than zero and at most 100, and direction benefit or cost. Each option provides a 0–100 score for every criterion. Cost scores are inverted before weighted aggregation. A 0–100 risk score reduces the aggregate by up to 50%.

A recommendation is withheld unless every evidence record is marked verified. Even then the result is review-required and executionAuthorized is always false. Scores and weights are human inputs, not objective truth.

## Risk model
Likelihood and impact use 1–5 scales. Their product is 1–25: 1–4 low, 5–9 moderate, 10–15 high, 16–25 critical. This is a prioritization convention, not a calibrated probability model. Track residual risk and next review date separately.

## Strategy KPIs
- Milestone completion = completed / due × 100
- Outcome achievement = achieved / planned × 100
- Risk mitigation coverage = mitigated / identified × 100
- Evidence review coverage = evidence-backed decisions / reviewed decisions × 100
- Budget utilization = used / approved × 100
- Budget variance = approved − used

Zero denominators return null. Pair each KPI with period, scope, owner, source, target and data-quality status.

## Strategic quality gates
1. No recommendation without verified evidence records.
2. No score without a documented rubric and rationale.
3. Consider stakeholders, equity, legal constraints, safety and reversibility.
4. No execution from the scoring module.
5. No production promotion without tests, security review, rollback and accountable owner approval.
6. Reopen a decision when material assumptions change.

## Learning loop
After review record expected outcome, observed outcome, variance, root cause, what changed and the next test. Distinguish model, data, execution and assumption errors. Preserve earlier decision versions.
