# QQQ V6 Drift Contract — implementation slice 1

**Version:** 0.1.0 (pre-release)  
**Scope:** result-contract validation and deterministic 48-check set aggregation  
**Status:** implemented in this branch; CI and independent review pending

This slice does **not** implement the 48 domain detectors. It implements the shared result contract and fail-closed aggregation gate so later detectors can produce comparable, versioned outputs.

## Files
- `schemas/qqq-v6-drift-result.v1.schema.json` — JSON Schema contract.
- `src/qqq-v6-drift-contract.mjs` — dependency-free validator, 48-ID registry and set evaluator.
- `test/qqq-v6-drift-contract.test.mjs` — deterministic regression fixtures.

## Decision semantics
- Missing, duplicate, malformed, FAIL or NOT_RUN checks => `HOLD`.
- Any WARN with otherwise complete valid results => `REVIEW_REQUIRED`.
- 48 valid PASS results => `READY_FOR_INDEPENDENT_REVIEW` only.
- `releaseAuthorized` is always false: software validation cannot grant authority or approve production.

## Known limitations
- This is a contract gate, not a live drift detector.
- Evidence references are identifiers/URIs; this module does not fetch or authenticate evidence.
- Owner/reviewer strings are metadata, not proof of identity or independence.
- No production, staging, security or recovery claim is made.

## Verification required
Run `node --test` on the exact candidate commit and preserve the run URL, job logs and test summary. A passing local fixture suite is not independent review or operational acceptance.
