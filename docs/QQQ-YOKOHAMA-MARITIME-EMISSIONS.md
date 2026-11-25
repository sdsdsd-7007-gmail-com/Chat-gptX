# QQQ Yokohama Maritime Remote-Emissions Engineering

**Version:** 1.0.0  
**Status:** Reference implementation; not operationally validated  
**Scope:** Port of Yokohama, Japan

## Purpose

Associate remote observations with candidate vessels, interpret validated physical measurements, assess financial/compliance scenarios, and monitor algorithm drift. Remote sensing is supporting evidence, not by itself a statutory emissions measurement or compliance verdict.

## SUB-SAT-PROB

Bayesian association uses normalized prior-weighted, calibrated joint likelihoods:

P(V_i | O) = prior_i * jointLikelihood_i / sum_j(prior_j * jointLikelihood_j)

The joint likelihood must be calibrated on representative labeled data. Do not multiply correlated feature likelihoods under an independence assumption. Poor sensor/weather reliability blocks attribution. Multiple plausible vessels require review.

## SUB-ENG-SIG

Operational mode probabilities are normalized by the caller and must sum to one. Emission estimates are withheld unless a validated reference measurement and calibration record exist. Uncertainty is propagated as abs(scale) * standardUncertainty. Satellite imagery alone cannot produce a verified emissions rate.

## SUB-FIN-RISK

Expected loss = sum(probability_s * loss_s). Scenario probabilities must sum to one. Legal jurisdiction and effective dates must be confirmed before compliance-related decision support. Outputs are not credit decisions, legal advice, or statutory verdicts.

## SUB-ALGO-SYNC

Population Stability Index (PSI) compares reference and current bucket distributions. Initial thresholds: below 0.10 stable; 0.10 to below 0.25 warning; 0.25 or higher critical. Performance degradation thresholds: 5% warning, 10% critical. These are provisional and must be calibrated to historical data, sample size, and operating context.

## QQQ decision gate

A combined result is eligible for human review only when identity, calibrated engineering evidence, legal/financial gates, and model-quality gates are satisfied. Missing evidence or conflicts produce REVIEW_REQUIRED. No automatic compliance verdict, financing decision, model deployment, or production release is permitted.

## Data contracts and audit

Use versioned JSON envelopes. Integrators must validate ingress and egress, reject unknown schema versions, and preserve UTC timestamps, source IDs, source hashes, observation IDs, vessel identifiers, model versions, calibration IDs, and reviewer decisions. Preserve raw observations and transformation lineage under applicable privacy and retention controls.

## Validation

Run: node --test test/maritime-engines.test.mjs

These tests validate deterministic module behavior only. They do not validate satellite data, calibration quality, real-world accuracy, legal compliance, or operational readiness.

## Release gates

1. Schema validation and unit tests pass on the exact commit.
2. Labeled Yokohama observations and ground-truth vessel tracks are available under appropriate permissions.
3. Calibration and uncertainty coverage are independently evaluated.
4. Performance is stratified by weather, vessel class, operating mode, and sensor.
5. Legal applicability and reporting scope are reviewed by qualified personnel.
6. Security, privacy, retention, and audit controls are approved.
7. Operational owner signs off on pilot scope and rollback.
