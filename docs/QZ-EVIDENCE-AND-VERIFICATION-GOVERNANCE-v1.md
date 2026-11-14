# Q / QZ Evidence & Verification Governance v1.0

**Status:** IMPLEMENTED AS A DOCUMENTED GOVERNANCE BASELINE; REVIEW AND ADOPTION PENDING  
**Scope:** Project Q, Project Z, QZ/Q&Z, ASSD, ASD, SIN and QQQ workstreams in this repository  
**Release posture:** Documentation and schema only; no production approval is granted.

## 1. Purpose

Make every material delivery auditable. A claim is not evidence; evidence is not verification; verification is not approval; approval is not operational acceptance.

## 2. Mandatory evidence chain

1. **CLAIM** — state the exact capability or result being asserted.
2. **EVIDENCE** — attach a source-controlled artifact, exact commit, test output, signed record, or immutable evidence reference.
3. **VERIFICATION** — independently reproduce or inspect the evidence against explicit acceptance criteria.
4. **TEST** — record test identity, environment, exact build SHA, command, expected and actual result, timestamps, and logs.
5. **REVIEW** — record reviewer identity, independence, scope, findings, and disposition.
6. **APPROVAL** — record an authorized decision-maker, authority basis, exact candidate SHA, scope, conditions, and timestamp.
7. **OPERATIONAL ACCEPTANCE** — separately demonstrate monitoring, ownership, rollback/recovery, security/privacy acceptance, and operating readiness.

No stage inherits the status of a previous stage automatically.

## 3. Status vocabulary

| Status | Meaning |
|---|---|
| PROPOSED | Design or recommendation only; not implemented |
| IMPLEMENTED | Code/config/document exists at a named commit; behavior not thereby proven |
| TESTED | A named test ran against an exact build and environment |
| VERIFIED | Evidence was reviewed against stated criteria and provenance |
| REVIEW_PENDING | Independent or required review not complete |
| APPROVED | An authorized approver accepted the exact scope and SHA |
| OPERATIONALLY_ACCEPTED | Operational owner accepted the exact release with required controls |
| BLOCKED | A known blocker prevents progression |
| NOT_RUN | Required test or drill has not been executed |
| REJECTED | Evidence or change did not meet acceptance criteria |
| SUPERSEDED | Replaced by a later identified version; historical record retained |

Never use a percentage as a substitute for these states. If reporting a percentage, define numerator, denominator, scope, measurement date and exclusions.

## 4. Evidence record requirements

Use `schemas/evidence-record.v1.schema.json` as the record contract and `docs/templates/evidence-register.csv` as a human-readable register starter.

Every record must include:
- stable evidence ID and record version;
- workstream, component, claim and status;
- repository, branch and exact commit SHA where applicable;
- evidence type, URI/reference, digest where available, and source provenance;
- test/environment identity and expected/actual outcome where applicable;
- UTC timestamps;
- owner and reviewer identities, including independence declaration;
- approval decision, authority basis and exact approved SHA where applicable;
- limitations, deviations, residual risks and next action.

Do not place secrets, access tokens, private keys, personal data, or credentials in the register. Store restricted evidence in an approved access-controlled system and reference it by identifier.

## 5. Verification rules

- Re-run checks on the exact candidate SHA; a prior green run does not validate a later commit.
- Distinguish PR head checks from merge-preview checks and deployed-build checks.
- A documentation validator proves only the checks it actually performs.
- Synthetic fixtures prove only the modeled cases; they do not prove live identity, provider connectivity, cloud durability, failover, or production behavior.
- Record skipped, cancelled, flaky, timed-out and failed tests; never count them as passes.
- Record test coverage by requirement and identify untested requirements explicitly.
- Preserve raw logs/artifacts and their digest where feasible.
- A reviewer must not be the sole implementer for an independent-review gate.
- Approval is bound to exact SHA, environment, scope and time; any material change invalidates the approval pending reassessment.

## 6. Release gate

Production remains **HOLD** until all applicable gates have evidence:
- exact-head CI and required acceptance tests pass;
- no unresolved critical/high security findings;
- independent human review is attributable and recorded;
- identity, authorization, data protection and audit controls are tested;
- staging integration and failure-mode tests pass;
- backup, restore, rollback and recovery are demonstrated;
- operational owner, on-call, monitoring and incident process are named;
- security and operational approvers sign the exact release SHA.

A draft PR, green documentation check, automated code review, design document, local test, or synthetic harness is not production approval.

## 7. Decision and change control

Use append-only evidence history. Correct errors by adding a superseding record that references the prior evidence ID; do not silently rewrite historical decisions. Any change to code, configuration, dependencies, permissions, data contract or deployment environment requires impact analysis and revalidation of affected gates.

## 8. Initial repository baseline (2026-11-14)

This baseline is a newly created governance artifact on an isolated feature branch. It does not assert that existing workstreams have been re-audited or that historical claims have been re-proven.

Known repository facts requiring current-head review:
- PR #8 is open and unmerged; its description records documentation validation evidence and explicitly keeps production on HOLD.
- PR #17 is an integration design/registry proposal; its description says live integration is not established.
- PR #19 is a synthetic IAM reference harness; its description expressly disclaims production identity enforcement.
- PR #29 is a gated test-lab scaffold; its description records database tests as skipped/not run pending authentic source and manifests.
- PR #30 is a draft production-readiness contract proposal; its description records provider contracts and tests, but no live provider integrations, staging drills, or independent human approval. The reported P1/P2 findings require disposition and executable remediation before release.

These statements are an initial triage snapshot from repository PR metadata, not a substitute for rechecking each PR's latest head, checks, review threads and artifacts.

## 9. Initial disposition

**Governance baseline: IMPLEMENTED on this feature branch, pending CI and review.**  
**Existing portfolio: NOT RE-AUDITED.**  
**Production: HOLD.**

Next action: run schema/template validation and repository-specific exact-head audits; record each result in the evidence register.
