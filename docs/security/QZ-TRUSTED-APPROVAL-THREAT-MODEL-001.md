# QZ Trusted Approval — Threat Model 001

**Status:** DRAFT — NOT INDEPENDENTLY REVIEWED  
**Date:** 2026-11-01  
**Scope:** Approval of bounded ASSD configuration proposals  
**Source inspected:** `src/assd-autopilot.mjs`, blob `4ca3d2f97be5de3098e3d54ca97355fccda7da82`  
**Related design:** `docs/security/QZ-TRUSTED-APPROVAL-BOUNDARY-DESIGN-001.md`  
**Related backlog:** `docs/security/QZ-TRUSTED-APPROVAL-IMPLEMENTATION-BACKLOG-001.md`

## 1. Security objective

Only an authenticated, currently authorized, independent reviewer may approve one exact, eligible proposal for one exact target and configuration version. An approval must be single-use, auditable, revocable and fail closed. No proposal approval alone authorizes production release.

## 2. Scope and assumptions

In scope: proposal creation and fingerprinting, reviewer authentication and authorization, approval assertion issuance and verification, replay/revocation state, configuration mutation, audit persistence, failure handling and release separation.

Assumptions requiring confirmation:
- The inspected source file may not represent every runtime caller or external control.
- No trusted identity provider, signing service, replay store, revocation service or deployment architecture was verified during this source-file review.
- The proposal digest provides content-change detection only; it does not establish author identity, reviewer identity or evidence authenticity.
- No production or staging environment was accessed.

## 3. Assets to protect

1. Configuration integrity and version history.
2. Approval authority and separation of duties.
3. Proposal and evidence integrity.
4. Audit completeness and confidentiality.
5. Service availability without unsafe fail-open behavior.
6. Environment boundaries, especially staging versus production.
7. Signing keys and identity-provider trust configuration.

## 4. Trust boundaries

- User/research input → proposal-generation process.
- Proposal process → immutable proposal store.
- Reviewer client → trusted identity provider.
- Identity provider → authorization policy service.
- Approval service → signing service.
- Approval assertion → mutation service.
- Mutation service → configuration store.
- Application services → durable audit/evidence store.
- Staging → production release boundary.

Each boundary requires authenticated service identity, least-privilege authorization, input validation, protected transport, explicit environment binding and auditable decisions.

## 5. Threat register

| ID | Threat / abuse case | Impact | Required mitigation | Verification evidence | Priority |
|---|---|---|---|---|---|
| TM-01 | Caller forges reviewerId or approval status in a submitted object | Unauthorized configuration change | Authenticate reviewer through trusted issuer; never trust caller-asserted identity | Forged-identity negative test | CRITICAL |
| TM-02 | Requester approves their own proposal using an alternate identity | Separation-of-duties failure | Bind immutable authenticated subject to requester; enforce independent role in policy service | Self-approval and alias-account tests | CRITICAL |
| TM-03 | Approval is copied and replayed | Repeated or unintended mutation | Unique approval ID, atomic one-time consumption, idempotency record | Duplicate and concurrent replay tests | CRITICAL |
| TM-04 | Valid approval is reused for another environment/resource/action | Cross-environment or scope escalation | Bind issuer, audience, environment, resource, action and config path | Wrong-audience/environment/scope tests | CRITICAL |
| TM-05 | Proposal or evidence changes after review | Reviewer approves different content from intended | Canonical digest over all security-relevant fields; immutable evidence references | Digest-tampering and evidence-integrity tests | HIGH |
| TM-06 | Reviewer role is expired or revoked but old approval remains accepted | Stale authority | Check current authorization and revocation at decision time; short expiry | Expiry/revocation tests | HIGH |
| TM-07 | Configuration changes after proposal creation | Stale write or lost update | Compare exact base version and base value atomically at mutation | Stale-version and concurrent-update tests | HIGH |
| TM-08 | Identity, policy, replay or audit service is unavailable | Unsafe fail-open or untraceable change | Fail closed; no mutation when required control cannot be verified | Service-outage and fault-injection tests | CRITICAL |
| TM-09 | Signing key compromise or algorithm downgrade | Forged approvals | Managed keys, algorithm allowlist, rotation and revocation procedure | Key rotation and invalid-algorithm tests | CRITICAL |
| TM-10 | Audit log contains tokens, secrets or excessive personal data | Credential compromise/privacy harm | Structured allowlisted logging, redaction, access controls and retention policy | Secret scanning and redaction tests | HIGH |
| TM-11 | Partial write occurs before audit or replay consumption commits | Inconsistent state and weak evidence | Transactional boundary or reviewed outbox/commit protocol | Crash/fault injection and reconciliation evidence | CRITICAL |
| TM-12 | Staging approval is accepted by production | Environment boundary bypass | Separate audiences, keys/policies and deployment identities per environment | Cross-environment denial test | CRITICAL |
| TM-13 | Excessive retry or denial-of-service exhausts approval service | Availability loss or unsafe operator bypass | Rate limits, bounded retries, alerting and documented safe recovery | Load and rate-limit tests | MEDIUM |
| TM-14 | Malicious or malformed evidence reference causes unsafe fetch or disclosure | Data exposure or service compromise | Strict reference scheme/allowlist, no arbitrary URL fetching, bounded parser | Malformed-reference and SSRF-style unit tests in isolated fixtures | HIGH |

## 6. Abuse-case decision rules

- Missing, invalid, expired, revoked or unverifiable identity/approval: DENY.
- Any mismatch in proposal digest, environment, resource, action, base version or allowlisted path: DENY.
- Duplicate or already-consumed approval: do not apply a second mutation.
- Unavailable required identity, policy, replay or audit dependency: BLOCK; no mutation.
- Untrusted, stale or missing evidence: BLOCK pending review.
- Any critical unresolved threat or failed required test: release gate remains closed.

## 7. Minimum test plan

At minimum, add isolated synthetic tests for TM-01 through TM-14, including concurrency, key rotation, service outage, audit-store outage, cross-environment rejection and atomic recovery. Map each test to a unique test ID, exact build SHA, configuration version, fixture reference, evidence reference, executor and independent witness. A design checklist is not execution evidence.

## 8. Residual risk and open questions

- Actual runtime call graph and external authorization layers have not been inspected.
- The organization has not selected/confirmed its identity provider, policy service, signing service or durable replay/revocation store in the inspected evidence.
- Data retention, audit access and incident response owners are not identified.
- No independent threat-model review has occurred.
- No staging tests have been executed.

These unknowns must be resolved by accountable system owners; do not infer that controls are absent everywhere solely because they are absent from the inspected function.

## 9. Disposition

**Threat model:** drafted, source-informed.  
**Independent review:** NOT PERFORMED.  
**Implementation:** NOT VERIFIED.  
**Staging tests:** NOT RUN.  
**Production:** HOLD.

## Change record

Prepared a threat register with 14 abuse cases, assets, trust boundaries, mitigations and verification evidence. No application code, runtime settings, secrets, access controls or deployment targets changed.
