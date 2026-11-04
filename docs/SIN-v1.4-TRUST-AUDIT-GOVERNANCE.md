# SIN v1.4 — Trust Governance, Evidence Review and Verifiable Audit

**Document ID:** SIN-GOV-004  
**Version:** 1.4.0-draft  
**Branch:** `feature/sin-v1.4-trust-audit-governance`  
**Status:** implementation proposal; independent review required  
**Release posture:** PRODUCTION HOLD

## Scope

This isolated branch adds policy primitives for key lifecycle, reviewer authorization, evidence decisions and hash-linked audit snapshots. It is based on `main` and includes its own local copy of the signed-evidence verifier so it does not import or depend on unmerged PR #20. It does not assume PR #17, #18 or #20 has been merged.

## Key lifecycle

Allowed transitions are explicit: REQUESTED → ACTIVE or REJECTED; ACTIVE → SUSPENDED, REVOKED or EXPIRED; SUSPENDED → ACTIVE or REVOKED; EXPIRED → REVOKED. REJECTED and REVOKED are terminal. Activation requires two distinct, verified SECURITY_APPROVER approvals, neither the requester nor the key subject, plus a valid fingerprint and bounded validity window. Other lifecycle transitions require a distinct verified KEY_CUSTODIAN approval. These are policy checks over caller-supplied identity assertions, not identity proof.

## Reviewer authorization and evidence decisions

Reviewer authorization checks active/verified status, the INDEPENDENT_REVIEWER role, explicit scope, validity window, revocation and owner/reviewer separation. Evidence decisions require a successful SIN v1.3 integrity result, a permitted decision value and a reasoned rationale. The output is scoped to evidence review only; it cannot release software or authorize production operations.

## Verifiable audit snapshot

Each audit event includes a monotonically increasing sequence, previous-event hash and SHA-256 hash of its event envelope. Verification detects content edits, reordered events, missing links and sequence gaps. The implementation returns a new array and does not mutate the input snapshot.

**Critical limitation:** a hash chain alone is not immutable storage. An attacker able to rewrite the entire ledger can recompute all hashes. Production assurance requires externally controlled append-only/WORM storage, access separation, signed checkpoints or an independently operated transparency service, trusted time and retention/backup controls.

## Compatibility and negative testing

Node built-in tests cover lifecycle transitions, separation of duties, reviewer scope and validity, integrity-gated decisions, audit-chain verification and tamper detection. These tests validate this implementation's policy logic only. They do not establish interoperability with a deployed identity provider, KMS/HSM, certificate authority, trusted timestamp service, external audit store or another implementation. Independent cross-runtime test vectors and integration tests remain required.

## External controls still required

- Governed identity proofing and reviewer onboarding/offboarding.
- KMS/HSM-backed key generation, storage, rotation and revocation publication.
- Independent approval and emergency recovery procedures.
- Immutable external audit storage and signed periodic checkpoints.
- Trusted timestamping, monitoring, retention, backup and incident response.
- Independent technical, security/privacy and operational reviews.
- Repository protection/ruleset verification and owner-authorized release.

No live service is connected by this PR. No keys are provisioned, no identities are verified, no external ledger is created, and no deployment is authorized.
