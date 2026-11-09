# QQQ OMNI-WISDOM Trust Integration Map v1.0

**Parent:** PR #41 — QQQ OMNI-WISDOM Decision Assurance  
**Related trust implementation:** PR #39 — QQQ Trusted Approval and Durable Execution Integration  
**Status:** offline manifest adapter and dependency map implemented on PR #41 branch; composed PR #39 integration NOT implemented  
**Release posture:** production HOLD

## 1. Non-duplication decision

OMNI-WISDOM must not create a second identity provider, cryptographic approval verifier, approval nonce ledger, execution outbox or WORM execution audit stream.

The current QQQ trusted-execution proposal in PR #39 is the intended downstream trust boundary. PR #39 itself depends on the separate SIN v1.8 trust branch. These are related but distinct pull-request branches; their code is not inherited by PR #41's current base and must not be described as integrated or operational here.

## 2. Required information flow

```text
QQQ EVIDENCE LEDGER SNAPSHOT
  - stable evidence IDs
  - source and claim provenance
  - hash-linked entries and head hash
  - independently held head anchor (required for stronger integrity)
                 |
                 v
QQQ WISDOM DECISION RECORD
  - exact options and selected proposal
  - ten hard gates
  - explicit unknowns and assumptions
                 |
                 v
QQQ INDEPENDENT REVIEW RECORD
  - exact artifact SHA-256 and version
  - distinct human reviewer principal
  - identity / independence check references
  - findings and disposition
                 |
                 v
EVIDENCE MANIFEST ADAPTER (PR #41 OFFLINE CONTRACT)
  - external ledger-head anchor check
  - captured-byte digest verification
  - exact-version Compliance-retention check
  - independently verified human-review binding
  - contentSha256
  - provenanceSha256
  - immutableVersionId
  - observedAt / expiresAt
                 |
                 v
EXISTING TRUSTED EXECUTION BOUNDARY (PR #39 + SIN v1.8)
  - server-authenticated requester
  - policy-bound distinct approvers
  - signed approval verification
  - nonce / replay controls
  - target, tenant, environment and version binding
  - durable lifecycle audit
                 |
                 v
AUTHORIZED STAGING ACTION ONLY
  - separate target idempotency and fencing
  - outcome evidence and reconciliation
```

## 3. Evidence-manifest mapping

The PR #39 trusted-execution contract requires every manifest item to contain:
- `evidenceId`
- `contentSha256`
- `immutableVersionId`
- `provenanceSha256`
- `observedAt`
- `expiresAt`

The QQQ evidence ledger provides source content digests, source/entry identifiers, timestamps, and a hash-linked entry chain. That entry chain alone does **not** hash the separate `sources` array. The PR #41 builder therefore canonicalizes the complete ledger snapshot (schema version, ledger ID, creation time, complete source records, ordered entries, and entry-chain head) and computes `expectedLedgerSnapshotSha256`. An injected `ledgerAnchorVerifier.verifySnapshot` must authenticate that exact digest against a separately protected commitment, while the builder also verifies the local entry-chain head. A head hash alone is insufficient. The verifier is a read-only check: it must retrieve a previously created anchor record from a trust source that is independent of caller-supplied ledger data, validate the anchor record's signature against a separately provisioned/pinned trust key, compare the exact ledger ID, full-snapshot digest and entry-chain head, and reject stale or rolled-back anchor generations. It must not create, refresh or sign an anchor from the values being verified. The current repository defines only this adapter contract; it does not deploy the anchor service, signing key or immutable anchor store. The builder then re-reads each exact capture through an injected artifact-store adapter, recomputes the byte digest, requires exact-version Compliance-retention verification, and obtains time from an injected trusted clock. It creates a canonical provenance envelope and binds a PASS human-review record to the canonical decision digest. It does not provision or operate those adapters.

Therefore:
1. Map a ledger source ID to `evidenceId` only after the exact captured artifact is located. A decision evidence item's `source_ref` must equal that source's exact `capture_ref` or `canonical_url`. A decision evidence item that identifies a ledger entry must use `ledger-entry:<entry_id>`; the entry must resolve to at least one supporting or contradicting source before its sources are included. The builder blocks an entry that a later entry supersedes and an entry with `RETRACTED` status. The decision must cite the current entry.
2. Recompute `contentSha256` from the captured bytes in a trusted adapter; never copy an unverified claimed digest as proof.
3. Create `provenanceSha256` from a canonical, versioned provenance envelope that binds source metadata, entry hash, ledger ID, schema version and relevant relationship/verification data.
4. Obtain the exact immutable object version from the separately approved Object Lock evidence store. A local hash chain or a normal Git file is not an immutable version ID. Treat S3 `VersionId` as an opaque UTF-8 value of 1–1,024 bytes, preserving the exact value and never applying the QQQ identifier grammar or Unicode normalization. This matches AWS's S3 Versioning specification. Object Lock applies only to the specified object version in a versioning-enabled bucket; its retention adapter must call the version-specific retention API with that exact `versionId` and verify the returned mode and retain-until date. The adapter must bind the version ID to the same approved bucket and object key used for the capture read: the storage identity is the `(bucket, key, VersionId)` tuple, not the VersionId alone. It must use the version-specific `GetObjectRetention` request for that tuple (requiring `s3:GetObjectRetention`) and fail closed unless the returned mode is `COMPLIANCE` and the retain-until timestamp covers the manifest expiry. Checking retention for whichever version is currently latest is not sufficient. See [AWS S3 Version IDs](https://docs.aws.amazon.com/AmazonS3/latest/userguide/versioning-workflows.html), [S3 Object Lock](https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lock.html), and [GetObjectRetention API](https://docs.aws.amazon.com/AmazonS3/latest/API/API_GetObjectRetention.html).
5. Set `observedAt` and `expiresAt` using the trusted time and evidence-validity policy. Reject stale/future evidence and require the approved validity window.
6. If any field cannot be established, the adapter returns BLOCKED / NEEDS_EVIDENCE and does not call the execution boundary. Before manifest construction, all ten decision hard gates must be `PASS` or explicitly justified `NOT_APPLICABLE`; `UNKNOWN` or `FAIL` blocks the manifest even for LOW/MEDIUM impact. This is stricter than simple human-review eligibility.

## 4. Decision and review binding

The approval proposal content must include the exact decision record, its schema/version, selected option, hard-gate results, evidence ledger head hash, independent review ID and review artifact digest.

The trusted-execution request then binds the canonical proposal digest and evidence-manifest digest to action, target, tenant, repository, source commit, build artifact, environment, configuration version, policy version and audience.

Any material change to the decision record, selected option, review findings, evidence snapshot, target or environment invalidates the previous approval binding and requires a new review/approval cycle.

## 5. Separation-of-duties requirements

Before any future acceptance adapter is approved, it must establish all of the following with authenticated principal references:
- proposal author/requester differs from the independent reviewer;
- the reviewer differs from every approver;
- required approvers are distinct from one another and meet the policy role/scope;
- reviewer identity and independence checks resolve against a trusted registry or governance process;
- no conflicted reviewer/approver is used;
- the approval is signed, current, unrevoked, scoped and bound to the exact proposal;
- no caller-supplied boolean or display-name claim is accepted as proof.

PR #41's structural review validator still does not authenticate principals. The new manifest builder requires an injected identity-verifier to bind reviewer, author, decision ID and decision digest; no real identity provider is configured here. PR #39's signed-approval verifier is separate and must be tested against the final composed branch before any integration claim.

## 6. Release gates

| Gate | Required evidence | Current state |
|---|---|---|
| Evidence ledger schema and validator | exact-head tests, Draft 2020-12 meta-schema validation, review | Verify the latest exact-head GitHub Actions run; no independent human review |
| Decision record | schema and validator tests | Verify schema and validator checks on the latest exact PR head |
| Independent review record | schema/validator tests plus real human-review process | Structural checks only; actual independent human review not performed |
| Offline manifest construction | byte digest + provenance digest + exact-version adapter contract + schema/tests | IMPLEMENTED IN PR #41 BRANCH; SYNTHETIC TESTS ONLY |
| Live immutable evidence store | authorized Object Lock capture/read/retention adapters and independent verification | NOT CONFIGURED / NOT VERIFIED |
| Reviewer identity and independence | external identity-verifier contract is required by the adapter | INTERFACE IMPLEMENTED; REAL IDENTITY PROVIDER NOT CONFIGURED / NOT VERIFIED |
| Signed approval | PR #39 + shared SIN v1.8 stack, final composed head | separate open PR / not integrated |
| Staging adapter drills | target idempotency, tenant/environment enforcement, fencing, replay, recovery | NOT VERIFIED |
| Production acceptance | independent security review, owner approval, operational evidence | HOLD |

## 7. Offline adapter contract and test boundary

`src/qqq-wisdom-evidence-manifest.mjs` exports `buildTrustedEvidenceManifest`. It accepts the ledger, entry-chain head and full-snapshot digest commitments, decision record, independent-review record, and injected `artifactStore`, `trustedClock`, `identityVerifier`, `ledgerAnchorVerifier`, and bounded `validityPolicy` adapters. `ledgerAnchorVerifier.verifySnapshot` must authenticate the exact ledger ID and canonical full-snapshot SHA-256 against an external trust source; an unverified caller-supplied hash is not sufficient. The output is the exact six-field manifest array accepted by PR #39 (`evidenceId`, `contentSha256`, `immutableVersionId`, `provenanceSha256`, `observedAt`, `expiresAt`), plus a deterministic digest and non-authorizing status metadata. A JSON Schema is provided at `schemas/qqq-trusted-evidence-manifest.v1.schema.json`.

The output is constrained to PR #39's 1–1,000 item limit and exact UTC millisecond timestamp form (`YYYY-MM-DDTHH:mm:ss.sssZ`); the builder normalizes the trusted observation time to milliseconds before emitting it. S3 `immutableVersionId` values remain opaque UTF-8 values (maximum 1,024 bytes); the schema constrains the string length and the builder enforces the byte limit and exact round-trip. PR #39's normalizer revalidates these items and computes the canonical manifest digest independently. The two branches are still separate, so this is a verified static contract match, not a composed runtime integration.

The offline tests use synthetic bytes and fake adapters. They prove only the adapter's fail-closed contract behavior. They do not prove that an actual Object Lock object, external head anchor, trusted clock, identity provider, or retention policy exists. The builder does not call PR #39, request approval, dispatch a target, or execute an action. PR #39 separately revalidates the manifest and all tenant/environment/policy bindings.

## 8. Prohibited inferences

A valid JSON record is not proof of true source content. A hash chain is not immutable storage. The entry-chain head does not commit to the separate source-record array; manifest construction requires an externally authenticated digest of the complete canonical ledger snapshot. A reviewer reference is not verified reviewer identity. A passing local test is not a staging drill. A valid decision record is not authorization. An accepted approval is not proof that the target action completed. A completed CI run is not production approval.

**Required chain:** Evidence → Decision → Independent Review → Signed Authorization → Controlled Execution → Independent Outcome Verification.
