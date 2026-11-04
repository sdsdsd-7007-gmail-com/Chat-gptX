# SIN v1.3 — Signed Evidence Integrity

**Document ID:** SIN-INT-003  
**Version:** 1.3.0-draft  
**Status:** IMPLEMENTED IN AN ISOLATED BRANCH / REVIEW REQUIRED  
**Branch:** `feature/sin-v1.3-evidence-integrity`  
**Release posture:** PRODUCTION HOLD

## 1. Objective

Add a small, dependency-free verification layer that checks two distinct properties:

1. **Artifact integrity:** the bytes supplied to the verifier hash to the SHA-256 digest declared in the evidence payload.
2. **Evidence attestation integrity:** an Ed25519 signature verifies over a deterministic canonical representation of the payload, key ID, and algorithm, using a key found in an explicitly supplied trust registry.

This work extends the SIN v1.2 governance proposal without changing PR #17 or PR #18. It is an isolated implementation proposal based on `main`; it does not import or assume that either unmerged PR has been accepted.

## 2. Verification contract

The signed payload requires:
- stable evidence and claim IDs;
- system and component version;
- artifact SHA-256 digest;
- canonical UTC observation timestamp;
- environment and result;
- distinct owner and reviewer identifiers;
- explicit decision text.

The signature envelope requires:
- `keyId`;
- `algorithm = Ed25519`;
- base64-encoded Ed25519 signature.

The signed bytes are UTF-8 canonical JSON for:
```json
{
  "algorithm": "Ed25519",
  "keyId": "<key-id>",
  "payload": { "...": "complete evidence payload" }
}
```

Canonicalization sorts object keys recursively and rejects undefined, non-finite, or non-plain-object values. The verifier rejects malformed payloads, unsupported algorithms, duplicate or unknown key IDs, inactive/untrusted keys, reviewer/key-subject mismatch, missing reviewer role, out-of-window keys, invalid signatures, unavailable artifact bytes, and digest mismatches.

## 3. Trust registry requirements

The verifier accepts a trust registry as an explicit input. Each entry must contain:
- unique `keyId`;
- `subjectId` matching the payload reviewer ID;
- Ed25519 public key in PEM form;
- `INDEPENDENT_REVIEWER` role;
- explicit `trusted: true` and `status: ACTIVE`;
- `validFrom` and `validUntil` timestamps.

The registry is a trust anchor and must be governed outside the evidence being verified. It must not be generated or updated by the signer whose evidence is under review. Key enrollment, identity proofing, secure key custody, rotation, revocation publication, and reviewer authorization require separate controlled processes and independent approval.

**Important:** a key-to-subject mapping is not proof of a real-world person's identity. This module only verifies that the signature matches a key that the caller's supplied trust registry currently labels as trusted and authorized. The quality and governance of that registry remain external dependencies.

## 4. Test coverage

The accompanying Node built-in test suite covers:
- deterministic canonicalization and rejection of unsafe JSON values;
- actual artifact hashing and digest mismatch;
- valid Ed25519 signature verification;
- payload tampering;
- artifact tampering;
- unknown and duplicate key IDs;
- revoked/untrusted keys;
- reviewer identity mapping and reviewer role;
- key validity window;
- owner/reviewer separation;
- malformed timestamps and unsupported algorithms;
- missing trust registry and malformed envelopes.

CI is configured to check out the exact pull-request head SHA and run the test file using Node's built-in test runner. A green result proves only that these tests passed against that exact commit.

## 5. Security boundaries and limitations

This module does **not**:
- independently establish a human's real-world identity;
- provision, certify, or protect signing keys;
- fetch artifacts from external storage or prove that a caller supplied the authoritative artifact;
- verify certificate chains, hardware-backed keys, timestamps from a trusted timestamp authority, or transparency logs;
- provide a durable append-only audit ledger;
- enforce GitHub branch protection or review policy;
- establish live Q, Z, QZ, QQQ, database, cloud, or staging integration;
- authorize deployment, release, or autonomous operation.

The caller must obtain artifact bytes from a trusted, access-controlled source and supply a trust registry whose provenance and freshness are independently governed. A successful result has scope `CRYPTOGRAPHIC_INTEGRITY_ONLY`, not operational approval.

## 6. Required next assurance steps

1. Independent code review of canonicalization, signature handling, key validity and error behavior.
2. Independent security/privacy review of trust-registry governance, identity proofing, key custody, revocation, audit retention and artifact acquisition.
3. Negative/fuzz testing and cross-runtime interoperability tests using independently generated Ed25519 test vectors.
4. Verify exact-head CI and retain run URL, commit SHA, and raw logs.
5. Add an externally governed key enrollment/revocation process only after its owner, authorization model, recovery and audit controls are defined.
6. Reconcile this branch with PR #18 and the repository's actual protection/ruleset configuration before any merge decision.

No acceptance criterion is promoted to PASS merely because the design or code exists. Independent review remains pending. Production remains HOLD.
