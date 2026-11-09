# QQQ OMNI-WISDOM Trust Integration Map v1.0

**Parent:** PR #41 — QQQ OMNI-WISDOM Decision Assurance  
**Related trust implementation:** PR #39 — QQQ Trusted Approval and Durable Execution Integration  
**Status:** integration contract and dependency map; end-to-end integration NOT implemented  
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
EVIDENCE MANIFEST ADAPTER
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

The QQQ evidence ledger currently provides source content digests, source/entry identifiers, timestamps, and a hash-linked snapshot head. This does **not** by itself provide an immutable object version, proof of a captured artifact's bytes, a trusted observation clock, or an external provenance anchor.

Therefore:
1. Map a ledger entry/source ID to `evidenceId` only after the exact captured artifact is located.
2. Recompute `contentSha256` from the captured bytes in a trusted adapter; never copy an unverified claimed digest as proof.
3. Create `provenanceSha256` from a canonical, versioned provenance envelope that binds source metadata, entry hash, ledger ID, schema version and relevant relationship/verification data.
4. Obtain the exact immutable object version from the separately approved Object Lock evidence store. A local hash chain or a normal Git file is not an immutable version ID.
5. Set `observedAt` and `expiresAt` using the trusted time and evidence-validity policy. Reject stale/future evidence and require the approved validity window.
6. If any field cannot be established, the adapter returns BLOCKED / NEEDS_EVIDENCE and does not call the execution boundary.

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

PR #41's review validator checks only supplied record structure and distinct identifier strings. It does not authenticate principals or verify an independence reference. PR #39's signed-approval verifier is a separate component and must be tested against the final composed branch before any integration claim.

## 6. Release gates

| Gate | Required evidence | Current state |
|---|---|---|
| Evidence ledger schema and validator | exact-head tests and review | added in PR #41 branch; CI must be checked on latest head |
| Decision record | schema and validator tests | added in PR #41 branch |
| Independent review record | schema and validator tests plus real human-review process | added structurally; actual independent human review not performed |
| Evidence object integrity | byte digest + provenance digest + exact immutable object version | NOT IMPLEMENTED / NOT VERIFIED |
| Authenticated identity and reviewer independence | trusted identity and governance evidence | NOT IMPLEMENTED in PR #41 |
| Signed approval | PR #39 + shared SIN v1.8 stack, final composed head | separate open PR / not integrated |
| Staging adapter drills | target idempotency, tenant/environment enforcement, fencing, replay, recovery | NOT VERIFIED |
| Production acceptance | independent security review, owner approval, operational evidence | HOLD |

## 7. Prohibited inferences

A valid JSON record is not proof of true source content. A hash chain is not immutable storage. A reviewer reference is not verified reviewer identity. A passing local test is not a staging drill. A valid decision record is not authorization. An accepted approval is not proof that the target action completed. A completed CI run is not production approval.

**Required chain:** Evidence → Decision → Independent Review → Signed Authorization → Controlled Execution → Independent Outcome Verification.
