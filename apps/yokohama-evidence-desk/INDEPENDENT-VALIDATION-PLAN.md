# Yokohama Evidence Desk — Independent Validation Plan

**Prototype:** 0.1.1  
**Status:** HOLD — NOT APPROVED FOR PRODUCTION  
**Applies to:** PR #77 and any successor release  
**Purpose:** Define evidence required before the tool may be used beyond controlled prototype testing.

This document is a plan and acceptance checklist. It is not proof that independent review, data validation, calibration, legal review, or production testing has occurred.

## 1. Independence and reviewer requirements

The following reviews must be completed by named, qualified people who did not implement the evaluated component. Each review must identify the reviewer, qualifications/role, organization, date, exact commit SHA, evidence examined, findings, conflicts of interest, and explicit decision.

| Review | Minimum competence | Required output |
|---|---|---|
| Software / browser QA | Browser automation, web security, test engineering | Test report against exact release SHA; browser/OS/version; actual downloaded-file inspection; defects and retest evidence |
| Maritime engineering / metrology | Emissions measurement, instrumentation, uncertainty analysis | Measurement-chain review; units and method validation; traceability and uncertainty report |
| Vessel linkage / data science | AIS/satellite matching, geospatial-temporal analysis, probabilistic modelling | Label protocol, leakage assessment, held-out evaluation, probability calibration report |
| Environmental / legal | Qualified counsel or competent compliance specialist for each applicable jurisdiction | Jurisdiction and rule-scope memorandum; limitations and escalation criteria |
| Model risk / governance | Independent model validation and risk controls | Threshold rationale, drift policy, monitoring and rollback approval |

No person should approve a component they authored or supplied the sole evidence for. A review request in GitHub is not an approval; an approval without a documented evidence report is insufficient.

## 2. Data admissibility and provenance

Before any dataset is used for training, calibration, validation, or a compliance-related assessment, record:

- Dataset identifier, owner/custodian, source, collection method, licence/authorization, permitted purpose, and retention restrictions.
- Source object IDs, acquisition timestamps in UTC, timezone provenance, geospatial reference system, spatial resolution, temporal resolution, and known gaps.
- Sensor/instrument identity, calibration certificate and validity period, maintenance state, processing pipeline/version, quality flags, and uncertainty metadata where relevant.
- Immutable raw-source references and reproducible transformation lineage. Preserve raw observations separately from derived labels and model outputs.
- Label definition, labelling instructions, adjudication process, reviewer identities, disagreement rate, and treatment of unknown/ambiguous cases.
- Vessel identity ground truth source and temporal validity. Do not label a vessel match solely from the model prediction being evaluated.
- Weather and sensor-quality measurements, missingness, outlier treatment, and evidence for any imputation.

Do not upload confidential, personal, commercially restricted, or third-party data without documented authorization and appropriate access controls.

## 3. Linkage model validation

Candidate scores must remain labelled as scores unless and until a probability interpretation is empirically justified.

Required evaluation on an authorized, representative, independently labelled holdout set:

1. Define the unit of evaluation and the positive, negative, and ambiguous classes before testing.
2. Split data to prevent leakage across vessel identity, voyage, time window, sensor pass, and related duplicate observations. Keep the final test set untouched during development and threshold selection.
3. Report class prevalence, coverage, missingness, confusion matrix, precision, recall, F1, false-match rate, missed-match rate, and precision-recall performance. Provide confidence intervals and subgroup results for relevant operating conditions.
4. If outputs are represented as probabilities, evaluate calibration using reliability diagrams and proper scoring rules such as Brier score and log loss. Document the calibration method, fitting split, version, and calibration sample size.
5. Evaluate weather/sensor reliability gates and candidate-score separation against ground truth. A threshold is not accepted solely because it looks reasonable or produces a preferred outcome.
6. Test distribution shift and out-of-domain conditions. Unknown or low-quality observations must fail closed to unresolved/human review.

Acceptance requires an independent reviewer to reproduce the metrics and sign the report for the exact dataset, code, and model versions.

## 4. Engineering measurement and uncertainty

The interface currently checks whether reference fields are present. It does not verify that a certificate, instrument, reference dataset, measurement, or calibration is genuine or valid.

Before a measurement can be treated as technically valid, the engineering reviewer must document:

- Measurement measurand, method, operating conditions, unit, reference standard, instrument and sensor IDs.
- Traceability chain and current calibration certificates, including validity dates and calibration uncertainty.
- Raw measurement evidence, corrections, environmental conditions, quality-control checks, and complete processing steps.
- Uncertainty budget, assumptions, significant sources of uncertainty, units, and propagation method.
- Independent comparison with an accepted reference or intercomparison dataset, including bias and repeatability.
- Limits of inference from remote observations. Do not claim an emissions rate from imagery or indirect signals unless a validated measurement model and reference evidence support that inference.

No verified emissions estimate may be emitted by this prototype. Any engineering value remains review-only until the above evidence is accepted.

## 5. Environmental and legal review

A qualified reviewer must identify the applicable jurisdiction, regulated entity, vessel/activity scope, relevant rule and version, effective date, evidence standard, and competent authority. The reviewer must distinguish operational indicators from legally defined emissions, reporting duties, or violations.

The prototype must not produce an automatic legal conclusion, enforcement action, public allegation, or financing decision. Where legal scope is unresolved, retain a hold and refer the case to qualified counsel or the competent authority.

## 6. Financial-risk calculations

The current expected-impact calculation is illustrative arithmetic: entered scenario probability multiplied by entered impact. It does not validate either input, establish currency or units, estimate realized loss, or make a credit decision.

Before any organizational use, document the source and basis of each input, currency/unit, horizon, scenario design, sensitivity range, uncertainty, responsible analyst, independent review, and separation between forecast, estimated, attributed, and realized amounts. Do not describe calculated expected impact as realized loss.

## 7. Model monitoring and drift

- Record the approved baseline dataset, model/code version, metric definitions, sampling window, and monitoring owner.
- Justify PSI and performance-degradation thresholds empirically; current thresholds are demonstration values, not approved operating limits.
- Test sensitivity to sample size, seasonality, class prevalence, missingness, and changes in sensor/collection methods.
- Define alert ownership, investigation SLA, quarantine conditions, rollback point, and revalidation criteria.
- A drift alert is a review signal, not proof of model failure; a normal signal is not proof of model validity.

## 8. Browser and download acceptance tests

Run on a supported, named browser and operating system using the exact candidate release artifact:

- Load from the documented local deployment method; check layout, keyboard operation, input labels, responsive layout, and browser console.
- Exercise default, valid, invalid, boundary, missing-value, weather-block, unresolved-match, critical-drift, and reference-field cases.
- Change each input after evaluation and verify the old result and export are invalidated.
- Export after evaluation and after changing values. Confirm the actual file is saved with the expected filename and JSON MIME type.
- Read the downloaded bytes from disk; parse JSON; compare every relevant input and computed output with the visible result; verify version and timestamp; confirm no prior/stale values remain.
- Reopen the downloaded JSON using a separate parser and retain the test artifact, checksum, screenshot, and run log.

Blob construction or a download-anchor click is not proof that the operating system saved the file. Record actual file path, byte count, checksum, and parser result.

## 9. Release gates

| Gate | Required evidence | State |
|---|---|---|
| Code and browser regression | Repeatable tests on exact release SHA | Partial — browser harness only |
| Downloaded file | File saved to disk, parsed, compared, checksummed | Pending |
| CI | Successful current-head CI, inspectable job steps/logs | Pending — recent jobs failed before any steps were recorded |
| Data authorization/provenance | Signed dataset register and custody evidence | Pending |
| Linkage validity/calibration | Independent holdout report and calibration evidence | Pending |
| Engineering/metrology | Signed traceability and uncertainty report | Pending |
| Legal/environmental scope | Independent jurisdiction-specific review | Pending |
| Financial/model risk | Independent input, threshold, drift and governance review | Pending |
| Independent sign-off | Named reviewers' reports against exact SHA | Pending |
| Production authorization | Accountable owner, rollback, operational runbook, explicit approval | HOLD |

A gate may be marked PASS only when its evidence is attached or linked, versioned, independently reviewable, and explicitly accepted by the accountable reviewer. No design document, passing unit test, browser harness, or successful CI run by itself constitutes production approval.

## 10. Required evidence record

For every review and test, retain a record with:

- `record_id`, `component`, `test_or_review_type`, `release_sha`, `dataset_version`, `model_version`, `environment`
- `reviewer_id`, `reviewer_role`, `qualification_reference`, `review_date_utc`
- `method`, `inputs`, `expected_result`, `actual_result`, `evidence_links`, `artifact_checksums`
- `findings`, `severity`, `remediation`, `retest_reference`, `decision`, `approval_scope`

Do not store secrets, access tokens, or unnecessary personal data in review evidence.
