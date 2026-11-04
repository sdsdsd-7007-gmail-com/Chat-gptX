# ADR-0001: AWS-first trust and recovery infrastructure

- **Status:** Proposed reference architecture; awaiting account-owner provisioning and independent security review.
- **Date:** 2026-11-04
- **Scope:** SIN v1.8 / Q-Z trust, identity, recovery, evidence and audit services.
- **Decision:** Adopt AWS as the primary infrastructure provider for the first production integration, with a deliberately independent RFC 3161 timestamp authority.

## Why AWS

A single provider supplies the identity, HSM-backed key management, atomic conditional writes, immutable object retention, audit integration and regional recovery primitives needed by the current SIN adapter contracts. AWS KMS supports the Ed25519 algorithm selected by SIN. This is a practical integration choice, not a claim that one cloud removes the need for independent controls or outage planning.

## Selected components

| Requirement | Selected service / pattern | Required controls |
|---|---|---|
| Application identity | Amazon Cognito User Pools with OIDC/SAML federation; use Essentials or Plus if multi-Region replication is enabled | Phishing-resistant MFA through the federated IdP where supported; strict issuer/audience/JWKS validation; short sessions; account disablement/revocation; server-side principal derivation |
| Workforce/operator identity | AWS IAM Identity Center, federated to the organization's existing workforce IdP | No shared accounts; MFA; just-in-time privileged access; separate human operator and workload identities |
| Signing and encryption keys | AWS KMS, HSM-backed; asymmetric Ed25519 key spec `ECC_NIST_EDWARDS25519` for SIN signatures; separate symmetric customer-managed keys for service encryption | Pin the full immutable KMS key ARN and an application-managed key-version label in approved configuration; compare returned key ARN/version/spec/usage/state/signing algorithm and canonical key-policy digest before marking ready; require `SIGN_VERIFY`, `Enabled`, `ED25519_SHA_512` with `MessageType=RAW`; least-privilege key policies; dual control for rotation/revocation |
| Dedicated HSM | Do **not** start with CloudHSM. Add AWS CloudHSM only if a documented compliance or dedicated-HSM requirement cannot be met by KMS | If adopted, multi-AZ cluster, audited administration and tested backup/recovery |
| Host trusted clock | Amazon Time Sync Service, local source preferred, monitored chrony/NTP with drift/uncertainty alarms | Treat clock as unhealthy outside a defined tolerance; privileged operations fail closed; do not confuse NTP synchronization with cryptographic proof of time |
| Independent trusted timestamp | DigiCert RFC 3161 TSA for signed evidence digests, subject to legal, policy, availability and service terms review | Verify token signature, certificate chain/status, nonce, imprint algorithm and exact digest; retain TSA token and validation material |
| Atomic nonce/replay store | Amazon DynamoDB conditional `PutItem` with `attribute_not_exists` in a single authoritative writer Region | Issuer-scoped nonce key; require non-empty allowlisted issuer and high-entropy nonce; store tenant, subject, action, resource/context, audience, request digest, issued-at, expiry and accepted-at as immutable attributes. A repeated nonce for the same issuer is rejected even if a caller changes subject/action/context. Bind all context fields into the signed request. Retain the record until at least `expiresAt + maximumClockSkew + maximumFailoverUncertainty + safetyMargin`; TTL is cleanup only and must never delete earlier. Fail closed on uncertain writes. |
| Immutable backup | Amazon S3 Versioning + S3 Object Lock Compliance mode + SSE-KMS; cross-account and cross-Region replication to a separately administered backup account | Pin exact object version and SHA-256; explicitly enable SSE-KMS replication using `SseKmsEncryptedObjects=Enabled`; use a symmetric destination-account customer-managed KMS key in the destination Region; grant the replication role least-privilege source `kms:Decrypt` and destination `kms:Encrypt` (plus required S3 replication permissions). Protect the backup key from disablement/deletion through independent administration and deny-by-default guardrails; test restore after key disablement, rotation and recovery-account unavailability. |
| WORM audit | Dedicated security-account S3 bucket with Object Lock Compliance, CloudTrail organization trail and append-only evidence manifests | Configure a Compliance-mode default retention rule (or mandatory per-object Compliance retention); `append` must fail closed unless the exact stored object version is confirmed through `GetObjectRetention` or equivalent to have the required mode and retain-until date; independent administration, digest chaining, replication and deletion-denial tests |

The executable preflight API is `preflightProductionAdapters(adapters, expectedKeyPins)`. The expected signing-key pin must be loaded from independently approved deployment configuration (for example, a protected environment configuration or signed release manifest) and passed as the separate `expectedKeyPins.keyManagement` argument. It must never be accepted from the provider adapter object or from an untrusted request. The executable preflight compares key metadata returned by `getKeyMetadata()` with this independently supplied expected pin. The adapter must report its selected `signingAlgorithm` and `messageType` as well as the provider-supported algorithm list; the signing wrapper must enforce the selected mode on every KMS `Sign` call. The `keyVersion` label is an application-managed release/configuration pin tied to the full KMS key ARN; it is not represented as a native AWS KMS `DescribeKey` version field. The key-policy digest is calculated from a canonicalized policy document retrieved through the approved control plane. Any missing, unexpected or mismatched value fails closed.

The canonical replay partition key is computed as `SHA-256("SIN-NONCE-v1" || uint32be(issuerUtf8.length) || issuerUtf8 || uint32be(nonceUtf8.length) || nonceUtf8)`, where `issuerUtf8` and `nonceUtf8` are the UTF-8 byte encodings of the validated issuer and nonce, and each length is the corresponding byte length (not character count). This length-prefixed encoding is unambiguous and prevents distinct issuer/nonce pairs from collapsing to the same concatenated input. The signed request digest binds tenant, subject, action, resource/context, audience, nonce, issued-at and expiry; nonce uniqueness remains issuer-scoped even when any other context field changes. The signature verifier canonicalizes the complete payload, including `nonce`, before verification.

## Regional plan

- **Identity primary:** Asia Pacific (Mumbai), `ap-south-1`.
- **Identity standby:** Asia Pacific (Singapore), `ap-southeast-1`.
- Cognito multi-Region replication is documented for both Mumbai and Singapore. Africa (Cape Town) is not on the current Cognito multi-Region replication availability list, so do not assume this feature is available there.
- **Cognito secondary-region limitations:** A secondary pool cannot create users, reset passwords or modify user profiles; TOTP MFA is not supported there. Federated users can sign in to a secondary pool during failover only if they previously signed in to the primary pool. During failover, disable sign-up/user creation, password reset and profile-edit flows. Do not base recovery approval on Cognito user-pool writes or secondary-region TOTP. TOTP-enrolled users must use an explicitly approved failover-safe federated IdP factor or be denied privileged actions until the primary pool recovers; never silently downgrade MFA. Workforce/operator approval uses IAM Identity Center and its independently federated MFA path.
- Deploy application and data services in the same selected primary/standby pair initially to reduce cross-region coupling. Measure real latency from Uganda and verify every required service's regional availability, quotas and recovery behavior before locking the deployment topology.
- S3 backup/audit replication must target a separately controlled account and a second Region. For SSE-KMS objects, explicitly enable replication of KMS-encrypted objects and configure the destination Region's symmetric customer-managed key. Test an encrypted source write, replica arrival, destination read and full restore; replication configuration success alone is not evidence of successful replication.
- Replication is not a substitute for restore drills. The backup account and its KMS key administration must remain independent of the source workload account.

## Critical consistency and writer-fencing rule

DynamoDB conditional writes are atomic for an item in the authoritative table. The first release must use a single authoritative writer Region for privileged nonce consumption. If DynamoDB global tables are used for disaster-recovery replication, use MREC asynchronous replication only as a standby copy; never treat a local conditional insert in the replica as proof that all consumed nonce records have arrived. MRSC must not be combined with this design because its transaction-operation constraints do not satisfy the required writer-control plus nonce `TransactWriteItems` atomic operation. Every privileged nonce write must carry the current monotonically increasing `writerEpoch`. In the authoritative Region, a `TransactWriteItems` operation must condition-check the singleton writer-control record for the exact epoch and conditionally insert the nonce record in the same transaction. A stale epoch is rejected even if a stale process still has cached credentials.

During regional failover, privileged recovery/approval actions remain disabled. First stop new traffic to the old writer, revoke its write role/permissions, and remove its write route. Then wait until every in-flight nonce-acceptance operation has reached a definitive terminal outcome (committed or rejected); an IAM revocation alone does not prove that an already-started write has finished. Only after this quiescence barrier may the old-writer final checkpoint be taken. The checkpoint must bind the final monotonic sequence number and digest-chain head in the independent append-only WORM acceptance ledger, and the ledger must attest that the checkpoint follows the fence event and all in-flight outcomes. Before enabling privileged approvals in a promoted Region, reconcile its nonce state against that ledger and prove that every accepted nonce through this final checkpoint is present. The reconciliation evidence must be complete, integrity-verified and attributable; a global-table replication status of `ACTIVE` or a successful health check is not sufficient proof. Only after completeness and checkpoint finality are proven may a higher writer epoch be committed and one new writer activated. If the old Region is unreachable, any in-flight outcome is unknown, the final checkpoint cannot be proven to follow the fence and drain barrier, or a ledger segment is missing, keep all affected privileged approvals disabled until the maximum lifetime of every request/nonce that could have been accepted but not replicated has elapsed, plus maximum clock uncertainty and safety margin; do not shorten this quarantine based on a replication-lag estimate. Then activate the new writer only after the stale-writer rejection test passes. If the old writer cannot be proven fenced, do not activate another writer. Do not assume cross-Region global-table replication provides a globally atomic compare-and-set across concurrent regional writers. Availability must not override replay prevention.

## Clock versus timestamp distinction

Amazon Time Sync Service provides a synchronized clock source for compute hosts. It is not, by itself, an independent cryptographic timestamp token. DigiCert RFC 3161 is selected for timestamping evidence digests; the client must validate the returned token and preserve its certificate chain. Keep both controls because they solve different problems.

## Security and rollout boundaries

1. Start in an isolated staging AWS account with synthetic data only.
2. Provision through infrastructure-as-code and AWS IAM roles; use GitHub Actions OIDC federation rather than long-lived AWS access keys.
3. Store secrets in AWS Secrets Manager or an approved secret store; never commit credentials, private keys, HSM PINs or recovery codes.
4. Separate production, staging, backup and security/audit accounts. Apply least privilege, SCP guardrails, CloudTrail and alerting.
5. Test key metadata mismatch, key disable/rotation, key-policy drift, clock drift, nonce reuse across changed contexts, concurrent nonce consumption, stale-writer epoch rejection, SSE-KMS replication and restore, Object Lock retention on the exact version, recovery-account outage, identity-provider outage and rollback.
6. Require independent human security review and attributable operational approval for the exact release SHA before any production release.

## Known caveats

- Cognito multi-Region replication requires Essentials or Plus and a multi-Region customer-managed KMS key. Secondary-pool limitations above are release-design constraints, not optional operational notes.
- S3 does not replicate SSE-KMS-encrypted objects unless the replication configuration explicitly opts in and the source/destination KMS permissions and destination key are valid.
- S3 Object Lock protects object versions, not the availability of their encryption keys. Backup-key survivability and independent recovery access are mandatory.
- CloudHSM is intentionally deferred to avoid unnecessary operational burden until a dedicated-HSM requirement is evidenced.
- RFC 3161 timestamp tokens prove that a digest existed by a stated time under the TSA policy; they do not prove the truth of the underlying data.
- Provider contracts and local tests are not evidence that live AWS resources have been provisioned or that staging drills have passed.
- No live integration, staging drill, human review or production approval is claimed by this ADR.

## Official implementation references

- [Cognito multi-Region replication and limitations](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-multi-region.html)
- [S3 replication of SSE-KMS objects](https://docs.aws.amazon.com/AmazonS3/latest/userguide/replication-config-for-kms-objects.html)
- [S3 Object Lock](https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lock.html)
- [DynamoDB condition expressions](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Expressions.ConditionExpressions.html)
- [AWS KMS key specifications and signing algorithms](https://docs.aws.amazon.com/kms/latest/developerguide/symm-asymm-choose-key-spec.html)
