# QZ Trusted Approval Boundary — Design Note 001

**Status:** DESIGN PROPOSAL — NOT IMPLEMENTED, NOT REVIEWED  
**Date:** 2026-11-01  
**Source inspected:** `src/assd-autopilot.mjs` on `feature/qz-assd-foundation`  
**Source blob:** `4ca3d2f97be5de3098e3d54ca97355fccda7da82`

## 1. Purpose and boundary

Define a safer authorization architecture for approving configuration proposals. This is a design note, not a claim that a trusted approval service exists. Do not enable production mutation based on this document.

## 2. Source-grounded observations

The inspected `applyApprovedEngineUpdate(config, proposal, approval)` currently checks:
- approval object status equals `approved`;
- proposal ID matches;
- reviewer ID is a non-empty string and differs from `requestedBy`; this is a string comparison only and does not establish canonical identity equality across aliases;
- evidence reference is a non-empty string;
- approval timestamp is syntactically valid UTC;
- base configuration versions match;
- path/value remain within the local tuning allowlist;
- proposal fingerprint and approval fingerprint match;
- current configuration value still equals the proposal base value.

The proposal fingerprint is a deterministic SHA-256 digest over selected proposal fields. It detects content changes relative to the digest but is not a signature, does not authenticate who created or approved the digest, and does not prove evidence authenticity.

The function receives `approval` as a caller-supplied object. The inspected function itself does not demonstrate a trusted identity provider, cryptographic approval signature, authorization lookup, expiry/revocation check, environment binding, nonce/replay store, or durable audit transaction. These capabilities may exist elsewhere; they were not established by this source-file inspection.

## 3. Recommended architecture

Use a server-side authorization boundary between proposal generation and configuration mutation:

1. **Proposal service** creates an immutable proposal with canonical content, proposal ID, authenticated requester issuer and stable subject from the trusted identity provider, exact base configuration version, target environment, permitted path/value, immutable repository ID, source commit SHA, build-artifact digest, and a canonical evidence manifest. Each evidence manifest entry binds an opaque registered evidence ID to its content SHA-256, byte length, media type, immutable object/version ID, provenance reference and observed-at timestamp; the manifest itself is included in the proposal digest. The requester issuer/subject are part of the canonical proposal digest and cannot be supplied or changed by the model/client.
2. **Identity provider** authenticates the requester and reviewer using the organization's approved authentication mechanism. The application must not accept either identity merely because it appears in a JSON body. Resolve aliases to the same canonical issuer/subject principal before applying separation-of-duties rules.
3. **Authorization policy service** checks role, scope, separation of duties, environment, policy version and current authorization state. Compare the proposal's authenticated requester issuer/subject pair with the reviewer's authenticated reviewer issuer/subject pair after trusted alias resolution; deny when the canonical pairs identify the same principal. Do not compare subject strings alone across issuers, and do not accept issuer or subject values supplied by the caller as proof of identity.
4. **Approval service** records an approval over the exact proposal digest, repository/build identity, target environment, config version and action scope. Prefer a signed, short-lived approval assertion issued by a trusted service.
5. **Replay and revocation control** checks a unique approval ID/nonce, expiry, revocation state and one-time consumption in durable storage. A retry must be idempotent and must not apply the same approval twice.
6. **Mutation service** re-reads the authoritative configuration, verifies the signed assertion and every bound field, re-checks the allowlist and base value, then applies the change atomically.
7. **Audit service** records proposal, approval, decision, actor reference, policy version, build/config identities, timestamps, result and evidence references. Minimize personal data and never log credentials or tokens.


### 3.1 Canonical proposal serialization

Use a maintained, reviewed implementation of RFC 8785 JSON Canonicalization Scheme (JCS); do not implement canonicalization or cryptography by hand. The versioned profile is `QZ-JCS-001 v1.0` and its profile ID is included in the immutable proposal and signed assertion.

- Parse strict JSON and reject duplicate object keys at every depth, invalid UTF-8, invalid Unicode/surrogate sequences, trailing data, NaN and infinities before constructing the canonical object.
- Validate against the versioned proposal schema before serialization. An omitted optional field remains omitted; explicit `null` is distinct and is permitted only where the schema explicitly allows it. Do not silently default missing values to null or empty strings.
- Require strings to already be Unicode NFC; reject non-NFC strings rather than silently normalizing them.
- Use RFC 8785 property ordering and ECMAScript-compatible number serialization. Restrict JSON numbers to safe integers; encode exact decimal quantities as schema-validated decimal strings. Reject negative zero and non-finite numbers.
- Preserve array order unless the schema defines a collection as order-independent. The evidence manifest is sorted by unique `evidence_id` before serialization; duplicate IDs are rejected.
- Canonical bytes are UTF-8 without BOM, with no insignificant whitespace. Both proposal and mutation services must use the same profile and compatible pinned library version, and must hash the identical canonical byte sequence. A profile/version mismatch or any byte/digest disagreement is DENY before approval or mutation.

The digest input includes the profile ID and the complete schema-validated proposal, including repository/build identity and the evidence manifest. Retain the canonical byte digest and profile identifier as evidence; do not store secrets or unnecessary personal data.

## 4. Minimum approval assertion claims

A trusted approval assertion should bind, at minimum:
- issuer and audience;
- unique approval ID;
- authenticated requester issuer/subject bound into the immutable proposal digest;
- authenticated reviewer issuer and subject, plus authorized role/scope, distinct from the canonical requester issuer/subject principal;
- proposal ID and canonical proposal digest;
- immutable repository ID, source commit SHA and build-artifact digest, bound into the proposal digest and signed assertion;
- exact base configuration version;
- exact target environment and resource;
- allowed action and configuration path;
- policy version;
- issued-at and expiry timestamps;
- the unique approval ID only; the mutation service must check that ID against current durable revocation and atomic one-time-consumption state at decision time. Do not embed revocation/consumption state snapshots in the assertion.

The signing key must remain in an approved managed signing service. The verifier must validate issuer, audience, signature, algorithm allowlist, expiry, scope, exact digest, repository ID, source commit SHA and build-artifact digest against trusted deployment metadata, and the unique approval ID against the durable replay/revocation store. The evidence resolver accepts only registered opaque evidence IDs in the approved evidence store; it retrieves the exact immutable object version, verifies byte length and SHA-256 against the signed manifest, and rejects changed content, missing versions, unregistered IDs and arbitrary URL/network references. Provenance must be verified against a signed ingestion envelope issued by the trusted evidence-ingestion service and a versioned allowlist of publisher/source identities; caller-supplied provenance fields are not trusted. The envelope binds publisher/source ID, retrieval principal, trusted-clock retrieval time, publication date, observation period, rights/licence, ingestion run, immutable object version and content digest. Freshness is evaluated at decision time using a versioned source/evidence-class policy with an explicit maximum age and trusted clock; missing policy, future timestamps outside the allowed clock-skew window, stale evidence, withdrawn sources or provenance mismatch produce BLOCK pending review. The signed assertion is not itself the source of current revocation or consumption state. Do not invent or hand-roll cryptography; use a maintained, reviewed identity/signing library and documented organization standards.

## 5. Fail-closed decision sequence

- Missing identity, unverifiable authority, invalid signature, expired or revoked approval: DENY.
- Proposal digest, target, environment, action, config version or path mismatch: DENY.
- Replay or previously consumed approval: DENY or return the recorded idempotent result without applying again.
- Missing, stale or untrusted evidence: BLOCK pending review.
- Policy/identity service unavailable: do not mutate; return a bounded unavailable/blocked result.
- Audit persistence unavailable: do not mutate unless a separately reviewed atomic audit design proves durable recording.
- Any unexpected error: no partial configuration write; preserve previous state and emit a safe diagnostic.

## 6. Required tests before any staging acceptance

Add tests for forged reviewer identity, self-approval, unauthorized role, wrong audience, wrong environment, altered digest, stale config version, expired assertion, revoked reviewer, revoked approval, replayed approval ID, duplicate concurrent requests, identity service outage, signing-key rotation, unsupported algorithm, audit-store outage, partial-write prevention and idempotent retry.

Tests must use synthetic fixtures and an isolated staging environment. Independent QA must witness results and retain evidence. These tests are proposed additions; they have not been run.

## 7. Implementation and review gates

- [ ] Security/platform owner selects the trusted identity and signing service.
- [ ] Domain and policy owners approve the exact action scope and allowlist.
- [ ] Independent reviewer reviews the threat model and protocol.
- [ ] Implement server-side verification; do not trust caller-supplied approval JSON.
- [ ] Add durable replay/revocation and audit controls.
- [ ] Add negative, concurrency, outage and recovery tests.
- [ ] Execute the authorized staging acceptance suite with evidence.
- [ ] Obtain separate release approval after all gates pass.

## 8. Current disposition

**Design:** proposed only.  
**Implementation:** not verified.  
**Independent security review:** not performed.  
**Staging tests:** not run.  
**Production:** HOLD.

No runtime source code, secrets, permissions, identity provider, environment or deployment target was changed by preparing this note.
