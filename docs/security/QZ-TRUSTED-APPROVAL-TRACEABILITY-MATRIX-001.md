# QZ Trusted Approval — Traceability Matrix 001

**Status:** TRACEABILITY DESIGN — NOT EXECUTED OR INDEPENDENTLY REVIEWED  
**Date:** 2026-11-01  
**Release posture:** Production HOLD

## 1. Purpose

Connect each documented threat to its defensive test case, implementation work package and any relevant existing baseline acceptance test. This matrix is a planning and coverage aid. A link between records does not prove that implementation exists or that a test has run.

## 2. Threat-to-test-to-work-package mapping

| Threat | Defensive test | Backlog work package(s) | Existing baseline QZ-AT mapping | Coverage note |
|---|---|---|---|---|
| TM-01 Caller-forged reviewer identity | QZ-TA-T01 | AP-02, AP-03, AP-04, AP-05 | QZ-AT-012 | Baseline identity test needs explicit forged-claim negative case |
| TM-02 Self-approval / alias identity | QZ-TA-T02 | AP-02, AP-03 | QZ-AT-012 | Add same-subject and alias-account assertions |
| TM-03 Approval replay / concurrency | QZ-TA-T03 | AP-04, AP-06, AP-07 | QZ-AT-015, QZ-AT-017 | Add concurrent duplicate-consumption test |
| TM-04 Scope / environment confusion | QZ-TA-T04 | AP-03, AP-04, AP-07 | QZ-AT-013, QZ-AT-016 | Explicitly test wrong environment, resource and action |
| TM-05 Proposal/evidence mutation | QZ-TA-T05 | AP-04, AP-05, AP-07 | QZ-AT-005, QZ-AT-011 | Bind evidence provenance/content SHA-256 and immutable version, signed ingestion provenance and freshness policy, canonical proposal digest under QZ-JCS-001 v1.0, parser-agreement negative case, repository ID, source commit SHA and build-artifact digest |
| TM-06 Expired or revoked authority | QZ-TA-T06 | AP-02, AP-03, AP-04, AP-06 | QZ-AT-014 | Test role revocation at decision time, not only assertion expiry |
| TM-07 Stale configuration / lost update | QZ-TA-T07 | AP-04, AP-07 | QZ-AT-017, QZ-AT-018 | Require atomic base-version comparison |
| TM-08 Dependency outage / fail-open | QZ-TA-T08 | AP-05, AP-06, AP-08, AP-09 | QZ-AT-019, QZ-AT-020 | Exercise each dependency independently; verify no mutation |
| TM-09 Signing-key compromise / downgrade | QZ-TA-T09 | AP-04, AP-05 | No direct baseline case identified | Add approval-specific invalid-key, revoked-key and algorithm-policy cases |
| TM-10 Audit leakage / excess personal data | QZ-TA-T10 | AP-08 | QZ-AT-008, QZ-AT-018 | Add synthetic canary scan and redaction verification |
| TM-11 Partial mutation / audit inconsistency | QZ-TA-T11 | AP-06, AP-07, AP-08, AP-09 | QZ-AT-017, QZ-AT-018, QZ-AT-021, QZ-AT-022 | Add crash/fault injection at transaction boundaries |
| TM-12 Staging-to-production crossing | QZ-TA-T12 | AP-03, AP-04, AP-07, AP-12 | QZ-AT-001, QZ-AT-013, QZ-AT-023, QZ-AT-024 | Explicit environment audience separation is additional coverage |
| TM-13 Resource exhaustion / unsafe retries | QZ-TA-T13 | AP-03, AP-09 | No direct baseline case identified | Define approved bounded load profile before execution |
| TM-14 Unsafe evidence reference | QZ-TA-T14 | AP-04, AP-07, AP-08 | QZ-AT-005, QZ-AT-009 | Add malformed/unregistered reference rejection; no arbitrary fetch |

## 3. Work-package dependency gates

| Gate | Required work | Entry condition | Exit evidence |
|---|---|---|---|
| G1 — Design assurance | AP-01 | Threat model and boundary design drafted | Independent review and disposition |
| G2 — Identity and policy | AP-02, AP-03 | G1 findings dispositioned | Trusted issuer, authorization policy and negative tests |
| G3 — Assertion and cryptography | AP-04, AP-05 | G2 architecture decisions approved | Reviewed assertion schema, maintained crypto library and key tests |
| G4 — State and mutation | AP-06, AP-07 | G3 contracts fixed | Atomic replay and mutation tests; no partial writes |
| G5 — Audit and resilience | AP-08, AP-09 | Mutation and identity boundaries implemented in isolated build | Durable audit, redaction, outage and recovery evidence |
| G6 — Independent assurance | AP-10 | Exact source/build and test evidence available | Independent findings and dispositions |
| G7 — Staging acceptance | AP-11 | Authorized isolated staging environment, owner and witness assigned | Completed baseline and approval-specific test records |
| G8 — Release decision | AP-12 | All critical findings closed; exact-head CI and staging evidence reviewed | Separate authorized release decision and rollback evidence |

## 4. Coverage gaps to close before claiming adequate coverage

1. Add dedicated tests for signing-key revocation, algorithm allowlisting and key rotation.
2. Add explicit identity alias/self-approval tests.
3. Add concurrent replay and concurrent configuration-update tests.
4. Add crash/fault injection at the mutation/audit/replay transaction boundary.
5. Add cross-environment audience and resource/action binding tests.
6. Add synthetic log-canary scanning and evidence-reference validation.
7. Define a safe, bounded synthetic load profile and expected rate-limit behavior.
8. Have the independent reviewer confirm that baseline tests and approval-specific cases cover the final implementation and threat model.

## 5. Current evidence state

- Threats mapped: 14/14.
- Defensive test designs mapped: 14/14.
- Backlog packages referenced: 12/12.
- Existing baseline suite in this branch snapshot: 24 cases, QZ-AT-001 through QZ-AT-024, all present in `docs/evidence/QZ-AT-EXECUTION-RECORD-001.csv` and currently NOT RUN. QZ-AT-024 is `Deployment-specific tenant identity, pooler isolation and audit immutability`; its mapped coverage includes tenant isolation and audit immutability. Do not describe QZ-AT-024 as undefined.
- Approval-specific test designs: QZ-TA-T01 through QZ-TA-T14 (14/14 defined); executed: 0/14.
- Combined AP-11 inventory: 38 unique required IDs (24 baseline + 14 approval-specific); no case may be silently omitted.
- Independent review: NOT PERFORMED.
- Staging environment: NOT VERIFIED.
- Production: HOLD / NOT APPROVED.

## 6. Change and safety record

This matrix was derived from the current threat model, test plan, implementation backlog and baseline CSV tracker. Existing baseline mappings are candidate coverage relationships; the noted additional assertions are not yet in the baseline tracker. No code, test, workflow, environment, credential or deployment state was changed.
