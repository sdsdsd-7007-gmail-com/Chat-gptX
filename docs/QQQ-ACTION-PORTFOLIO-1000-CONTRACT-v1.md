# QQQ Action Portfolio — Registry and Validation Contract v1.0

**Parent:** QQQ-ACT-04  
**Status:** proposed registry contract; no action is approved by inclusion  
**Target count:** exactly 1,000 proposed candidates

## Portfolio allocation

| Portfolio ID | Name | Candidate count |
|---|---|---:|
| A01 | Intelligence and discovery | 100 |
| A02 | Data quality and integrity | 100 |
| A03 | Factor and element optimization | 100 |
| A04 | Relationship optimization | 100 |
| A05 | Research and innovation | 100 |
| A06 | Strategic development | 100 |
| A07 | Operational excellence | 100 |
| A08 | Risk and resilience | 100 |
| A09 | Country development | 100 |
| A10 | Governance and sustainability | 100 |
| **Total** | | **1,000** |

## Orthogonal factor-family crosswalk

- 960 domain-specific candidate actions map to the 24 canonical factor families.
- Each factor family has 40 candidate actions across the portfolio taxonomy.
- 40 additional candidates are cross-domain governance and integration controls.
- Portfolio allocation and factor-family mapping are separate dimensions. A candidate may have one primary portfolio and multiple relevant factor-family tags, but the 960/40 accounting must use a single canonical allocation field to avoid double counting.

## Required fields

| Field | Required | Meaning |
|---|---|---|
| action_id | Yes | Stable unique identifier |
| portfolio_id | Yes | A01–A10 |
| allocation_class | Yes | FACTOR_DOMAIN or CROSS_DOMAIN_CONTROL |
| factor_family_ids | Conditional | Canonical factor-family references |
| title / objective | Yes | Concise action and intended outcome |
| strategic_objective_id | Yes | Trace to approved strategic objective |
| evidence_refs | Yes | Source and finding references |
| assumptions / uncertainty | Yes | Explicit unknowns and confidence basis |
| impact / effort / cost | Yes | Estimates with units and basis |
| risk / reversibility | Yes | Risk class, affected parties and recovery |
| dependencies | Yes | Required upstream components |
| owner_role / reviewer_role | Yes | Accountable roles, not invented identities |
| permission_level | Yes | A0–A4 |
| target_environment | Yes | Research, sandbox, staging or production |
| acceptance_criteria | Yes | Observable pass/fail conditions |
| stop_conditions / rollback | Yes | Explicit stop and recovery behavior |
| version / status | Yes | Versioned lifecycle state |
| outcome_evidence | After execution | Measured result linked to baseline |

## Validation rules

1. Exactly 1,000 unique action IDs in the approved initial candidate snapshot.
2. Exactly 100 candidates assigned to each portfolio A01–A10.
3. Exactly 960 records with allocation_class=FACTOR_DOMAIN and exactly 40 with allocation_class=CROSS_DOMAIN_CONTROL.
4. The 960 factor-domain records must be assigned to 24 canonical factor families with exactly 40 primary allocations per family.
5. No duplicate action IDs; detect semantic duplicates and record reviewed merge decisions.
6. Every action traces to an objective, owner role, evidence, risk assessment and acceptance criteria.
7. Proposed candidates default to NOT_APPROVED / NOT_SCHEDULED / NOT_EXECUTED.
8. An approval is action-, version-, target- and environment-specific; material changes invalidate prior approval.
9. No A4 action is self-approved. Independent review and designated human authorization are required.
10. Candidate count, approved count, scheduled count and executed count are reported separately.

## Priority assessment

Use normalized, evidence-backed components for expected value, evidence strength, feasibility, risk/reversibility, strategic alignment and learning value. Hard constraints for safety, law, privacy, security and authorization are pass/fail gates and cannot be overridden by a weighted score. Unknown inputs remain UNKNOWN rather than receiving fabricated numbers.

## Required dashboard measures

Candidate inventory, duplicates, portfolio distribution, factor-family coverage, evidence completeness, approval queue, blocked actions, execution status, failed tests, rollback events, realized outcomes and last verification timestamp.
