# QQQ QGS Governance Gate — Autopilot Integration

**Version:** 0.1.0-draft  
**State:** implemented as a fail-closed orchestration wrapper; not production deployed.

## Pipeline position
Every QQQ autonomous or semi-autonomous workflow must call `runGovernedStudyCycle` before a study can create an update proposal. The gate checks the registry and the required controls, then resolves every evidence and test reference through injected trusted verifiers. Missing verifiers, unknown controls, unapproved controls, missing references, or verifier errors block the cycle.

`runStudyCycle` remains the lower-level study engine for unit tests and controlled internal use. Production orchestration must expose only the governed wrapper and must prevent direct callers from bypassing the gate.

## Contract flow
1. Discover task and assign task/correlation IDs.
2. Classify data and validate the provider contract.
3. Load the versioned QGS control registry.
4. Resolve the task's required control IDs from a reviewed policy map.
5. Verify each control's approval state, distinct owner/reviewer, evidence references and test references.
6. Run ASSD / MCU / CERE / ARRE / IPSU study evaluation.
7. Create a proposal only when both QGS and study gates pass.
8. Require an independently authenticated, signed, expiring, single-use approval before applying any change.
9. Append an audit event to a separately administered immutable/WORM store.
10. Verify the resulting state and publish KPI/evidence.

## Agent contracts
Agents may discover, summarize, classify, draft and recommend within their task contract. They may not grant themselves permissions, approve their own proposals, alter QGS controls, modify evidence status, change required-control mappings, or execute external side effects. Agent output is untrusted input until validated against schema, policy and evidence. Tool access is allowlisted per task, provider, data classification and environment.

## Audit semantics
The included audit helper creates and verifies a SHA-256 hash chain and verifies persistence through an injected append/read adapter. This is tamper-evident, not intrinsically immutable. True write-once retention requires a separately administered WORM/Object Lock store, restrictive IAM, retention lock, key separation and periodic external verification. A mutable database or Git history alone is not an immutable audit ledger.

## Required production adapters not yet implemented
- Evidence resolver connected to approved authoritative source stores.
- Test resolver connected to exact commit/workflow/job results and signed artifacts.
- Trusted approval service with identity-provider authentication, role authorization, proposal digest binding, expiry and replay protection.
- Durable WORM audit adapter and independent chain checkpointing.
- Versioned policy map from task classes to required control IDs.
- Provider adapters and task router with server-side secret management.
- Metrics exporter and operational dashboard.
- Staging integration, recovery/rollback drills and independent operational approval.

## Release rule
Any missing/failed/unknown gate yields `BLOCKED_BY_GOVERNANCE` and no proposal. Production remains HOLD until all required adapters and gates are independently evidenced.
