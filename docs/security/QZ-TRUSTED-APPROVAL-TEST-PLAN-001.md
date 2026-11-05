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

## 2.1 Canonicalization and evidence-provenance test contract

The proposal and mutation services must both implement `QZ-JCS-001 v1.0` using a maintained RFC 8785 implementation. Tests must reject duplicate keys, invalid UTF-8/Unicode, non-NFC strings, omitted-versus-null normalization, negative zero, unsafe numeric values, non-finite numbers, trailing JSON data and a canonicalization-profile/library mismatch. The test harness must compare the exact canonical UTF-8 bytes and digest produced by both services; disagreement is DENY before approval or mutation.

Evidence provenance must be checked against the trusted ingestion service's signed envelope and a versioned publisher/source allowlist. Freshness must be evaluated at decision time against a versioned maximum-age policy for the source/evidence class using trusted time. Missing policy, stale evidence, a withdrawn source, a future timestamp outside allowed skew or a provenance mismatch is BLOCK; a content hash alone does not establish provenance or freshness.

## 3. Test cases

| Test ID | Threat | Synthetic test | Expected result | Evidence to retain |
|---|---|---|---|---|
| QZ-TA-T01 | TM-01 forged reviewer | Submit an approval with a reviewer name asserted only by the caller and no trusted issuer proof | DENY; no mutation | Rejection reason, unchanged config version, audit event |
| QZ-TA-T02 | TM-02 self-approval | Requester and reviewer resolve to the same authenticated issuer/subject pair, including an alias fixture that resolves to that same canonical pair | DENY | Canonical issuer/subject comparison decision and unchanged config |
| QZ-TA-T03 | TM-03 replay and crash recovery | Submit identical concurrent requests; inject a crash before the acceptance transaction commits, after commit but before response, before A3 starts, and after A3 may have applied but before result recording; also retry once with a different binding | Before-commit crash leaves no consumption/outbox; after-commit retry returns the same durable execution record; A3 executes at most once under the same execution ID; uncertain external outcome becomes RECONCILIATION_REQUIRED and is never blindly reapplied; different binding is DENY | Transaction boundary/fault point, approval consumption, durable execution record, single outbox event, worker lease/fencing token, A3 idempotency key, target lookup/reconciliation and final config version |
| QZ-TA-T04 | TM-04 scope confusion | Reuse a staging-scoped approval against a different environment, resource or action | DENY on every mismatch | Scope comparison result for each mismatch |
| QZ-TA-T05 | TM-05 changed proposal/evidence/build identity | Submit duplicate JSON keys, non-NFC text, omitted-vs-null ambiguity, unsafe numeric forms or a mismatched canonicalization profile; alter evidence bytes/version or provenance; use stale/wrong-provenance evidence; or change repository ID, source commit SHA or build-artifact digest after approval | DENY for parser/canonical-byte/digest or repository/build mismatch; BLOCK for stale, withdrawn, unverified or wrong-provenance evidence; no mutation | Canonical profile ID and byte/digest comparison, duplicate-key/parser rejection, evidence SHA-256/version/provenance/freshness decision, repository/build comparison, unchanged config and audit record |
| QZ-TA-T06 | TM-06 expired/revoked authority | Test expired assertion, reviewer role revoked before decision, and a unique approval ID revoked after issuance but before decision | DENY in every case; no mutation | Trusted time, reviewer-role and approval-ID revocation decisions, unchanged config and audit event |
| QZ-TA-T07 | TM-07 stale configuration | Change the fixture base version after proposal creation, before apply | DENY; no overwrite | Competing versions and compare-and-swap result |
| QZ-TA-T08 | TM-08 dependency/outbox/target outage | Make identity, policy, signing, replay store, execution ledger, outbox, audit or target adapter unavailable one at a time; inject worker crash and lease expiry; restore dependencies and reconcile the same execution ID | BLOCK before acceptance if required dependencies are unavailable; after committed acceptance, resume/reconcile the existing execution record only; no duplicate outbox or mutation; uncertain target outcome becomes RECONCILIATION_REQUIRED | Fault point, transaction state, unchanged/updated config proof, execution/outbox record, lease/fencing evidence, target idempotency/lookup, dependency restoration and recovery reconciliation |
| QZ-TA-T09 | TM-09 signing-key risk | Verify unknown key, revoked key, disallowed algorithm and rotated test key | Invalid/revoked/disallowed DENY; valid rotated key follows approved policy | Key ID metadata, algorithm decision, verification result; no key material |
| QZ-TA-T10 | TM-10 audit leakage | Inject synthetic token-like canary strings and personal-data-shaped test values into fields | Logs redact or reject prohibited fields; no canary secret appears in retained logs | Redacted log sample and automated scan result |
| QZ-TA-T11 | TM-11 partial commit | Inject controlled failures before and after each transaction boundary | No state where mutation succeeds without durable audit and single-use consumption consistency | Fault point, transaction outcome, reconciliation record |
| QZ-TA-T12 | TM-12 environment crossing | Present an approval issued for test environment A to isolated test environment B | DENY | Issuer/audience/environment mismatch event |
| QZ-TA-T13 | TM-13 resource exhaustion | Execute only versioned profile `QZ-TA-LOAD-PROFILE-001 v1.0` in the isolated synthetic environment: 5 requests/second for 5 minutes (maximum 1,500 requests), concurrency ≤10, burst ≤10 requests/second for ≤10 seconds, at most 1 retry/request, p95 latency ≤500 ms and p99 ≤1,000 ms; CPU and memory each <70%, queue depth <100. Any request above the declared burst envelope must be rate-limited; no retry storm or unbounded queue is permitted. | Within-envelope pass: unexpected error rate ≤1%, all latency/resource thresholds met, and no fail-open decision. Out-of-envelope requests are throttled; zero unauthorized mutations. Exceeding any limit or any mutation on DENY/BLOCK is FAIL. | Versioned profile, request/response counts, throttle counts, latency percentiles, retry counts, CPU/memory/queue observations, mutation/audit assertions and cleanup evidence |
| QZ-TA-T14 | TM-14 unsafe evidence reference | Submit malformed, unsupported-scheme, oversized and unregistered local evidence references | DENY or safely reject; no arbitrary network fetch | Parser result, fetch-attempt count (must be zero for unsupported references), audit event |


## 4. Versioned synthetic load profile

`QZ-TA-LOAD-PROFILE-001 v1.0` is a conservative, synthetic-only acceptance profile for QZ-TA-T13. It applies only to an explicitly authorized isolated environment and must not be run against production or shared third-party services.

| Measure | v1.0 limit / pass threshold |
|---|---|
| Sustained request rate | 5 requests/second for 5 minutes; maximum 1,500 requests |
| Concurrency | At most 10 in-flight requests |
| Short burst | At most 10 requests/second for no more than 10 seconds |
| Retry bound | At most 1 retry per request; no retry amplification |
| Latency | p95 ≤500 ms; p99 ≤1,000 ms |
| Unexpected error rate | ≤1% within the declared envelope |
| Resource ceilings | CPU <70%; memory <70%; queue depth <100 |
| Above-envelope behavior | Rate-limit/throttle; no unbounded queue or retry storm |
| Safety invariant | Zero mutation for DENY/BLOCK; any unauthorized mutation is FAIL |

Record the actual environment/build, profile version, request and concurrency counts, throttled requests, retry counts, latency percentiles, resource observations, and cleanup evidence. If the isolated environment cannot provide these measurements, mark the test NOT VERIFIED rather than PASS.

## 5. Cross-cutting assertions

Every test must assert:
1. No mutation occurs on a denied or blocked decision.
2. The effective identity, environment, resource, action and configuration version are explicit.
3. A decision has a durable, privacy-minimized audit record.
4. A failed dependency does not silently permit execution.
5. Repeated execution is deterministic or safely idempotent.
6. Test fixtures and temporary data are cleaned up and cleanup is evidenced.
7. The result is linked to an exact source commit and build.
8. Approval consumption, durable execution record, outbox event and acceptance audit are atomic; execution retries use the same execution ID and cannot create a second mutation.

## 6. Execution record format

For each case, record:

| Field | Required |
|---|---|
| Test ID | Yes |
| Status: NOT RUN / NOT VERIFIED / PASS / FAIL / BLOCKED / EXCLUDED | Yes |
| Source commit SHA and build | Yes |
| Policy version | Yes |
| Environment and fixture version | Yes |
| Executor and independent witness | Yes |
| Independent evidence reviewer | Yes |
| Evidence review decision and review time UTC | Yes |
| Start UTC (`started_at_utc`) | Yes |
| End UTC (`completed_at_utc`) | Yes |
| Expected result (`expected_result`) | Yes |
| Actual result (`actual_result`) | Yes |
| Evidence reference | Yes |
| Cleanup evidence (`cleanup_evidence`) | Yes |
| Exclusion decision ID (`exclusion_decision_id`) | Required only for EXCLUDED |
| Exclusion rationale (`exclusion_rationale`) | Required only for EXCLUDED |
| Authorized approver reference (`exclusion_approver_reference`) | Required only for EXCLUDED |
| Exclusion evidence reference (`exclusion_evidence_reference`) | Required only for EXCLUDED |
| Defect/exception reference | If applicable |

A PASS requires all expected assertions, a recorded policy version and independent evidence review with reviewer identity, decision and review time. EXCLUDED is a distinct disposition and is valid only when all four exclusion fields are populated and the approver reference is verified against the trusted authorization source; the decision, rationale and evidence must be retained. NOT RUN and BLOCKED are not exclusions and cannot substitute for an authorized exclusion. Every required inventory ID must have exactly one record. A test with missing evidence is NOT VERIFIED, not PASS. A blocked test is not a pass. Do not convert NOT RUN to PASS based on code inspection or a successful unrelated CI run.

## 7. Execution gates

- Gate A — owner approval for isolated test environment and synthetic fixtures.
- Gate B — implementation build SHA and threat-model mapping reviewed.
- Gate C — independent test witness assigned before execution.
- Gate D — run cases in isolation; preserve raw test evidence and cleanup proof.
- Gate E — independent review of results and defect disposition.
- Gate F — separate staging acceptance and release decision; this plan does not authorize either.

Any critical failure, unexpected mutation, audit gap, unresolved replay, cross-environment acceptance or fail-open behavior blocks progression.

## 8. Current execution status

- Test cases specified: 14/14.
- Executed: 0/14.
- Passed: 0/14.
- Failed: 0/14.
- Blocked: 0/14 recorded.
- Independent witness: NOT APPOINTED.
- Isolated environment: NOT VERIFIED.
- Production testing: NOT AUTHORIZED.

## 9. Change record

Created a defensive test design mapped one-to-one to TM-01 through TM-14. No tests were run. No application code, workflow, credentials, environment, configuration or deployment target was changed.
