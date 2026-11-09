# QZ Trusted Approval — Implementation Backlog 001

**Status:** PROPOSED BACKLOG — NOT IMPLEMENTED  
**Date:** 2026-11-01  
**Design reference:** `docs/security/QZ-TRUSTED-APPROVAL-BOUNDARY-DESIGN-001.md`  
**Release posture:** Production HOLD

This backlog converts the proposed trusted-approval design into reviewable work packages. Owners are roles, not assigned individuals. Estimates and completion dates are intentionally omitted until the accountable team scopes the work.

## Work packages and acceptance criteria

| ID | Work package | Accountable role | Acceptance criteria | Evidence required | State |
|---|---|---|---|---|---|
| AP-01 | Threat model and trust boundaries | Security architect | Assets, actors, trust boundaries, abuse cases and mitigations reviewed independently | Approved threat model and findings | NOT STARTED |
| AP-02 | Identity-provider integration design | Identity/platform owner | Reviewer identity originates from a trusted issuer; issuer, audience, subject and authentication context are validated | Architecture decision record and negative tests | NOT STARTED |
| AP-03 | Authorization policy | Policy owner | Role, action, environment, resource and separation-of-duties scope are explicit and least-privilege | Versioned policy and policy tests | NOT STARTED |
| AP-04 | Approval assertion contract | Application/security architect | Assertion binds unique approval ID, requester and reviewer issuer/subject pairs, canonicalization profile `QZ-JCS-001 v1.0`, immutable repository ID, source commit SHA, build-artifact digest, content-addressed evidence manifest with signed provenance/freshness metadata, config version, target, action, policy version, issuer, audience, issued-at and expiry | Reviewed schema and signed test fixtures | NOT STARTED |
| AP-05 | Signature verification | Security/platform owner | Maintained library verifies trusted issuer and approved algorithms; key rotation and invalid-signature cases fail closed | Code review, key-rotation tests and exact-head CI | NOT STARTED |
| AP-06 | Replay and revocation store | Data/platform owner | One-time approval consumption is atomic; duplicate and concurrent requests cannot apply twice; revocation is enforced | Concurrency tests and durable-state evidence | NOT STARTED |
| AP-07 | Atomic mutation boundary | Application owner | Re-read current config; validate digest, scope, version, allowlist and base value; no partial write on failure | Transaction tests and fault injection in staging | NOT STARTED |
| AP-08 | Audit and evidence pipeline | Audit/data owner | Decision records are durable, attributable, time-stamped and minimized; secrets and unnecessary personal data are excluded | Audit schema, retention decision and redaction tests | NOT STARTED |
| AP-09 | Failure-mode and recovery tests | QA/platform owner | Identity, policy, signing, replay-store and audit-store outages fail closed; recovery is reconciled | Staging test evidence and independent witness | NOT STARTED |
| AP-10 | Independent security review | Independent reviewer | Project disposition: SKIPPED BY USER INSTRUCTION — NOT PERFORMED. This is a project-milestone skip only, not an independent review, security assurance, trusted policy waiver or release approval. Record the residual assurance gap; do not represent the step as completed. | This instruction and the explicit residual-risk record; no review evidence is claimed | SKIPPED BY USER INSTRUCTION — NOT PERFORMED |
| AP-11 | Staging acceptance | QA lead | Require the complete versioned inventory: QZ-AT-001 through QZ-AT-024 AND QZ-TA-T01 through QZ-TA-T14 (38 unique test IDs). The execution record must contain exactly one disposition per required ID; every PASS must link retained evidence, and every EXCLUDED disposition must have an authorized decision, rationale, approver reference and evidence captured in the exclusion fields; NOT RUN or BLOCKED cannot substitute for EXCLUDED. Missing, duplicate, unrecognized or silently omitted IDs block acceptance. | Versioned baseline CSV plus this versioned approval test plan; 38-row reconciliation report; per-case evidence or authorized exclusion record; cleanup evidence | NOT STARTED |
| AP-12 | Release decision | Release manager and separate approver | All release-blocking findings closed; no BLOCKED or NOT VERIFIED release-gate tests; exact-head CI and authorized staging evidence reviewed; the independent-review disposition and any residual assurance gap explicitly disclosed; separate trusted, authorized release approval recorded. The project-level skip of AP-10 is not a trusted policy waiver, does not count as review completion, and cannot itself authorize release. No waiver may bypass legal, safety, identity, authorization, evidence-integrity or data-loss gates. | Signed release decision and rollback evidence | NOT STARTED |

## Traceability to existing QZ acceptance tests

| Design control | Existing test IDs |
|---|---|
| Evidence provenance and freshness | QZ-AT-005, QZ-AT-006 |
| Data minimization and quarantine | QZ-AT-008, QZ-AT-009, QZ-AT-010 |
| Proposal content integrity | QZ-AT-011 |
| Reviewer identity and authority | QZ-AT-012 |
| Approval scope binding | QZ-AT-013 |
| Expiry and revocation | QZ-AT-014 |
| Replay resistance | QZ-AT-015 |
| Policy allowlist / denylist | QZ-AT-016 |
| State transition and audit integrity | QZ-AT-017, QZ-AT-018 |
| Adapter failure and failover | QZ-AT-019, QZ-AT-020 |
| Recovery and rollback | QZ-AT-021, QZ-AT-022 |
| End-to-end release evidence | QZ-AT-023 |
| Tenant identity, pooler isolation and audit immutability | QZ-AT-024 |

The existing 24 tests are the baseline. The implementation team must add approval-specific negative and concurrency tests where the existing test descriptions do not fully exercise the new design. Do not claim traceability alone proves coverage.

## Suggested sequencing and dependencies

1. AP-01 threat model before selecting or implementing the trust architecture.
2. AP-02 and AP-03 before AP-04; identity and policy decisions define assertion claims.
3. AP-04 before AP-05 and AP-06.
4. AP-05, AP-06, AP-07 and AP-08 before AP-09.
5. AP-10 reviews the design and implementation independently; it must not be self-review.
6. AP-11 only after an authorized isolated staging environment exists.
7. AP-12 only after all release gates have evidence and a separate approver records a decision.

## Progress measurement

Use evidence-based counts only:
- Work packages completed: 0/12 at publication.
- Work packages independently accepted: 0/12.
- Baseline staging tests executed: 0/24 at publication.
- Approval-specific additional tests: QZ-TA-T01 through QZ-TA-T14 (14 defined; 0 executed at publication).
- AP-11 required inventory: 38 IDs (QZ-AT-001–024 plus QZ-TA-T01–T14); all remain NOT RUN until authorized isolated staging.
- Production release: HOLD.

Do not infer progress from document creation, elapsed time, scheduled task start, or workflow request acceptance. Record dated observations with commit SHA and evidence references before drawing progress-over-time graphs.

## Safety and governance constraints

- No production endpoints, live data, credentials or device controls in design or test fixtures.
- No secrets, signing keys or identity tokens in repository files.
- No production mutation until separate human release authorization.
- Do not hand-roll cryptography; use reviewed maintained components and an approved identity/signing service.
- A failed, blocked, skipped, partial or unreviewed control is not PASS.
- If identity, authorization, policy, replay prevention or audit durability cannot be verified, fail closed.

## Change record

Created a role-based implementation backlog and traceability map from the proposed trusted-approval design to the existing QZ acceptance suite. No code or runtime configuration was changed; all work packages remain NOT STARTED.
