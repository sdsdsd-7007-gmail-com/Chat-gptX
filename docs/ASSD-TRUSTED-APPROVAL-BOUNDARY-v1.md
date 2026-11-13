# ASSD Trusted Approval Boundary — v1

## Status and scope

This change adds a testable Ed25519 approval-verification boundary and disables the legacy caller-supplied approval write path. It does **not** connect an identity provider, trusted key registry, durable approval store, audit database, or production configuration writer. The adapters remain integration contracts.

Release status remains **NOT PRODUCTION READY / HOLD** until all adapters are implemented, threat-modeled, independently reviewed, and verified in staging.

## Signed envelope

The version-1 payload binds the signature to:
- approval ID and proposal ID
- immutable proposal fingerprint and base configuration version
- repository, environment, operation and exact scope
- authenticated reviewer subject
- issue and expiry timestamps
- signing key ID and envelope version

The version-1 wire format is deterministic and schema-specific: the exact 13 scalar fields are serialized in the fixed order defined by `canonicalApprovalPayload`, with UTF-8 JSON bytes and no unknown or nested fields. This is a versioned protocol encoding, not a claim of RFC 8785 JCS conformance. Any future change to field types, ordering or canonicalization requires a new protocol version and independent test vectors. Unknown/revoked keys, non-Ed25519 key objects, invalid signatures, unsupported versions/fields, malformed timestamps, future-issued approvals, expired approvals and excessive TTL are rejected.

## Required trusted adapters

`createApprovalVerifier(trustedAdapters)` captures trusted services at server initialization and returns a request handler that accepts only the signed envelope. It requires:

1. `clock.now()`: trusted server-side UTC clock; request payloads cannot override the verifier's time. Its absence prevents verifier initialization.
2. `keyRegistry.getKey(keyId)`: trusted public key, algorithm, revocation state and the authenticated subject to whom the key is registered. The returned subject must exactly match the signed `reviewerSubject`; key ownership must never be inferred from the payload or caller.
3. `proposalStore.getProposal(proposalId)`: authoritative immutable proposal record. Fingerprint, version, repository, environment, operation and scope must exactly match the signed payload.
4. `identityProvider.resolveSubject(subject)`: active authenticated identity matching the signed reviewer subject.
5. `policy.authorize(identity, payload)`: server-side role and scope decision; must enforce least privilege, separation of duties and environment restrictions.
6. `approvalStore.consumeOnce(record)`: atomic, durable, cross-process single-use enforcement. A process-local Set is not acceptable in production.
7. `audit.append(event)`: durable append-only write-ahead audit. If the pre-execution audit fails, the configuration writer is not called.
8. `applyUpdate(payload, { idempotencyKey })`: server-side allowlisted operation with optimistic concurrency, durable idempotency, post-write verification and rollback/recovery semantics.

The adapter contract is fail-closed. Adapter methods are captured and bound at initialization; request-time arguments cannot replace the clock, stores, identity service, policy, audit sink or writer. Missing or unavailable dependencies must reject execution. The caller must not supply identity claims, key trust, policy decisions, or replay state as untrusted request fields.

## Operational caveats

- The verifier reserves the approval before writing the authorization audit and executing. If a later dependency fails, the approval remains consumed. Production must pair this with a durable execution state machine keyed by approval ID, supporting explicit RESERVED / AUTHORIZED / EXECUTING / SUCCEEDED / FAILED / RECONCILIATION_REQUIRED states and operator-controlled recovery. Never silently reuse or reissue an approval.
- The audit intent record is written before the side effect. The result event records success/failure. The audit store must provide durable append semantics.
- Idempotency must be enforced by the operation's durable system of record, not merely by passing a key.
- The proposal record must be immutable or versioned; the adapter must retrieve the authoritative record at decision time.
- Reviewer identity and authorization are separate checks. The key registry must bind the signing key to the same subject resolved by the identity provider; otherwise a key holder could impersonate another reviewer by naming that subject in the signed payload. The policy adapter must reject requester self-approval and verify role, repository, environment, operation and scope.
- Clock policy, key rotation/revocation, key custody, incident response and audit retention must be defined by the operating organization.

## Tests added

The tests cover valid signed execution using in-memory adapters, altered payload, expiry, inactive identity, denied policy, proposal mismatch, requester self-approval, replay, audit outage, unsupported fields and unsupported envelope versions. These tests validate the module contract only; they do not prove any external adapter is durable or connected.

## Acceptance gates

- [ ] Production-grade key registry with rotation/revocation
- [ ] Real identity-provider integration and authorization policy
- [ ] Immutable proposal source-of-record adapter
- [ ] Atomic durable consume-once approval store with recoverable reservation states
- [ ] Durable audit and recovery state machine with ambiguous-outcome reconciliation
- [ ] Idempotent allowlisted writer with optimistic concurrency
- [ ] Concurrency, process-restart, dependency-outage and recovery tests
- [ ] Independent security review
- [ ] Staging acceptance and rollback/recovery drill
- [ ] Signed operational-owner release approval

Until every gate is evidenced: **PRODUCTION HOLD**.
