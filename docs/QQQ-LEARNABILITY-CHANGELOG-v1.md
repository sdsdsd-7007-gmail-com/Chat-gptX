# QQQ Learnability Engine — Change Log

**Document ID:** QQQ-LEARN-CHANGELOG-001  
**Current design bundle:** 1.1.1-draft  
**Parent component:** QQQ-LEARNING  
**Release posture:** local implementation evidence only; hosted CI unverified; learner pilot not run.

## v1.1.1-draft — 2026-11-13

### Patch update
- Bumped deterministic assessor engine version from 1.0.0 to 1.0.1.
- Enforced the mode/subject-reference invariant: synthetic fixtures must use `synthetic:` references and real-pilot records must use `anon:` references.
- Replaced the example schema identifier with the stable `urn:qqq:schema:learnability-cycle:v1` identifier and mirrored the mode/reference rule in JSON Schema conditionals.
- Added two negative regression tests for mismatched mode/reference types.
- Pinned the synthetic fixture to assessor engine version 1.0.1.

## v1.1.0-draft — 2026-11-13

### Added
- Versioned competency map with six assessable capabilities and six observable learning behaviours.
- Pilot curriculum with baseline, explanation, retrieval, guided practice, spaced retrieval, delayed assessment and novel transfer.
- Ten-item baseline instrument, alternate-form requirement and novel transfer case.
- Behavioural assessment rubric with critical non-compensable misconceptions and independent scoring reliability requirements.
- Source pack covering a 2026 classroom meta-analysis, IES/WWC practice guide, a 2025 randomized study on AI-assisted retention and a 2026 prospective AI-supported retrieval tutorial evaluation.
- JSON Schema Draft 2020-12 record contract for version-pinned learnability cycles.
- Deterministic learning KPI assessor and JSON stdin CLI.
- Test fixture clearly marked synthetic; it cannot satisfy learner milestones.

### Implemented metrics and gates
- Baseline and immediate scores; learning gain in percentage points.
- Competency mastery rate.
- Delayed assessment score and retention change, with interval.
- Novel transfer success and counts.
- Feedback uptake.
- Brier score for confidence calibration (lower is better).
- Recurrent error rate.
- Evidence coverage.
- Time to demonstrated competence.
- Strict rejection of malformed records, unknown fields, direct identifiers, missing or invalid semantic versions, unregistered evidence references, duplicate IDs, unachievable score denominators and non-novel transfer records.
- Real-pilot review readiness requires delayed assessment, at least one novel transfer task, registered evidence and evidence references for all assessed claims.
- Every result remains non-authorizing: `approvalStatus=NOT_GRANTED`, `promotionEligible=false`.

### Verification evidence
- Local Node.js 22.16.0 test run: **21 passed / 0 failed**; JSON Schema Draft 2020-12 meta-validation and fixture validation passed; mode/reference mismatch validation passed.
- Synthetic demo CLI output: `DEMO_ONLY`; not learner evidence.
- GitHub run #1005 on earlier PR #44 commit `38a5736b37d529e3b8e760ad2c8c77befb0c0fbe` failed before steps were reported; subsequent code and test commits require a fresh exact-head run.
- GitHub Actions run #1029 on the exact head: both Ubuntu matrix jobs concluded failure before steps were reported. The single bounded retry also returned failure with no steps; job-log retrieval returned BlobNotFound. No test assertions were observable. Hosted CI remains UNVERIFIED / INCONCLUSIVE. **Hosted CI remains UNVERIFIED / INCONCLUSIVE**; this is not a test assertion failure and not a pass.
- Independent rubric scoring reliability review: PENDING.
- Real learner baseline, immediate test, delayed test and transfer test: NOT RUN.
- Adoption and production release: NOT APPROVED / HOLD.

## v1.0.0 — 2026-11-13

- Initial QQQ Mindset, Learnability & Development specification.
- Defined strategic/conceptual/tactical integration, KPI dictionary, evidence governance, versioning and M0–M6 gates.
- Design-only; no runtime or learner pilot claimed.

## Versioning policy

- **MAJOR:** incompatible changes to schema meaning, status semantics, KPI formula, competency identity or milestone acceptance.
- **MINOR:** additive fields, competencies, KPIs, source records, assessment variants or learning units.
- **PATCH:** non-semantic corrections that preserve formulae, field meaning and acceptance gates.

Assessor engine version is now 1.0.1. Assessor engine version is 1.0.1. The following versions must be captured separately in each cycle record:
`competencyMap`, `sourcePack`, `curriculum`, `rubric`, `assessment`, `engine`.

A score must not be compared directly across materially changed rubrics or assessment forms without an explicit equivalence/recalibration decision.
