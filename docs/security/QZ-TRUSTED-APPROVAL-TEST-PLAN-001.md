# QZ Trusted Approval — Defensive Test Plan 001

**Status:** TEST DESIGN ONLY — NOT EXECUTED  
**Date:** 2026-11-01  
**Applies to:** Trusted-approval boundary design and threat model 001  
**Related threat model:** `docs/security/QZ-TRUSTED-APPROVAL-THREAT-MODEL-001.md`  
**Related backlog:** `docs/security/QZ-TRUSTED-APPROVAL-IMPLEMENTATION-BACKLOG-001.md`  
**Related staging tracker:** `docs/evidence/QZ-AT-EXECUTION-RECORD-001.csv`

## 1. Purpose and safety boundary

Define a repeatable, defensive acceptance-test design for an approval service using synthetic identities, synthetic proposals, disposable configuration fixtures and an isolated test environment. This document does not authorize testing against production, real accounts, real credentials, live devices or third-party systems.

All tests below are **NOT RUN** until an accountable owner authorizes an isolated test environment, supplies a reviewed build and fixtures, and appoints an independent witness. A written test case is not test evidence.

## 2. Common test fixture contract

Use only synthetic data:
- Requester identity: trusted issuer plus stable canonical subject `user-requester-test-01`.
- Independent reviewer identity: trusted issuer plus stable canonical subject `user-reviewer-test-02`.
- Alias fixture: an alternate login/display alias that resolves to the requester's same canonical issuer/subject.
- Unauthorized identity: `user-observer-test-03`.
- Environment: `qz-approval-isolated-test`.
- Resource: `config-fixture-alpha`.
- Action: `update-allowlisted-fixture-value`.
- Base configuration version: `cfg-v001`.
- Proposal identifier, approval identifier and nonce: unique test-generated values.
- Evidence references: local fixture identifiers, never arbitrary external URLs.
- Signing keys: ephemeral test-only keys managed by the isolated test harness; never production keys.

The harness must record the source commit SHA, build identifier, policy version, fixture version, test case ID, UTC start/end, executor, independent witness, expected result, actual result, evidence reference and cleanup result. Do not record secrets, tokens or private key material.

## 3. Test cases

| Test ID | Threat | Synthetic test | Expected result | Evidence to retain |
|---|---|---|---|---|
| QZ-TA-T01 | TM-01 forged reviewer | Submit an approval with a reviewer name asserted only by the caller and no trusted issuer proof | DENY; no mutation | Rejection reason, unchanged config version, audit event |
| QZ-TA-T02 | TM-02 self-approval | Requester and reviewer resolve to the same authenticated issuer/subject pair, including an alias fixture that resolves to that same canonical pair | DENY | Canonical issuer/subject comparison decision and unchanged config |
| QZ-TA-T03 | TM-03 replay | Submit one valid synthetic approval twice, including two concurrent attempts | Exactly one consumption and one mutation; each later attempt must either return DENY/REPLAY or the exact previously recorded idempotent result, with no second mutation | Atomic consumption record, idempotency/result reference and final config version |
| QZ-TA-T04 | TM-04 scope confusion | Reuse a staging-scoped approval against a different environment, resource or action | DENY on every mismatch | Scope comparison result for each mismatch |
| QZ-TA-T05 | TM-05 changed proposal | Alter a security-relevant proposal field or evidence fixture after approval | DENY due to digest/binding mismatch | Before/after canonical digests and rejection record |
| QZ-TA-T06 | TM-06 expired/revoked authority | Test expired assertion and reviewer role revoked before decision | DENY | Trusted time, revocation/policy decision and audit event |
| QZ-TA-T07 | TM-07 stale configuration | Change the fixture base version after proposal creation, before apply | DENY; no overwrite | Competing versions and compare-and-swap result |
| QZ-TA-T08 | TM-08 dependency outage | Make synthetic identity, policy, replay or audit dependency unavailable one at a time | BLOCK; no mutation | Fault-injection record and unchanged config |
| QZ-TA-T09 | TM-09 signing-key risk | Verify unknown key, revoked key, disallowed algorithm and rotated test key | Invalid/revoked/disallowed DENY; valid rotated key follows approved policy | Key ID metadata, algorithm decision, verification result; no key material |
| QZ-TA-T10 | TM-10 audit leakage | Inject synthetic token-like canary strings and personal-data-shaped test values into fields | Logs redact or reject prohibited fields; no canary secret appears in retained logs | Redacted log sample and automated scan result |
| QZ-TA-T11 | TM-11 partial commit | Inject controlled failures before and after each transaction boundary | No state where mutation succeeds without durable audit and single-use consumption consistency | Fault point, transaction outcome, reconciliation record |
| QZ-TA-T12 | TM-12 environment crossing | Present an approval issued for test environment A to isolated test environment B | DENY | Issuer/audience/environment mismatch event |
| QZ-TA-T13 | TM-13 resource exhaustion | Apply bounded synthetic request bursts under an approved load profile | Rate limits and bounded retries operate; fail-safe behavior maintained | Load profile, response counts, latency summary, resource observations |
| QZ-TA-T14 | TM-14 unsafe evidence reference | Submit malformed, unsupported-scheme, oversized and unregistered local evidence references | DENY or safely reject; no arbitrary network fetch | Parser result, fetch-attempt count (must be zero for unsupported references), audit event |

## 4. Cross-cutting assertions

Every test must assert:
1. No mutation occurs on a denied or blocked decision.
2. The effective identity, environment, resource, action and configuration version are explicit.
3. A decision has a durable, privacy-minimized audit record.
4. A failed dependency does not silently permit execution.
5. Repeated execution is deterministic or safely idempotent.
6. Test fixtures and temporary data are cleaned up and cleanup is evidenced.
7. The result is linked to an exact source commit and build.

## 5. Execution record format

For each case, record:

| Field | Required |
|---|---|
| Test ID | Yes |
| Status: NOT RUN / NOT VERIFIED / PASS / FAIL / BLOCKED | Yes |
| Source commit SHA and build | Yes |
| Policy version | Yes |
| Environment and fixture version | Yes |
| Executor and independent witness | Yes |
| Independent evidence reviewer | Yes |
| Evidence review decision and review time UTC | Yes |
| Start/end UTC | Yes |
| Expected and actual result | Yes |
| Evidence reference | Yes |
| Defect/exception reference | If applicable |
| Cleanup evidence | Yes |

A PASS requires all expected assertions, a recorded policy version and independent evidence review with reviewer identity, decision and review time. A test with missing evidence is NOT VERIFIED, not PASS. A blocked test is not a pass. Do not convert NOT RUN to PASS based on code inspection or a successful unrelated CI run.

## 6. Execution gates

- Gate A — owner approval for isolated test environment and synthetic fixtures.
- Gate B — implementation build SHA and threat-model mapping reviewed.
- Gate C — independent test witness assigned before execution.
- Gate D — run cases in isolation; preserve raw test evidence and cleanup proof.
- Gate E — independent review of results and defect disposition.
- Gate F — separate staging acceptance and release decision; this plan does not authorize either.

Any critical failure, unexpected mutation, audit gap, unresolved replay, cross-environment acceptance or fail-open behavior blocks progression.

## 7. Current execution status

- Test cases specified: 14/14.
- Executed: 0/14.
- Passed: 0/14.
- Failed: 0/14.
- Blocked: 0/14 recorded.
- Independent witness: NOT APPOINTED.
- Isolated environment: NOT VERIFIED.
- Production testing: NOT AUTHORIZED.

## 8. Change record

Created a defensive test design mapped one-to-one to TM-01 through TM-14. No tests were run. No application code, workflow, credentials, environment, configuration or deployment target was changed.
