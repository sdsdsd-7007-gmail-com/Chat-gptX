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
| KMS/HSM | `getKeyMetadata`, `sign`, `verify`; non-exportable private keys; expected key pin (`keyArn`, application-managed `keyVersion`, `keySpec`, `keyUsage`, `signingAlgorithm`, `messageType`, `keyPolicyDigest`) | Returned metadata must match the independently supplied expected pin: `ECC_NIST_EDWARDS25519`, `SIGN_VERIFY`, `Enabled`, `ED25519_SHA_512`, `RAW`, exact key ARN/version and canonical policy digest; key policy export, provider evidence, rotation/disable/revoke tests, separation of duties |
| Trusted Clock | `now()` backed by monitored trusted time; explicit uncertainty/health reporting | Time-source configuration, drift/uncertainty threshold, loss-of-sync fail-closed test |
| Atomic Nonce Store | `consume(nonce, context)` with one atomic compare-and-set/transaction; issuer-scoped nonce uniqueness and signed context binding | Reuse the same issuer/nonce across changed subject/action/resource contexts and prove rejection; retain consumed records beyond request expiry plus clock/failover uncertainty; TTL is cleanup only; concurrent duplicate-consume test, stale-writer epoch rejection, durability and outage behavior |
| Immutable Backup | `getObjectVersion`, `readObject`, `verifyRetention`; exact version ID, digest, retention lock and encryption metadata | Object-lock/WORM policy, version pinning, digest verification, SSE-KMS replication opt-in and destination key permissions, encrypted replica read-back, backup-key deletion protection and independent administration, tamper/delete denial, restore after key disablement/rotation and recovery-account outage |
| WORM Audit Storage | `append`, `verifyRetention`; append-only records, immutable retention and attributable actor metadata | Compliance-mode default retention or mandatory per-object retention; verify retention on the exact stored version before append succeeds; append/read-back verification, deletion-denial test, audit outage behavior |
| Trusted Timestamp | `stamp`, `verify`; independent timestamp authority and verifiable receipts | TSA trust chain, timestamp token validation, outage and invalid-token tests |

The executable preflight in `src/sin/production-adapter-preflight.mjs` validates adapter shape, every required method, staging metadata, explicit atomicity/retention attestations and health checks. Each provider health check has a finite 5-second deadline; timeout, exception or unhealthy response fails closed, and the deadline timer is cleared on settlement. This is a contract gate, not proof that a provider is genuine or independently trustworthy. A passing result deliberately keeps `releaseAllowed=false`.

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
2. **KMS/HSM:** sign/verify; key-version pinning; rotation; disabled/revoked key; denied export; unavailable HSM; policy-denied operation.
3. **Clock:** normal offset; drift beyond threshold; source unavailable; backward/ambiguous time; ensure privileged operations fail closed.
4. **Nonce/replay:** duplicate nonce from concurrent workers and regions; process restart; store failover; timeout/uncertain commit; prove at-most-once acceptance.
5. **Backup/recovery:** verify manifest and digest against fetched immutable object version; retention-lock check; corrupted bytes; wrong version; partial restore; restore into isolated target; verify post-restore key state and audit trail.
6. **WORM audit/TSA:** append and read-back; retention verification; deletion denial; tampered record; timestamp receipt verification; audit/TSA outage.
7. **Failover:** isolate each provider in turn; test regional failover and recovery; verify no bypass of authentication, time, nonce, approval, audit or immutable-version checks.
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
- [ ] WORM audit retention and trusted timestamp validation pass.
- [ ] Recovery, failover, rollback and provider-outage drills pass with evidence.
- [ ] Independent human security review is approved with no unresolved critical/high findings.
- [ ] Attributable operational approval is recorded against the exact release SHA.
- [ ] Monitoring, alerting, on-call ownership and rollback are verified.
- [ ] Production credentials are provisioned outside Git and deployment is separately authorized.

## Current verified state

- v1.7 PR #28 remains the parent trust-hardening proposal and has exact-head CI evidence recorded in that PR.
- v1.8 adds adapter preflight contracts and documentation only. Contract tests cover every required method independently and prove that a never-settling health check times out without opening the release gate.
- Test fixtures are not live integrations. No staging drill, production recovery, failover, human security approval or operational sign-off is claimed by this change.
- Keep the PR in draft until real staging providers and reviewer/approver identities are supplied and their evidence is attached.
