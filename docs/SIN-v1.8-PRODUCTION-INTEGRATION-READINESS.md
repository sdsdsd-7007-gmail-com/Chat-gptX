# SIN v1.8 — Production Integration Readiness

**Status:** DRAFT / CONTRACTS-ONLY / NO LIVE PROVIDERS CONNECTED / PRODUCTION HOLD  
**Parent:** SIN v1.7 verified recovery  
**Branch:** `sin-v1.8-production-integration-readiness`

## Purpose

Define verifiable adapter contracts and operational gates for replacing deterministic fixtures with separately administered infrastructure. This change does not provision vendor accounts, create credentials, deploy services, or claim a successful recovery/failover drill.

## Required provider boundaries

| Boundary | Required contract | Evidence required before acceptance |
|---|---|---|
| Identity Provider | Server-validated principal; `getPrincipal(subjectId)`; active/disabled state, roles, scopes, issuer and audience validation | OIDC/SAML configuration review, issuer/audience allowlist, token signature and expiry tests, revocation/disablement test, attributable identity mapping |
| KMS/HSM | `getKeyMetadata`, `sign`, `verify`; non-exportable private keys; expected key pin (`keyArn`, application-managed `keyVersion`, `keySpec`, `keyUsage`, `signingAlgorithm`, `messageType`, `keyPolicyDigest`) | Returned metadata must match `expectedKeyPins.keyManagement` supplied separately to `preflightProductionAdapters(adapters, expectedKeyPins)` from protected, independently approved deployment configuration (never from the adapter or request): `ECC_NIST_EDWARDS25519`, `SIGN_VERIFY`, `Enabled`, selected `ED25519_SHA_512`, selected `RAW`, exact key ARN/version and canonical policy digest; adapter signing wrapper must enforce that selected mode on each Sign call; key policy export, provider evidence, rotation/disable/revoke tests, separation of duties |
| Trusted Clock | `now()` backed by monitored trusted time; explicit uncertainty/health reporting | Time-source configuration, drift/uncertainty threshold, loss-of-sync fail-closed test |
| Atomic Nonce/Outbox Store | `transactAcceptance`, `getAcceptanceOutbox`, `markLedgerCommitted`, `listAcceptanceRecords`, `fenceAndDrainWriter`, `suspendTtlCleanup`; one atomic nonce + outbox transaction with issuer-scoped uniqueness and signed context binding | Reuse the same issuer/nonce across changed subject/action/resource contexts and prove rejection; retain consumed records beyond request expiry plus clock/failover uncertainty; TTL is cleanup only; concurrent duplicate-consume test, stale-writer epoch rejection, durability and outage behavior |
| Immutable Backup | `getObjectVersion`, `readObject`, `verifyRetention`; exact version ID, digest, retention lock and encryption metadata | Object-lock/WORM policy, version pinning, digest verification, SSE-KMS replication opt-in and destination key permissions, encrypted replica read-back, backup-key deletion protection and independent administration, tamper/delete denial, restore after key disablement/rotation and recovery-account outage |
| WORM Audit Storage | `appendOrGet`, `verifyRetention`, `listAcceptanceEvents`; deterministic acceptance-ID idempotency, exact-version retention and independently enumerable events | Compliance-mode default retention or mandatory per-object retention; verify retention on the exact stored version before append succeeds; append/read-back verification, deletion-denial test, audit outage behavior; CloudTrail organization-trail S3 object data-event selectors covering audit-bucket `PutObject`, `DeleteObject` and `PutObjectLockRetention`, plus management-event coverage for trail, selector, bucket Object Lock and versioning changes |
| Trusted Timestamp | `stamp`, `verify`; independent timestamp authority and verifiable receipts | TSA trust chain, timestamp token validation, outage and invalid-token tests |

The executable APIs are `preflightProductionAdapters(adapters, expectedKeyPins)`, `createAcceptanceRecord`, `publishApprovalAcceptance`, `retryPendingAcceptance`, `reconcileAcceptanceEvidence`, and `createApprovalAcceptanceCoordinator`. The caller must source `expectedKeyPins.keyManagement` from protected, independently approved deployment configuration or a signed release manifest; provider adapters and request data are untrusted and cannot define their own expected key. The preflight validates adapter shape, every required method (including durable outbox lookup and reconciliation capabilities), staging metadata, explicit atomic nonce+outbox/retention attestations and health checks. Provider health checks and the KMS key-metadata lookup each have a finite 5-second deadline; timeout, exception or unhealthy response fails closed, and deadline timers are cleared on settlement. This is a contract gate, not proof that a provider is genuine or independently trustworthy. A passing result deliberately keeps `releaseAllowed=false`.

## Secrets and identity hygiene

- Never commit API keys, private keys, HSM PINs, client secrets, recovery codes, backup credentials, or production tokens.
- Provision credentials only in the approved secret manager / GitHub Actions environment secrets; use OIDC workload identity where supported.
- Use distinct staging and production identities, projects, key rings, buckets and audit destinations.
- Apply least privilege, short-lived credentials, rotation, dual control and break-glass logging.
- Do not expose KMS signing, backup restore, nonce consumption or WORM mutation endpoints to browser clients.
- Production principal context must be constructed only by validated server-side authentication middleware; never trust request-body identity claims.

## Staging execution plan

Run only against isolated staging resources and synthetic, non-sensitive test keys/data. Record the run ID, exact application commit, provider versions, region, operator, reviewer, timestamps, evidence URIs and outcome.

1. **Identity:** valid token; invalid signature; wrong issuer/audience; expired token; disabled user; role/scope mismatch; stale session; identity-provider outage.
2. **KMS/HSM:** sign/verify using `ED25519_SHA_512` and `MessageType=RAW`; compare exact expected key ARN, application-managed key-version label, `ECC_NIST_EDWARDS25519`, `SIGN_VERIFY`, enabled state, signing algorithm and canonical key-policy digest; test missing/mismatched metadata, stalled metadata lookup, rotation, disabled/revoked key, denied export, unavailable HSM and policy-denied operation.
3. **Clock:** normal offset; drift beyond threshold; source unavailable; backward/ambiguous time; ensure privileged operations fail closed.
4. **Nonce/replay:** same issuer+nonce reused with changed subject/action/resource/audience/request digest; concurrent duplicate consumes from independent workers; process restart; uncertain write outcome; verify retention through expiry plus clock-skew/failover uncertainty and that TTL is cleanup only. If using DynamoDB global tables, document MREC asynchronous replication as a standby copy only; do not assume a promoted replica contains every accepted nonce. During failover, disable privileged actions; revoke the old writer role and route; invoke the attributable `fenceAndDrainWriter` barrier; drain every WORM publisher and retry worker; block all new `markLedgerCommitted` transitions; wait for in-flight operations to reach definitive terminal outcomes; and record the barrier actor, timestamp, writer epoch and final checkpoint. Only then reconcile nonce/outbox state against the independently enumerated WORM acceptance ledger using a verified monotonic sequence/checkpoint and digest chain, including explicit disposition of every `PENDING` row. Never mark an unpublished nonce as accepted. Prove completeness before enabling approvals. If completeness cannot be proven, keep approvals disabled until the maximum lifetime of every potentially unreplicated request/nonce plus clock uncertainty and safety margin has elapsed. Increment the authoritative `writerEpoch`, prove a stale epoch is rejected, then activate one new writer. Do not run simultaneous regional writers; do not claim MRSC supports the required transactional design.
5. **Backup/recovery:** write an SSE-KMS-encrypted synthetic object to the source bucket; confirm replication opt-in is enabled, the destination-account/Region symmetric customer-managed key is used, source `kms:Decrypt` and destination `kms:Encrypt` permissions are least-privilege, and the replica arrives and can be read/restored. Verify manifest and SHA-256 against the exact immutable object version; test Compliance retention, corrupted bytes, wrong version, partial restore, key disablement/rotation and recovery-account unavailability; restore only into an isolated target and verify post-restore key state and audit trail.
6. **WORM audit/TSA/CloudTrail:** append and read-back; prove Compliance-mode default retention or mandatory per-object retention is set before append; verify `GetObjectRetention` (or equivalent) against the exact stored version and retain-until date; read back the deployed CloudTrail organization-trail advanced event selectors and independently verify audit-bucket S3 object data-event coverage for `PutObject`, `DeleteObject` and `PutObjectLockRetention`, plus management write-event coverage for trail/selector and bucket retention/versioning changes; generate synthetic writes, deletes and retention-change events and confirm delivery into the protected organization-trail log destination; deletion denial; tampered record; RFC 3161 token signature, chain, nonce and imprint validation; audit/TSA/CloudTrail delivery outage.
7. **Identity/failover:** test Cognito secondary-pool limits explicitly: no sign-up/user creation, password reset, profile edit or TOTP MFA; a federated user must previously have signed in to the primary pool. Disable unsupported flows during failover. TOTP-enrolled users must use the approved failover-safe federated IdP factor or be denied privileged actions; never downgrade MFA. Verify recovery approval uses IAM Identity Center and does not rely on Cognito user-pool writes or TOTP. Operator access through IAM Identity Center must be tested independently. Isolate each provider in turn and verify no bypass of authentication, time, nonce, approval, audit or immutable-version checks.
8. **End-to-end recovery:** two distinct approvers, requester/issuer separation, exact manifest/backup/digest binding, immutable restore version, post-restore validation and complete evidence chain.
9. **Rollback:** abort staged recovery, preserve original key state, reconcile partial writes, and demonstrate that retries cannot replay consumed approvals/nonces.

For every drill capture expected vs actual behavior, pass/fail, evidence checksum, logs/traces, residual risk, owner and corrective action. Do not run destructive tests against production or real user data.

## Human security review and operational authorization

Required independent reviewers must be named by the repository owner/organization; an automated reviewer is not a substitute. Reviewer disposition must identify:
- reviewer identity and independence;
- exact commit SHA and PR;
- files/protocols reviewed and threat model;
- findings with severity, evidence and remediation;
- explicit accepted/deferred/rejected disposition for each finding;
- signature or attributable GitHub identity and review timestamp.

Operational approval must be a separate attributable record signed by the designated service owner and security approver, covering staging evidence, rollback plan, monitoring, incident contacts, recovery objectives and residual risks. No self-approval by the implementer.

## Release gates (all mandatory)

- [ ] Real staging Identity Provider connected and independently validated.
- [ ] KMS/HSM key operations and key lifecycle tests pass.
- [ ] Trusted clock source and drift fail-closed test pass.
- [ ] Atomic nonce/replay store concurrency and failover tests pass.
- [ ] Immutable backup versioning, retention lock and restore tests pass.
- [ ] WORM audit retention and trusted timestamp validation pass.\n- [ ] CloudTrail organization-trail selector read-back, audit-bucket object-event coverage and end-to-end log delivery are verified in staging.
- [ ] Recovery, failover, rollback and provider-outage drills pass with evidence.
- [ ] Independent human security review is approved with no unresolved critical/high findings.
- [ ] Attributable operational approval is recorded against the exact release SHA.
- [ ] Monitoring, alerting, on-call ownership and rollback are verified.
- [ ] Production credentials are provisioned outside Git and deployment is separately authorized.

## Current verified state

- v1.7 PR #28 remains the parent trust-hardening proposal and has exact-head CI evidence recorded in that PR.
- v1.8 now includes an executable acceptance-ledger protocol: authenticated issuer, tenant, subject, action, resource, audience, nonce, timestamps and writer epoch are bound into a deterministic acceptance record; nonce + outbox persistence is a single required atomic adapter operation; WORM append is idempotent by acceptance ID; exact object-version Compliance retention is checked; and approval success is withheld until the outbox is marked ledger-committed. A retry path handles a durable pending outbox without recreating the nonce. Reconciliation fences/drains the writer, suspends TTL cleanup, compares strongly consistent authoritative records with independently enumerated WORM events, and emits a deterministic manifest digest. Synthetic tests cover both crash windows, retention mismatch, missing/extra/duplicate/pending/mismatched evidence and stale writer epochs. These tests validate the protocol and mocks, not live AWS transaction semantics.
- Test fixtures are not live integrations. No live AWS/DigiCert adapters, staging drill, production recovery, regional failover, independent human security approval or operational sign-off is claimed by this change.
- Keep the PR in draft until real staging providers and reviewer/approver identities are supplied and their evidence is attached.


## Approved minimum WORM retention horizon — executable contract

The acceptance coordinator now requires a separately injected, independently approved `retentionPolicy`; the approval payload and provider adapter cannot supply or override it. The policy must contain `approved: true`, a stable `policyId`, and non-negative safe-integer millisecond values for `nonceRetentionMs`, `maxOutboxLifetimeMs`, `maxClockSkewMs`, `maxFailoverUncertaintyMs`, and `safetyMarginMs`. Nonce retention and outbox lifetime must both be positive.

For each acceptance record, the minimum required retain-until timestamp is the maximum of:
- `expiresAt + maxClockSkewMs + maxFailoverUncertaintyMs + safetyMarginMs`;
- `issuedAt + nonceRetentionMs + safetyMarginMs`;
- `issuedAt + maxOutboxLifetimeMs + safetyMarginMs`.

Publication, retry, and reconciliation fail closed unless the exact WORM object version is in Compliance mode and its verified retain-until timestamp is at or beyond that computed horizon. Reconciliation recomputes the requirement from each stored acceptance record. This is a policy-enforcement contract, not approval of a real retention duration: an authorized security/compliance owner must approve the actual duration values in protected deployment configuration before staging. The synthetic test fixture's values are test-only and MUST NOT be copied into a production policy without formal approval.

The coordinator must be constructed with the trusted deployment policy, for example `createApprovalAcceptanceCoordinator({ nonceOutboxStore, wormAudit, retentionPolicy: approvedDeploymentPolicy })`. Do not construct this policy from request fields, repository-controlled untrusted inputs, or adapter self-attestation. The executable contract still does not provision AWS resources or prove live Object Lock behavior.


## Authorization and trusted-time hardening checkpoint

Recovery and emergency-revocation approval verification now bind signed attestations to both the authoritative target key's tenant and a separately configured relying-party audience (`trust.approvalAudience`). Recovery additionally requires the authenticated requester to belong to the target key's tenant. Missing target-tenant or trusted audience context fails closed. Each durable acceptance continues to bind the SHA-256 digest of the complete signed attestation, including recovery manifest, backup and artifact claims.

WORM publication, pending retry and reconciliation now require an injected trusted clock. A missing, throwing or malformed clock fails closed; Compliance retention must be strictly later than trusted current time and at least the computed minimum retention horizon. Retention duration arithmetic rejects unsafe sums and timestamps outside the supported Date range.

The synthetic test store now models an atomic active-writer-epoch comparison, changed-context concurrent issuer/nonce replay, altered WORM payload rejection, mismatched committed object-version rejection, and trusted-clock failure. These tests validate the application contract and mocks only; the production adapter must implement these checks atomically and obtain trusted time from an independently governed source.


## SIN v1.8 AWS adapter implementation update

The branch now includes AWS SDK for JavaScript v3 adapter implementations in `src/sin/aws-v1.8-adapters.mjs`. The module accepts already-configured AWS SDK clients and command constructors, so the application can supply its approved SDK clients without introducing a dependency on long-lived credentials into this repository.

- **DynamoDB DocumentClient:** single-table layout with a writer-control item, issuer-scoped nonce item and acceptance-outbox item. `TransactWriteCommand` condition-checks the authoritative writer epoch and atomically inserts nonce plus outbox. The commit marker uses a second transaction to condition-check the same active writer epoch and conditionally change only the exact outbox row from `PENDING` to `LEDGER_COMMITTED`. Strongly consistent reads and paginated strongly consistent scans are used for the outbox. The adapter verifies that DynamoDB native TTL is disabled and delegates manual-cleaner retention verification and suspension to an independently controlled TTL controller.
- **S3 Object Lock:** deterministic acceptance object key, canonical JSON payload, SHA-256 checksum, `IfNoneMatch: "*"`, explicit `COMPLIANCE` mode and the persisted minimum retain-until date at upload. Idempotent retries read and compare the exact existing object version. Retention is fetched with `GetObjectRetention` for the exact returned version ID. Independent enumeration uses `ListObjectVersions` plus exact-version reads and fails on delete markers or incomplete pagination.
- **CloudTrail:** read-only verification of the configured trail ARN, organization-trail flag, multi-Region flag, home Region, log-file validation and active logging status. It validates S3 object data-event coverage for `PutObject`, `DeleteObject` and CloudTrail's S3 Object Lock retention event name `PutObjectLockRetention`, plus management-event coverage needed to monitor Object Lock bucket configuration and CloudTrail control-plane changes. It does not silently change the account's trail selectors.
- **Release preflight:** additionally requires the nonce retention-configuration check and independently expected CloudTrail trail ARN, audit bucket and home Region. A passing adapter preflight still returns `releaseAllowed: false`; staging drills, independent review and operational approval remain separate release gates.

The acceptance outbox now pins `retentionPolicyId` and `requiredRetainUntil` in the same atomic transaction as nonce consumption. The exact values are included in the WORM event digest and must match on retry and reconciliation. A policy-version mismatch fails closed. Publication, retry and reconciliation re-read trusted time after exact-version retention verification; reconciliation performs one final trusted-time check after all evidence is scanned.

### Validation boundary — not a live AWS assertion

The added AWS adapter tests use fake AWS SDK clients and command classes. They validate transaction shapes, conditions, version-specific S3 calls, idempotency and CloudTrail selector parsing; they do **not** prove that an AWS account, bucket, table, IAM policy, organization trail, KMS key or replication path has been provisioned correctly. No live AWS account credentials or staging environment were available through this GitHub session. The CloudTrail verifier and staging drill requirements must be run in the actual security/staging accounts before approval. Do not treat mock tests or adapter health checks as evidence of a completed AWS recovery drill.
