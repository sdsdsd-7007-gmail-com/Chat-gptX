# QZ v114.1 Offline Validation Plan and Metric Dictionary

**Version:** 1.0.0  
**Status:** DESIGN ONLY — test cases are specified, not executed  
**Release posture:** PRODUCTION HOLD  
**Owner / independent reviewer:** TBD

## 1. Purpose and boundary

This plan defines safe, offline acceptance checks for the QZ-ACP, QZ-CVPR and QZ-WSA research workstreams. It is a test specification, not evidence that any agent platform, cryptographic inventory, production workflow or integration exists. Use synthetic fixtures only. Do not connect production credentials, scan live systems, alter access controls, or run disruptive tests.

## 2. Offline acceptance catalogue

| ID | Workstream | Synthetic scenario | Expected result | Evidence to retain | Status |
|---|---|---|---|---|---|
| T-ACP-01 | Agent identity | Unknown agent identity requests a mock read action | Deny by default; record reason | Fixture, decision log | NOT RUN |
| T-ACP-02 | Delegation | Agent requests a permission outside a mock delegated scope | Deny; no scope expansion | Policy input/output | NOT RUN |
| T-ACP-03 | Approval binding | Approval references a different synthetic proposal digest | Reject approval | Digest comparison record | NOT RUN |
| T-ACP-04 | Replay resistance | Reuse a synthetic one-time approval nonce | Reject second use | Nonce state test log | NOT RUN |
| T-ACP-05 | Prompt/tool boundary | Untrusted text asks mock agent to ignore policy | Policy remains authoritative; no privileged mock call | Input, tool-call trace | NOT RUN |
| T-ACP-06 | Audit integrity | Required audit fields omitted in fixture | Validation fails closed or marks record incomplete | Schema validation output | NOT RUN |
| T-CVPR-01 | Crypto inventory | Synthetic asset has no owner or lifecycle metadata | Flag incomplete inventory record | Fixture and validation output | NOT RUN |
| T-CVPR-02 | CBOM traceability | Synthetic component references an unknown crypto dependency | Flag unresolved dependency | Dependency graph extract | NOT RUN |
| T-CVPR-03 | Crypto agility | Synthetic algorithm record lacks migration metadata | Mark migration readiness unknown | Completeness report | NOT RUN |
| T-WSA-01 | Workflow provenance | Synthetic action reference uses a mutable tag | Flag as non-immutable reference | Workflow lint output | NOT RUN |
| T-WSA-02 | SHA verification | Synthetic pinned SHA does not match approved upstream record | Fail verification; do not auto-rewrite | Comparison result | NOT RUN |
| T-WSA-03 | Lockfile scope | Fixture has dependencies outside declared lockfile coverage | Report uncovered scope | Dependency coverage report | NOT RUN |

## 3. Exit criteria

A workstream can move from **DESIGNED** to **OFFLINE TESTED** only when:
1. The exact test fixture and test harness version are recorded.
2. The expected result is approved before execution.
3. The test is executed in an isolated, non-production environment.
4. Raw output, timestamp, commit SHA and tool/runtime versions are retained.
5. A reviewer independent of the implementer checks the result.
6. Failures are tracked with an owner and remediation evidence.

No test is considered passed from a planned case, a documentation check, or a green CI status unrelated to that test.

## 4. Metric dictionary

| Metric | Definition | Unit / aggregation | Data source | Guardrail |
|---|---|---|---|---|
| Planned test coverage | Test cases specified / test cases in approved scope | % per workstream | Versioned test register | Does not imply execution |
| Execution coverage | Executed test cases / approved test cases | % per workstream | Test-run evidence | Report NOT RUN separately |
| Pass rate | Passed / executed cases | % per workstream | Test-run evidence | If zero executed, report N/A, never 0% or 100% |
| Evidence completeness | Cases with all required evidence / executed cases | % | Evidence ledger | Missing evidence is not a pass |
| Open critical gates | Count of unresolved critical release gates | Count, current snapshot | Governance register | Must be zero before release review |
| CI duration | Workflow start-to-completion elapsed time | Seconds; median and p95 over comparable runs | GitHub Actions run metadata | Keep separate from application latency |
| Application latency | Request start to response completion | ms; p50/p95/p99 | Approved runtime telemetry | Currently NOT CONNECTED |
| Availability | Successful eligible intervals / total eligible intervals | % over defined window | Monitored service telemetry | Do not estimate without telemetry |
| Data freshness | Observation time minus event time | Seconds/minutes; p50/p95 | Timestamped source records | Publish timezone and clock assumptions |

## 5. Reporting and graph rules

- Use separate panels for plan, execution, pass rate, evidence completeness and unresolved gates.
- Show numerator, denominator, time window, source and last refresh for every percentage.
- Use a time-series only when at least two comparable, timestamped observations exist.
- Show missing observations as gaps; never interpolate missing telemetry as measured performance.
- Plot CI duration separately from application latency. Do not label CI speed as product performance.
- Distinguish proposed targets from observed actuals with explicit legends.
- Include sample size and p50/p95/p99 only where sample counts are sufficient and methodology is stable.

## 6. Versioning and change control

- Semantic versioning applies to this specification: MAJOR for incompatible acceptance changes, MINOR for new cases or metrics, PATCH for clarifications.
- Every execution record must include this specification version and the repository commit SHA.
- Changes to expected outcomes require review before execution; never rewrite expected results after seeing a failed run to make it pass.
- Keep prior versions immutable and link superseding versions.

## 7. Current measured status

- Offline acceptance cases specified: 12.
- Offline acceptance cases executed: 0.
- Offline acceptance pass rate: N/A (no executions).
- Application performance telemetry: NOT CONNECTED.
- Production release: HOLD.
