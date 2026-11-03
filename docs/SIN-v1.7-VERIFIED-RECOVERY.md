# SIN v1.7 — Verified Recovery & Trust-Boundary Hardening

**Version:** 1.7.0-draft  
**Parent:** SIN v1.6 signed authorization  
**Release posture:** DRAFT / CI REQUIRED / INDEPENDENT REVIEW REQUIRED / PRODUCTION HOLD

## Change objective

Close the v1.6 recovery-manifest trust gap. The prior recovery path accepted a caller-provided `integrityVerified` boolean. The signed-approval recovery entry point now requires a signed manifest, independently resolved signing key and issuer identity, and a digest match against the actual backup bytes.

## Signed manifest contract

`SIN-RECOVERY-MANIFEST-v1` requires:
- manifest ID, target key ID, backup ID, SHA-256 of backup bytes;
- issuer subject ID and signing key ID;
- canonical Ed25519 signature over key ID, algorithm and complete payload;
- active, in-validity signing key whose subject matches the issuer and whose SPKI fingerprint matches the trust directory;
- independently active issuer identity with `BACKUP_CUSTODIAN` role and `SIN:BACKUP_MANIFEST` scope;
- issue/expiry window no longer than 24 hours, evaluated using the trusted-clock adapter at the recovery integration boundary (caller-supplied time is not trusted);
- byte-for-byte backup digest verification.
- the restore provider must return an immutable object version whose reported artifact digest exactly matches the verified manifest digest; otherwise recovery fails closed.

No caller-supplied integrity boolean is trusted by the v1.7 signed recovery entry point. Any missing adapter, provider exception, invalid signature, disabled issuer, revoked/expired key or backup digest mismatch fails closed.

## Verification

The v1.7 suite covers valid signed manifests, changed claims, backup tampering, inactive identity, revoked key, expired/future/overlong validity, and missing trust adapters. The aggregate workflow runs v1.5 cross-system, v1.6 authorization and v1.7 recovery-manifest suites on the exact PR head.

## Remaining security boundaries

- Adapters and cryptographic keys in tests are deterministic fixtures, not production identity or key custody.
- Backup bytes are supplied to the verifier by the caller; production must fetch them through an independently authorized immutable backup service and bind object version/retention metadata. The restore-provider response is now required to echo the verified digest and immutable object-version identifier.
- The legacy low-level `recoverKey` function remains a lower-level state-machine primitive. Production integrations MUST call `recoverKeyWithSignedApprovals` with verified manifest inputs and must not expose the primitive directly.
- No live KMS/HSM, authoritative identity provider, atomic replay datastore, external WORM audit store, trusted timestamp, live evidence API or production dashboard is connected.
- No operational recovery, key rotation, revocation propagation, restore, failover or disaster-recovery drill has been performed against production infrastructure.

## Required release gates

1. Independent security review of signature canonicalization, issuer/key lifecycle, backup object binding and recovery state transitions.
2. Replace test adapters with separately administered KMS/HSM, identity, immutable backup and replay-protection services.
3. Retrieve backup bytes and object-version metadata from the trusted backup service; verify retention lock and encryption metadata.
4. Execute concurrent replay, key rotation, revoked-issuer, backup tamper, partial restore, failover and audit-outage drills in isolated staging.
5. Connect the evidence API and dashboard only after server-side authorization, freshness, redaction and audit checks pass.
6. Record attributable reviewer disposition and signed operational approval before any release or production deployment.

## Authenticated revocation actor binding

The emergency-revocation entry point now requires `trust.authenticatedPrincipal.subjectId`, populated by server-side authentication middleware. A caller-supplied `actorId` is only accepted as a consistency assertion and is rejected when it differs from the authenticated subject. The authenticated subject is independently reloaded through the identity provider and must remain active. Approval independence checks and the key-status/audit event use this authenticated subject, not a request-supplied identity.

The application integration must ensure `authenticatedPrincipal` is created from a validated session or token and is never copied from request-body or query parameters. The repository tests use a deterministic fixture; this is not a production identity integration.

## Recovery actor and backup authorization hardening

Recovery now derives the requester exclusively from `trust.authenticatedPrincipal.subjectId`, revalidates that subject as ACTIVE through the identity provider, and rejects missing or mismatched caller context. The authenticated requester is recorded as `actorId` and `requesterId` in the key-state transition metadata.

The recovery manifest issuer must be distinct from the requester and all recovery approvers. The target key record must explicitly authorize the issuer through `backupCustodianIds`; absence of that allowlist fails closed. Each signed recovery approval must bind the exact `manifestId`, `backupId`, and `artifactSha256`. The low-level recovery state machine independently rechecks issuer independence, target-key custodian authorization, and approval-to-manifest binding before staging restore.

The production identity middleware and key-directory adapter must supply authoritative authenticated principal and target-key custodian policy. Test fixtures do not constitute production identity or key-custody integration.
