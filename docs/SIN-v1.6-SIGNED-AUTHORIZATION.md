# SIN v1.6 — Signed Authorization & Integration Readiness

**Version:** 1.6.0-draft  
**Parent:** SIN v1.5 cross-system trust branch  
**Release posture:** DRAFT / CI REQUIRED / INDEPENDENT REVIEW REQUIRED / PRODUCTION HOLD

## Purpose
v1.5 established trust/KMS, external checkpoint, recovery and evidence contracts, but its approval booleans were caller assertions. v1.6 adds cryptographic, short-lived, one-use approval attestations tied to independent identity and key-directory records.

## Signed approval attestation
`verifySignedApproval` verifies Ed25519 signature, exact action/resource/role/scope, active identity, active key, key-subject binding, key fingerprint, key validity and a maximum ten-minute approval lifetime. A nonce store must atomically consume each nonce; absent/unavailable/replayed nonce storage fails closed. `verifyDistinctApprovalSet` enforces minimum count, distinct approvers and requester separation.

The signature is over the UTF-8 bytes of the exact string returned by `canonicalize({ keyId, algorithm, payload })`, where `algorithm` is `Ed25519`. The canonicalization contract is:
- Accept only `null`, strings, booleans, finite numbers, arrays, and plain JSON objects (ordinary or null prototype).
- Serialize strings, keys, booleans, null, and finite numbers using ECMAScript `JSON.stringify` behavior; numbers therefore use the runtime's ECMAScript number-to-string representation.
- Preserve array order and serialize arrays without whitespace. Reject sparse arrays, custom enumerable properties, symbol keys, and accessor properties (excluding the built-in `length` property) before reading array elements.
- For objects, include own enumerable string-keyed properties only, sorted in ascending JavaScript string order (UTF-16 code-unit order); serialize each key and value recursively with no insignificant whitespace.
- Reject undefined values, non-finite numbers, non-plain objects, symbol keys, and accessor properties. Do not apply Unicode normalization.
- The signed envelope is exactly the object with the three members `keyId`, `algorithm`, and `payload`; encode the resulting canonical string as UTF-8 before Ed25519 signing or verification.

Independent signers MUST implement these byte-level rules exactly and use cross-language test vectors before integration. Approvals are scoped to one action and one resource. Reuse for another operation is rejected.

## Integration boundaries
Adapters remain interfaces exercised with deterministic test doubles. The nonce store's atomicity, independent identity proofing, KMS/HSM custody, revocation propagation, and external audit retention are not established by local tests. Production adoption must use separately administered services, workload identity, monitored network boundaries, and failure-tested service-level objectives.

## Evidence API and dashboard
`QZ-SIN-EVIDENCE-API-v1` defines a read-only API contract for listing evidence, opening a record, and viewing versions. It requires authenticated read-only scope, snapshot pagination, ETags, integrity/checkpoint metadata, access logging, and explicit failure responses. The current HTML dashboard remains a static shell; no live API is connected.

## Verification scope
Tests cover valid and invalid signatures, changed claims, expiry/future issue time, excessive validity, nonce replay, unavailable nonce storage, disabled identity, key-subject mismatch, fingerprint drift, requester self-approval, duplicate approvers, and two-person authorization.

## Production gates
- Independent review of attestation canonicalization, key rollover and nonce atomicity.
- Integrate real KMS/HSM, authoritative identity and replay-protection datastore in isolated staging.
- Prove nonce uniqueness under concurrency and failover.
- Test revocation propagation, key rotation, backup recovery, emergency operations and audit receipt failure.
- Deploy an external append-only evidence API and separately administered audit/checkpoint store.
- Connect dashboard using read-only workload identity and verify data authorization, redaction and freshness.
- Obtain signed operational approval before production.
