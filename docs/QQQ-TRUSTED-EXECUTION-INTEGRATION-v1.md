# QQQ Trusted Approval and Durable Execution Integration

**Document ID:** QQQ-TRUSTED-EXECUTION-INTEGRATION-001  
**Version:** 1.1.0-draft  
**Status:** ATOMIC LIFECYCLE AUDIT OUTBOX CONTRACTS ADDED · LIVE STAGING NOT VERIFIED · PRODUCTION HOLD  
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

## 2.1 Exact S3 evidence-version identifiers

The `immutableVersionId` evidence-manifest field is the exact raw S3 `VersionId` returned by the authorized capture adapter. S3 version IDs are opaque UTF-8 values up to 1,024 bytes; the QQQ contract preserves the value exactly and does not apply its principal/record identifier grammar, trim it, normalize Unicode, or assume it contains only ASCII letters and punctuation. The same exact value must be supplied to the version-specific capture read and Object Lock retention check. Both operations must also be bound to the same approved bucket and object key: the storage identity is the `(bucket, key, VersionId)` tuple, not the VersionId in isolation. The retention adapter must use the version-specific `GetObjectRetention` request for that tuple (with `s3:GetObjectRetention` permission), and fail closed unless the returned mode is `COMPLIANCE` and `RetainUntilDate` covers the required evidence-validity horizon. A lookup against the latest key version is not an acceptable substitute. AWS specifies version IDs as opaque, URL-ready UTF-8 values up to 1,024 bytes. Object Lock requires bucket versioning and protects only the version named by the request; the retention adapter must use the exact `versionId` query parameter on `GetObjectRetention` and compare the returned mode and `RetainUntilDate` with the required validity horizon. Compliance mode prevents deletion/overwrite during the retention period and cannot be shortened. References: [AWS S3 Version IDs](https://docs.aws.amazon.com/AmazonS3/latest/userguide/versioning-workflows.html), [S3 Object Lock](https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lock.html), [GetObjectRetention API](https://docs.aws.amazon.com/AmazonS3/latest/API/API_GetObjectRetention.html). The offline validator checks UTF-8 round-trip integrity and the 1,024-byte maximum; it does not itself prove that the ID belongs to an actual S3 object.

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

### 3.1 Transactional lifecycle audit outbox

Every post-acceptance QQQ lifecycle transition now creates its immutable audit intent in the **same DynamoDB `TransactWriteItems` operation** as the corresponding execution-state change:

| Transition | Atomic DynamoDB contents | WORM publication gate |
| --- | --- | --- |
| `WORKER_CLAIMED` | Execution lease/fence update + action-outbox update + `AUDIT#<sequence>` intent | Target lookup or mutation is not called until the claim intent is WORM-published and its exact-version receipt is committed. |
| `TARGET_APPLIED` | Persist target result + result digest + action-outbox state + `TARGET_APPLIED` intent | Completion is blocked until the target-applied event is WORM-published and its exact-version receipt is committed. |
| `COMPLETED` | Terminal execution/result update + action-outbox update + `COMPLETED` intent | Dispatch reports audited completion only after WORM retention verification and receipt commit. |
| `RECONCILIATION_REQUIRED` | Fenced reconciliation hold + action-outbox hold + reconciliation intent | The audit publisher drains intents in ascending sequence; a missing earlier event prevents later events from being reported as drained. |

The event intent records the original writer epoch, fence, event sequence, event type, actor, worker, reason/outcome digest and trusted transition timestamp. It stores an outcome digest rather than copying arbitrary target-result data into the WORM event. Event keys are deterministic within the execution partition. A duplicate sequence with different content is rejected; it is never overwritten.

The publisher reads pending intents through `listPendingAuditEvents`, calls the WORM ledger's idempotent `appendOrGet` path, verifies Compliance retention on the exact returned S3 object version, and then commits `PUBLISHED` plus the event ID, digest and object-version ID to the audit-outbox item under the currently active writer epoch. If a process stops after WORM append but before the receipt transaction, the retry obtains the same immutable WORM event and completes the receipt. A new active writer may receipt an older-epoch intent without changing the event's original writer-epoch binding.

`retryQqqLifecycleAudit` is the recovery entry point for a scheduled staging publisher. It drains the durable per-execution outbox in event-sequence order and leaves any unconfirmed item pending. It does not dispatch target actions or change the execution decision.

The target system and DynamoDB cannot share one atomic transaction. A process can therefore stop after the external target has applied a change but before `recordTargetApplied` records that observation. The dispatcher resolves this boundary only through the target's stable execution-ID idempotency lookup; an unknown response remains quarantined and is never blindly re-applied. If target-applied evidence has been durably recorded but completion is not confirmed (for example, the worker lease expires), the execution is moved to `RECONCILIATION_REQUIRED` under the same worker/fence/epoch checks; a superseded worker cannot mark a newer worker's execution for reconciliation. The target-side lookup, atomic compare-and-swap, tenant/environment checks and fencing remain obligations of the real target adapter and are NOT VERIFIED until isolated staging evidence exists.

Acceptance replay uses the persisted execution record and original `acceptedAt` timestamp, preventing a retry from producing a different WORM digest for the same deterministic acceptance-event ID when the trusted clock has advanced. Independent per-execution reconciliation filters the enumerated WORM stream by the exact execution ID before applying the event schema checks; this prevents unrelated legacy or malformed events from blocking a distinct execution's reconciliation. The current adapter still enumerates the stream before local filtering, so high-volume per-execution index/prefix enumeration remains a staging scalability improvement to validate.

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
- Lifecycle audit intent/receipt: `pk=EXECUTION#<executionId>, sk=AUDIT#<12-digit eventSequence>`, with `entityType=QQQ_EXECUTION_AUDIT_OUTBOX` and state `READY` or `PUBLISHED`.

The acceptance transaction condition-checks the writer and target records and inserts the execution and outbox rows. The worker state transitions are separately conditional and are tied to the same active writer epoch. Use one authoritative writer Region. A replicated copy is not permission to activate a second writer.

The adapter receives an already-authorized DynamoDB DocumentClient and SDK command constructors. It does not create AWS accounts, tables, IAM roles, credentials, keys or network access. The shared SIN adapter separately handles approval nonce/outbox acceptance and WORM audit publication. The QQQ action-execution outbox remains mutable operational state, while companion `AUDIT#` rows form a durable append-only intent/receipt stream for each post-acceptance lifecycle transition. Each transition's audit intent is written atomically with its operational state change; the WORM publisher can replay that intent without reconstructing it from mutable current state.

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
- The durable DynamoDB lifecycle audit outbox is implemented as a synthetic transaction contract: claim, target-applied observation, completion and reconciliation transitions each write an immutable event intent in the same transaction as their execution-state change. WORM publication and receipt are retryable. This contract has not yet been exercised against a live DynamoDB table, S3 Object Lock bucket or concurrent staging workers.
- A process can still stop between an external target mutation and the DynamoDB transaction that records the target-applied observation. Safe recovery depends on the target's durable idempotency lookup and fencing implementation; those external guarantees remain NOT VERIFIED.
- Regional recovery, reconciliation, backup restore and rollback evidence.

The release backlog remains 38 acceptance IDs: QZ-AT-001–024 and QZ-TA-T01–T14. The repository execution record currently shows 38/38 NOT RUN. Existing CI and synthetic tests do not convert those staging records from NOT RUN to PASS. Every ID still requires its own retained evidence or a separately authorized, evidenced exclusion.

## 8. Governance and release posture

- Independent human review: SKIPPED BY USER INSTRUCTION; not performed and not represented as approval.
- Automated review: not a substitute for independent human review.
- QQQ implementation: signed approval integration, transactionally persisted lifecycle audit intents, ordered idempotent WORM publication/retry, exact-version receipt commits, persisted-timestamp acceptance replay, failed-completion reconciliation and execution-state-to-WORM reconciliation contracts added. Verify the latest exact-source and merge-result CI results on the current PR #39 head in GitHub Actions. Automated tests are synthetic contract coverage only; they do not establish live AWS staging acceptance.
- Staging acceptance: NOT RUN / NOT VERIFIED.
- Production release: **NO-GO / HOLD**.

No AWS account, production system, external target, purchase, financial operation, permission set, or live service was accessed or changed by this change. No PR was merged. The child branch is based on the SIN v1.8 trust stack; a later ancestry reconciliation is still required before the QQQ parent feature stack can consume it as a merged dependency.
