# SIN v1.5 — Cross-System Trust & Evidence Assurance

**Version:** 1.5.0-draft  
**Branch:** `feature/sin-v1.5-cross-system-trust`  
**Release posture:** DRAFT / CI REQUIRED / INDEPENDENT REVIEW REQUIRED / PRODUCTION HOLD

## Scope
This increment adds portable Ed25519/canonical-JSON interoperability checks, adapter contracts for independently governed key directory + identity provider + KMS/HSM, externally stored signed audit checkpoints, recovery/emergency-revocation orchestration, a common evidence contract for Q, Z, QZ, QQQ and SIN, and a read-only dashboard shell.

## Independent trust and KMS
The trust adapter cross-checks key state, algorithm, validity, identity status, role/scope and SPKI fingerprint across separately administered sources. Signing is delegated to a KMS/HSM adapter; private key bytes do not enter the policy layer. These are contracts and deterministic test doubles, not a live KMS/HSM or authenticated identity integration.

## Signed external checkpoints
A canonical checkpoint body is signed by a separately controlled Ed25519 signer and submitted to an external append-only store. Verification checks signature, body hash and previous-checkpoint linkage. A local hash or mock receipt does not prove WORM immutability, trusted time, retention or independent custody.

## Recovery and emergency revocation
Recovery requires a verified backup manifest, two distinct verified recovery approvers, a staged opaque key reference and transition to PENDING_REVALIDATION. It never returns private key material and does not reactivate a key for production. Emergency revocation requires independent incident authorization and an audit receipt. If revocation succeeds but audit confirmation fails, the result explicitly raises escalation.

Approval verified flags and manifest integrityVerified are upstream assertions. Production requires cryptographic proof from independent identity/trust systems, dual-control recovery drills, backup custody and tested revocation propagation.

## Unified evidence contract
Contract ID: `QZ-SIN-EVIDENCE-v1`. Records include system, claim, evidence type, semantic version, artifact URI + SHA-256, owner, status and creation time. VERIFIED records additionally require reviewer, review time and decision reference. Dashboard rows expose evidence ID, system, version, owner, reviewer and status; invalid records remain visible as INVALID.

## Test scope
Local tests cover canonical serialization and Ed25519 PEM/DER interoperability, tamper/malformed-key rejection, independent provider agreement, KMS signing interface, signed checkpoint linkage/tampering/store failures, recovery approval thresholds, emergency revocation, all five system identifiers and dashboard invalid-row handling. These are deterministic contract/unit tests, not cross-vendor certification or production integration.

## External production gates
1. Provision a real KMS/HSM with independently controlled trust anchors.
2. Connect an authoritative identity provider; test reviewer lifecycle, scopes, revocation and attributable audit.
3. Select a separately administered WORM/object-lock or transparency service; verify retention, legal hold and deletion controls.
4. Configure trusted timestamping and checkpoint key rotation/revocation.
5. Run restore and emergency-revocation drills in isolated staging with failure injection and recovery objectives.
6. Obtain independent security review and signed operational disposition.
7. Verify branch protections, secret handling, monitoring, incident response and release authorization.

No production keys, credentials, identity accounts, external audit stores or deployment environments are accessed or modified by this PR.
