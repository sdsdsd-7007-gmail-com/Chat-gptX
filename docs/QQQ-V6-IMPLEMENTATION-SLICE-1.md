# QQQ V6 Drift Contract — implementation slice 1

**Version:** 0.2.0 (pre-release)  
**Scope:** result-contract validation and deterministic 48-check set aggregation  
**Status:** implementation hardening proposed; exact-head CI and independent review pending

This slice implements the shared result contract and fail-closed aggregation gate so later detectors can produce comparable, versioned outputs. It does **not** implement the 48 domain detectors.

## Files
- `schemas/qqq-v6-drift-result.v1.schema.json` — JSON Schema contract.
- `src/qqq-v6-drift-contract.mjs` — dependency-free validator, 48-ID registry and coherent-set evaluator.
- `test/qqq-v6-drift-contract.test.mjs` — deterministic regression fixtures.
- `src/qqq-v6-kpi-contract.mjs` — semantic KPI measurement validator.
- `test/qqq-v6-kpi-contract.test.mjs` — KPI semantic regression fixtures.
- `test/qqq-v6-evidence-pipeline.integration.test.mjs` — exact-head integration between drift and KPI evidence.

## Drift evidence coherence gate
A set can become `READY_FOR_INDEPENDENT_REVIEW` only when all 48 checks:
- are unique, valid and complete;
- have distinct owner and reviewer identities;
- contain no CRITICAL-severity result, even if its status is PASS;
- share exactly one `run_id`;
- share exactly one `commit_sha`, matching the caller-supplied `expectedCommitSha`;
- have valid timestamps within a 15-minute collection window;
- are no older than 24 hours and no more than 5 minutes in the future.

The expected candidate SHA is mandatory. Missing or mixed provenance, stale evidence, malformed records, duplicates, missing checks, shared owner/reviewer identities, CRITICAL severity, FAIL or NOT_RUN all result in `HOLD`. WARN results route to `REVIEW_REQUIRED`. The evaluator always returns `releaseAuthorized: false`.

The 15-minute spread, 24-hour age and 5-minute future-skew defaults are policy defaults, not universal truths. Callers may override them explicitly for a documented test or operating context.

## KPI semantic validation
JSON Schema validates structure; `validateKpiRecord` adds semantic checks for real UTC period boundaries, period ordering, distinct owner/reviewer identities, positive denominator, sample size and the arithmetic relationship `actual = numerator / denominator` for MEASURED/VERIFIED records. A measured/verified record must also supply `expectedCommitSha`, and its SHA must match. The arithmetic tolerance must be a finite, non-negative number. Signed numerators remain allowed because some KPI definitions legitimately measure deltas; the versioned KPI definition registry must specify metric meaning.

Evidence/source strings are references, not cryptographic proof. The validator does not fetch, authenticate, or independently verify those artifacts or user identities.

## Decision semantics
- Missing, duplicate, malformed, incoherent, stale, shared owner/reviewer identities, CRITICAL severity, FAIL or NOT_RUN checks => `HOLD`.
- Any WARN with otherwise complete coherent results => `REVIEW_REQUIRED`.
- 48 valid PASS results => `READY_FOR_INDEPENDENT_REVIEW` only.
- Software validation never grants release authority or production approval.

## Verification required
Run `node --test` on the exact candidate commit under Node.js 24 and preserve the run URL, job logs and test summary. A local pass does not prove GitHub-hosted CI, independent review, staging acceptance, security review, recovery readiness or operational approval.
