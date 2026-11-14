# QQQ AI Output Attestation Contract

**Version:** 1.0.0-draft  
**Status:** implemented as a reference verifier; production key and replay adapters NOT IMPLEMENTED  
**Scope:** PR #52 Multi-AI Governance

## Trust boundary

A model/provider is an untrusted producer. It does not receive the gateway signing key and cannot set a trusted verification status. The trusted ingestion gateway records provider/model identity, model version, run and environment IDs, hashes the exact prompt and response bytes, and signs the canonical attestation with an Ed25519 key held outside the repository.

A valid gateway signature proves that the gateway signed the stated metadata and content digests. It does **not** prove that the model output is true, safe, complete, or independently verified. The verifier therefore returns `verification_status: NOT_VERIFIED` even after a valid signature.

## Signed payload

The `ai-output-attestation.v1.schema.json` contract is closed to unknown properties. The signature covers every field except `signature`. Prompt and response digests are lowercase SHA-256 over the exact UTF-8 bytes (or supplied byte arrays) captured by the gateway.

Canonical serialization profile `QQQ-CJ-1` sorts object keys by ECMAScript UTF-16 code-unit order, uses ECMAScript JSON string/number serialization, rejects non-finite numbers, accessors, sparse arrays, cycles, non-plain objects, symbols and non-enumerable properties. This is a deliberately restricted profile; cross-language implementations must pass shared canonicalization test vectors before interoperability is claimed. Do not label it RFC 8785/JCS certified without a conforming implementation and vectors.

## Verification order

1. Validate the closed record shape and timestamps.
2. Recompute prompt and response SHA-256 digests from the captured bytes.
3. Enforce issue-time skew, expiry and maximum lifetime.
4. Resolve `key_id` from a trusted registry; require active status and key validity interval.
5. Verify Ed25519 over canonical payload bytes.
6. Atomically consume `record_id` in a durable replay store.
7. Return attestation validity while preserving semantic status as `NOT_VERIFIED`.

Replay storage must provide a durable, atomic uniqueness constraint (for example a database transaction with a unique key and expiry handling). The in-memory test store is test-only and is not a production adapter. Key resolution must support controlled rotation, revocation, audit history and separation of signing and verification permissions. Private keys must remain in a KMS/HSM or approved secret service; they must never be committed to this repository.

## Independent semantic verification

A separate verifier evaluates content against task requirements, authoritative evidence, safety policy and human review requirements. Only that independent workflow may issue a separate verification decision. A gateway signature alone must never promote an AI output to `VERIFIED`.

## Implemented / not implemented

- Implemented in this PR: closed schema, canonical payload helper, SHA-256 content binding, Ed25519 verification, key-status checks, expiry/lifetime checks, atomic replay-store interface, fail-closed unit tests.
- Not implemented: production KMS/HSM signer, trusted key registry, durable replay database, independent semantic verifier, evidence-ledger adapter, operational monitoring, staging acceptance.
- Tests are authored but must be run by exact-head CI; no execution result is implied by source presence.
