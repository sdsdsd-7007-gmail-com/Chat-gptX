# QQQ QGS Governance Gate — Autopilot Integration

**Version:** 0.1.0-draft  
**State:** fail-closed orchestration wrapper and hash-chain helper implemented in repository; production adapters not deployed.

## Pipeline position
Every QQQ autonomous or semi-autonomous workflow must call `runGovernedStudyCycle` before a study can create an update proposal. The gate validates the registry envelope and duplicate IDs, then checks each task-required control for approval state, distinct owner/reviewer, evidence and test references, and successful injected verifiers. Missing verifiers, unknown controls, unapproved controls, missing references, or verifier errors block the cycle.

`runStudyCycle` remains the lower-level study engine for internal unit tests. Production orchestration must expose only the governed wrapper and prevent direct callers from bypassing the gate.

## Contract flow
1. Discover task; assign task/correlation IDs and classify data.
2. Validate the provider/task contract.
3. Load the versioned QGS control registry.
4. Resolve required control IDs from a reviewed, versioned policy map.
5. Verify approval state, owner/reviewer separation, evidence and exact test/workflow references.
6. Run ASSD / MCU / CERE / ARRE / IPSU study evaluation.
7. Create a proposal only when both governance and study gates pass.
8. Require independently authenticated, signed, expiring, single-use approval before applying changes.
9. Append audit events to a separately administered immutable/WORM store.
10. Verify resulting state and publish KPI/evidence.

## Agent contracts
Agents may discover, summarize, classify, draft and recommend within their task contract. They may not grant themselves permissions, approve their own proposals, alter QGS controls, modify evidence status, change required-control mappings, or execute external side effects. Model output and tool arguments are untrusted until validated against schema, policy and evidence. Tool access is allowlisted per task, provider, data classification and environment.

## Audit semantics
The included helper creates and verifies a SHA-256 hash chain and checks persistence through an injected append/read adapter. This is tamper-evident, not intrinsically immutable. True write-once retention requires a separately administered WORM/Object Lock store, restrictive IAM, retention lock, key separation and periodic external verification. Git history or a mutable database alone is not an immutable audit ledger.

## Production adapters not yet implemented
- Evidence resolver connected to approved authoritative source stores.
- Test resolver connected to exact commit/workflow/job results and signed artifacts.
- Trusted approval service with identity-provider authentication, role authorization, proposal digest binding, expiry and replay protection.
- Durable WORM audit adapter and independent chain checkpointing.
- Versioned task-to-control policy map.
- OpenAI/Gemini provider adapters and task router with server-side secret management.
- Metrics exporter and operational dashboard.
- Staging integration, recovery/rollback drills and independent operational approval.

## Release rule
Any missing, failed or unknown gate yields `BLOCKED_BY_GOVERNANCE` and no proposal. Production remains HOLD until all required adapters and gates are independently evidenced.


## Mandatory pipeline enforcement (v0.2.0-draft)

The additional `src/qqq-governed-pipeline.mjs` module defines the required ordered gates: self-review, independent verification, strict approval, execution authorization, audit readiness, rollback readiness and continuous-improvement evaluation. Every adapter must return explicit PASS, actor identity and evidence references. Missing/failed/ambiguous gates block before execution. The independent verifier and approver must be different actors. Execution failure triggers rollback; audit persistence failure after execution is treated as a critical incident and also triggers rollback. See `docs/QQQ-MANDATORY-GOVERNANCE-PIPELINE.md` and `test/qqq-governed-pipeline.test.mjs`.

This is a reference orchestration entrypoint, not yet proof of universal enforcement. Production routers must route every state-changing action through it and deny direct write-capable access to model agents. CI, protected-branch rules, signed approval, secret-manager adapters, WORM audit, staging and production rollback still require verified integration. Production remains HOLD.
