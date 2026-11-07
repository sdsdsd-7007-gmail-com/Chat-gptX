# QQQ Trusted Approval and Durable Execution Integration

**Document ID:** QQQ-TRUSTED-EXECUTION-INTEGRATION-001  
**Version:** 1.0.0-draft  
**Status:** SYNTHETIC CI + WORM LIFECYCLE CONTRACTS ADDED · LIVE STAGING NOT VERIFIED · PRODUCTION HOLD  
**Shared trust parent:** SIN v1.8 approval-acceptance / DynamoDB / S3 Object Lock / CloudTrail contracts  
**Branch parent:** `sin-v1.8-cloudtrail-selector-hardening-20261105`

## 1. Decision and scope

QQQ now has an integration layer that consumes the shared signed-approval and durable acceptance components instead of creating a second cryptographic trust stack.

The implementation adds two distinct durable records:

1. **Approval acceptance:** the shared SIN v1.8 acceptance coordinator atomically consumes an issuer-scoped nonce with its publication outbox, then requires verified WORM retention before reporting approval acceptance as final.
2. **QQQ action execution:** a separate QQQ execution record and action outbox are created atomically only after a verified QQQ approval set exists. Dispatch uses a stable execution ID as the target idempotency key and an increasing worker fencing token.

These are different outboxes with different meanings. A successfully published approval-acceptance record does not, by itself, prove that a QQQ action was executed.

## 2. Implemented files

- `src/qqq/trusted-execution.mjs`
  - Resolves the requester from server-authenticated identity context.
  - Loads the target and action policy from trusted adapters, not from proposal claims.
  - Binds requester issuer/subject, distinct approver issuer/subject pairs, tenant, action, target, audience, staging environment, repository ID, source commit, build-artifact digest, configuration version, policy version, proposal digest and evidence-manifest digest.
  - Canonicalizes and persists the approved proposal content (maximum 64 KiB) with its SHA-256 content digest; dispatch verifies the stored content against the WORM-bound digest and passes the verified content to the target adapter.
  - Requires the policy-defined number of distinct approvers (at least two) and uses the shared Ed25519 verifier.
  - Corrects the shared acceptance call's issuer field using the authoritative approver principal lookup.
  - Does not treat caller-supplied booleans, identity strings or approval arrays as verified provenance.
- `src/qqq/execution-audit-ledger.mjs`
  - Adds a separate QQQ execution lifecycle ledger over the shared S3 Object Lock WORM adapter.
  - Emits immutable `ACCEPTED`, `WORKER_CLAIMED`, `TARGET_APPLIED`, `COMPLETED` and `RECONCILIATION_REQUIRED` events.
  - Uses deterministic event IDs, canonical event digests, a separately approved retention policy, trusted time and exact-object-version Compliance retention verification.
  - Independently enumerates the dedicated WORM prefix, verifies every event digest and retention version, and reconciles the event manifest against the durable execution state.
- `src/qqq/dynamodb-execution-outbox.mjs`
  - Adds an AWS SDK v3 DynamoDB DocumentClient adapter for QQQ action execution.
  - The acceptance transaction condition-checks the active writer epoch and exact target tenant/environment/repository/config version, then writes one schema-allow-listed execution record and one action-outbox row in the same transaction.
  - Reconciliation writes retain state/worker/fencing-token/writer-epoch conditions without depending on a still-valid lease; transaction cancellations are treated as condition failures only when cancellation reasons confirm that classification.
  - Execution claim, completion and reconciliation transitions are guarded by writer epoch, worker identity, lease and fencing token.
- `test/qqq-trusted-execution.test.mjs`
  - Uses real in-process Ed25519 key pairs and synthetic principals to exercise the approval boundary.
  - Exercises replay-safe acceptance and action dispatch, idempotency lookup and uncertain-outcome quarantine.
- `test/qqq-dynamodb-execution-outbox.test.mjs`
  - Checks the DynamoDB transaction shape, target-version conditions, writer fencing, acceptance-audit marker and idempotent read-back using fake SDK clients.
- `test/qqq-execution-audit-ledger.test.mjs`
  - Tests WORM append idempotency, trusted time, Compliance retention, event digest integrity, independent enumeration and execution-state reconciliation.

## 3. Independent QQQ WORM execution audit

The QQQ lifecycle ledger is a separate audit stream from the shared SIN approval-acceptance ledger. It uses the existing `createS3ObjectLockWormAdapter` from the shared SIN v1.8 base and must be configured with a dedicated S3 Object Lock bucket or isolated prefix, for example:

```js
const qqqWormAudit = createS3ObjectLockWormAdapter({
  client: approvedS3Client,
  commands: approvedS3CommandConstructors,
  bucketName: approvedAuditBucketName,
  prefix: 'qqq/execution-lifecycle',
  environment: 'staging'
});

const qqqExecutionAudit = createQqqExecutionAuditCoordinator({
  wormAudit: qqqWormAudit,
  trustedClock: approvedTrustedClock,
  retentionPolicy: approvedQqqAuditRetentionPolicy
});
```

The policy is supplied by separately protected deployment configuration, not by proposal input or the adapter. It requires `approved: true`, `environment: 'staging'`, a versioned `policyId`, `auditRetentionMs`, `maxClockSkewMs`, `maxFailoverUncertaintyMs` and `safetyMarginMs`. No retention duration in this repository is an approved production default.

Each event binds the execution ID, request/proposal/evidence digests, tenant, target, action, environment, repository, exact source commit, build digest, config/policy versions, audience, approver-acceptance IDs, writer epoch, fencing token, actor, event sequence and trusted event time. Raw target result values are not copied into the audit event; a canonical digest is recorded instead.

The event writer verifies `appendOrGet`, then checks Compliance retention on the exact returned S3 object version, then repeats the trusted-time check. The acceptance event is also recorded in the DynamoDB action outbox as `AUDIT_COMMITTED`; a claim is rejected until this marker is verified. This prevents an execution from being dispatched merely because the durable action row exists.

The retry path `retryQqqAcceptanceAudit` recovers a durable accepted execution if WORM publication or the marker write was temporarily unavailable. Terminal and reconciliation events use deterministic IDs and the persisted transition timestamp so retries resolve to the same immutable object rather than create a second meaning.

The independent `reconcileQqqExecutionAudit` function enumerates the dedicated WORM prefix, checks event IDs/digests, retention on exact versions, required lifecycle event relationships and consistency with the current durable execution state. A completed execution without matching claim, target-applied and completed evidence fails reconciliation.

The shared CloudTrail adapter must separately verify organization-trail coverage for the QQQ audit bucket, including S3 object writes/deletes and Object Lock retention changes. The QQQ WORM adapter and coordinator do not provision buckets, retention policy, KMS keys, IAM roles, CloudTrail trails or credentials.

## 4. Execution state model

```text
REQUEST + CONTENT-ADDRESSED EVIDENCE
              |
              v
SERVER IDENTITY + TARGET + POLICY READ
              |
              v
2+ DISTINCT SIGNED APPROVALS
              |
              v
SHARED NONCE + WORM ACCEPTANCE LEDGER
              |
              v
QQQ ATOMIC EXECUTION + ACTION OUTBOX
              |
              v
FENCED WORKER CLAIM
              |
              v
TARGET IDEMPOTENCY LOOKUP
       |              |
       | APPLIED      | NOT_APPLIED
       v              v
REUSE RESULT       APPLY ONCE
       |              |
       +-------+------+
               |
               v
      FENCED COMPLETION
               |
      UNKNOWN / ERROR
               |
               v
 RECONCILIATION_REQUIRED
   (no blind re-application)
```

The target adapter must enforce idempotency on the stable execution ID, verify the received proposal content against `proposalContentDigest`, compare-and-swap the current target version against the approved `configVersion`, verify tenant/environment/repository scope, and reject stale writer/fencing tokens at the actual mutation boundary. The dispatcher accepts a successful apply response only when the target adapter echoes the exact proposal-content digest. Those target-side atomic guarantees are adapter obligations, not proven by the in-memory tests. If the target outcome cannot be determined, the execution is held for reconciliation; the dispatcher does not blindly submit the mutation again.

## 5. DynamoDB table contract

The QQQ execution adapter expects these item shapes in one single-table design:

- Writer control: `pk=WRITER#GLOBAL, sk=CONTROL`, with an active `writerEpoch`.
- Target control: `pk=TARGET#<targetId>, sk=STATE`, with `status`, `tenantId`, `environment`, `repositoryId` and `configVersion`.
- Execution record: `pk=EXECUTION#<executionId>, sk=RECORD`.
- Action outbox: `pk=EXECUTION#<executionId>, sk=OUTBOX`.

The acceptance transaction condition-checks the writer and target records and inserts the execution and outbox rows. The worker state transitions are separately conditional and are tied to the same active writer epoch. Use one authoritative writer Region. A replicated copy is not permission to activate a second writer.

The adapter receives an already-authorized DynamoDB DocumentClient and SDK command constructors. It does not create AWS accounts, tables, IAM roles, credentials, keys or network access. The shared SIN adapter separately handles approval nonce/outbox acceptance and WORM audit publication. The QQQ action-execution outbox is a separate mutable operational state record; it is not yet a complete append-only WORM event history for every QQQ claim, invocation, completion and reconciliation transition.

## 6. Reuse of the shared SIN v1.8 trust stack

QQQ reuses the existing shared components from its parent branch:

- `src/sin/evidence-integrity.mjs` — strict canonical JSON and digest primitives.
- `src/sin/signed-authorization.mjs` — Ed25519 signature, active key, identity, role, audience and short-lived approval checks.
- `src/sin/approval-acceptance-ledger.mjs` — atomic nonce/outbox acceptance contract, trusted-clock retention calculation, exact-version WORM verification and reconciliation.
- `src/sin/aws-v1.8-adapters.mjs` — injected AWS SDK v3 contracts for DynamoDB nonce/outbox, S3 Object Lock and CloudTrail selector read-back.
- `src/sin/production-adapter-preflight.mjs` — staging-only adapter preflight; a successful preflight deliberately does not authorize production.

This integration does not duplicate or weaken those shared controls. The approval-acceptance ledger and QQQ action-execution outbox remain independently addressable and auditable.

## 7. Verification boundary

The automated tests are synthetic contract tests. They use in-process keys, fixture identities, an in-memory execution-store double and fake DynamoDB command clients. They do not call AWS, provision infrastructure, or prove that any provider resource exists.

The following remain **NOT VERIFIED / NOT IMPLEMENTED**:

- Live isolated AWS staging account and least-privilege role provisioning.
- DynamoDB transaction isolation, writer-control configuration, native TTL disabled state and retention-controller behavior in the actual account.
- S3 Object Lock Compliance retention on the exact uploaded object version.
- CloudTrail organization-trail and S3 data-event configuration plus end-to-end log delivery.
- KMS/HSM key pinning, rotation/revocation and production identity-provider integration.
- Trusted-time drift/outage evidence from the approved external time source.
- Target service idempotency, tenant/environment/config-version compare-and-swap and writer-fence enforcement under real concurrent workers.
- Atomic DynamoDB audit-outbox persistence for every post-acceptance lifecycle transition is not yet implemented as one transaction with each state update. The synchronous WORM publish/retry and current-state reconciliation reduce risk, but a process crash between a durable transition and WORM append can leave a temporarily incomplete lifecycle stream; reconciliation must report that state as NOT VERIFIED.
- Regional recovery, reconciliation, backup restore and rollback evidence.

The release backlog remains 38 acceptance IDs: QZ-AT-001–024 and QZ-TA-T01–T14. The repository execution record currently shows 38/38 NOT RUN. Existing CI and synthetic tests do not convert those staging records from NOT RUN to PASS. Every ID still requires its own retained evidence or a separately authorized, evidenced exclusion.

## 8. Governance and release posture

- Independent human review: SKIPPED BY USER INSTRUCTION; not performed and not represented as approval.
- Automated review: not a substitute for independent human review.
- QQQ implementation: signed approval integration, separate lifecycle WORM stream, acceptance audit gate/retry, and execution-state-to-WORM reconciliation contracts added. Exact-head and PR merge-ref CI both passed **55/55 synthetic tests** on head `17009dad18f4ca6491c41304149c68859ffaefc1` and merge-preview `140e37b35eb5e9e0275295eb0252ab1764e2daaf` (workflow run `42359011231`). Both jobs checked syntax and passed all 55 tests with zero failures.
- Staging acceptance: NOT RUN / NOT VERIFIED.
- Production release: **NO-GO / HOLD**.

No AWS account, production system, external target, purchase, financial operation, permission set, or live service was accessed or changed by this change. No PR was merged. The child branch is based on the SIN v1.8 trust stack; a later ancestry reconciliation is still required before the QQQ parent feature stack can consume it as a merged dependency.
