# ADR-0001: AWS-first trust and recovery infrastructure

- **Status:** Proposed reference architecture; awaiting account-owner provisioning and independent security review.
- **Date:** 2026-11-04
- **Scope:** SIN v1.8 / Q-Z trust, identity, recovery, evidence and audit services.
- **Decision:** Adopt AWS as the primary infrastructure provider for the first production integration, with a deliberately independent RFC 3161 timestamp authority.

## Why AWS

A single provider supplies the identity, HSM-backed key management, atomic conditional writes, immutable object retention, audit integration and regional recovery primitives needed by the current SIN adapter contracts. AWS KMS also supports the Ed25519 algorithm already used by SIN, avoiding a cryptographic protocol redesign. This is a practical integration choice, not a claim that one cloud removes the need for independent controls or outage planning.

## Selected components

| Requirement | Selected service / pattern | Required controls |
|---|---|---|
| Application identity | Amazon Cognito User Pools with OIDC/SAML federation; use Essentials or Plus if multi-Region replication is enabled | Phishing-resistant MFA where supported through federated IdP; strict issuer/audience/JWKS validation; short sessions; account disablement/revocation; server-side principal derivation |
| Workforce/operator identity | AWS IAM Identity Center, federated to the organization's existing workforce IdP | No shared accounts; MFA; just-in-time privileged access; separate human operator and workload identities |
| Signing and encryption keys | AWS KMS, HSM-backed; asymmetric Ed25519 key spec `ECC_NIST_EDWARDS25519` for SIN signatures; separate symmetric customer-managed keys for service encryption | Non-exportable private keys; least-privilege key policies; key IDs/version pinning; explicit rotation and revocation; dual control for sensitive lifecycle operations |
| Dedicated HSM | Do **not** start with CloudHSM. Add AWS CloudHSM only if a documented compliance or dedicated-HSM requirement cannot be met by KMS | If adopted, multi-AZ cluster, audited administration and tested backup/recovery |
| Host trusted clock | Amazon Time Sync Service, local source preferred, monitored chrony/NTP with drift/uncertainty alarms | Treat clock as unhealthy outside a defined tolerance; privileged operations fail closed; do not confuse NTP synchronization with cryptographic proof of time |
| Independent trusted timestamp | DigiCert RFC 3161 TSA for signed evidence digests, subject to legal, policy, availability and service terms review | Verify token signature, certificate chain/status, nonce, imprint algorithm and exact digest; retain TSA token and validation material |
| Atomic nonce/replay store | Amazon DynamoDB conditional `PutItem` with `attribute_not_exists` in a single authoritative writer Region | Strongly consistent reads where needed; idempotent request IDs; TTL only for cleanup, never as the replay-prevention mechanism; fail closed on uncertain writes |
| Immutable backup | Amazon S3 Versioning + S3 Object Lock Compliance mode + SSE-KMS; cross-account and cross-Region replication to a separately administered backup account | Pin exact object version and SHA-256; retention/legal hold; independent restore verification; deny public access and separate duties |
| WORM audit | Dedicated security account S3 bucket with Object Lock Compliance, CloudTrail organization trail and append-only evidence manifests | Independent administration; retention policy; digest chaining; replication; read-back and deletion-denial tests |

## Regional plan

- **Identity primary:** Asia Pacific (Mumbai), `ap-south-1`.
- **Identity standby:** Asia Pacific (Singapore), `ap-southeast-1`.
- Cognito multi-Region replication is documented for both Mumbai and Singapore. Africa (Cape Town) is not on the current Cognito multi-Region replication availability list, so do not assume this feature is available there.
- Deploy application and data services in the same selected primary/standby pair initially to reduce cross-region coupling. Measure real latency from Uganda and verify every required service's regional availability, quotas and recovery behavior before locking the deployment topology.
- S3 backup/audit replication must target a separately controlled account and a second Region. Do not treat replication as a substitute for restore drills.

## Critical consistency rule for nonce/replay protection

DynamoDB conditional writes are atomic for an item in the authoritative table. The first release must use a single authoritative writer Region for privileged nonce consumption. During regional failover, privileged recovery/approval actions remain disabled until the old writer is fenced and a single new writer is explicitly established. Do not assume cross-Region global-table replication provides a globally atomic compare-and-set across concurrent regional writers. Availability must not override replay prevention.

## Clock versus timestamp distinction

Amazon Time Sync Service provides a synchronized clock source for compute hosts. It is not, by itself, an independent cryptographic timestamp token. DigiCert RFC 3161 is selected for timestamping evidence digests; the client must validate the returned token and preserve its certificate chain. Keep both controls because they solve different problems.

## Security and rollout boundaries

1. Start in an isolated staging AWS account with synthetic data only.
2. Provision through infrastructure-as-code and AWS IAM roles; use GitHub Actions OIDC federation rather than long-lived AWS access keys.
3. Store secrets in AWS Secrets Manager or an approved secret store; never commit credentials, private keys, HSM PINs or recovery codes.
4. Separate production, staging, backup and security/audit accounts. Apply least privilege, SCP guardrails, CloudTrail and alerting.
5. Test identity-provider outage, key disable/rotation, clock drift, nonce race/replay, object-lock deletion denial, restore, regional failover and rollback.
6. Require independent human security review and attributable operational approval for the exact release SHA before any production release.

## Known caveats

- Cognito multi-Region replication requires Essentials or Plus and a multi-Region customer-managed KMS key. Replica-specific settings and dependencies still require configuration and testing.
- CloudHSM is intentionally deferred to avoid unnecessary operational burden until a dedicated-HSM requirement is evidenced.
- RFC 3161 timestamp tokens prove that a digest existed by a stated time under the TSA policy; they do not prove the truth of the underlying data.
- Provider contracts and local tests are not evidence that live AWS resources have been provisioned or that staging drills have passed.
- No live integration, staging drill, human review or production approval is claimed by this ADR.
