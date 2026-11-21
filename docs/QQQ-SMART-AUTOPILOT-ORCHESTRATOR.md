# QQQ Smart Autopilot Orchestrator — Evidence-Gated Runtime Core

**Version:** 0.1.0  
**Status:** in-memory orchestration core added; adapter integration and execution validation pending.

## 1. Purpose

The factory creates specialist blueprints. The orchestrator coordinates a family of those specialists through a strict sequence:

```text
VALIDATE BLUEPRINT
       |
       v
VERIFY EVERY REGISTERED SOURCE + SHA-256 DIGEST
       |
       +---- not complete / invalid ----> BLOCKED
       |
       v
RUN SPECIALISTS WITH BOUNDED CONCURRENCY
       |
       v
VALIDATE REPORT CONTRACT + EVIDENCE REFERENCES
       |
       v
COMPLETE / PARTIAL / BLOCKED / CANCELLED
```

The evidence-verification step is deliberately separate from model reasoning. A language model must not be the authority that declares its own source references authentic.

## 2. Interface

`runAutopilotFamily(blueprint, adapters, options)` requires two trusted adapters:

- `verifyEvidence({ issue, evidenceReferences }, { signal, runId })`
- `executeSpecialist(specialist, context, executionMetadata)`

The evidence adapter must return:
- `status: PASS`;
- the complete set of verified reference identifiers;
- a 64-character SHA-256 digest for every source.

If a source is missing, extra, unresolved or has no digest, specialist execution does not begin.

The specialist adapter must return:
- `status: PASS | PARTIAL | BLOCKED`;
- a non-empty summary;
- findings with a claim, classification and evidence references.

A `VERIFIED` finding must cite at least one source that passed the evidence gate. Every cited reference must belong to the verified source set. Unsupported references block that specialist's report.

## 3. Runtime controls

- Accepts only PROPOSED or PARTIAL factory blueprints.
- Recomputes the blueprint and specialist fingerprints before execution.
- Enforces a built-in capability allowlist, independent of caller-provided capability declarations.
- Requires read-only permission flags and mandatory forbidden-capability declarations.
- Maximum 5 children, concurrency 1–3, per-task timeout at most 300 seconds, and at most one retry.
- Uses a stable per-specialist idempotency key within a run.
- Passes AbortSignal to adapters for cancellation.
- Uses in-memory state history and reports; it does not claim durable storage.
- Does not promote, update policy, approve actions, or issue external writes.

The orchestrator returns a declared execution policy. It does **not** claim that the supplied adapter is sandboxed or that its permissions were independently enforced. That enforcement must live in the trusted adapter and its tool server.

## 4. Security and trust limitations

This module is a coordination and contract-validation layer, not a security boundary by itself.

- A SHA-256 fingerprint detects accidental or unapproved content changes when the digest is trusted; it is not a digital signature or authenticated identity.
- The evidence adapter is a trusted component. It must resolve references against approved sources, enforce access controls, calculate digests from fetched content, record retrieval time and protect against prompt injection in source content.
- The specialist adapter must enforce allowed tools server-side and expose only read-only operations. Do not rely on model instructions or blueprint text to enforce permissions.
- Adapters must not expose secrets to model context or traces.
- In-memory run history is lost when the process exits. Production requires a durable event store, authenticated service identities, signed approval records, replay protection, retention controls, monitoring and recovery.
- No OpenAI SDK, API credential or external connector is initialized by this module.

## 5. Runtime choice for a future adapter

The repository remains Node.js / ESM. OpenAI's current Agents SDK supports code-owned orchestration, specialist definitions, handoffs, guardrails, human review and observability. For this architecture, prefer a manager-controlled pattern where a coordinator owns the final response and invokes narrowly scoped specialists as tools. This keeps authority and synthesis with one orchestrator. The Agents API is another managed option for durable cloud sessions and recovery, but should be assessed separately for environment, data and approval-boundary requirements.

The eventual adapter must:
1. create one specialist per validated blueprint;
2. map only allowlisted capabilities to server-side function tools;
3. attach tool and output guardrails;
4. keep all specialist operations read-only at first;
5. require human approval before every side effect;
6. emit trace IDs and run IDs into a durable audit store;
7. pass exact blueprint SHA/version into every tool invocation;
8. stop on cancellation, policy violation, unverified evidence or missing authorization.

## 6. Running tests

```sh
node --test test/autopilot-orchestrator.test.mjs
node --test
```

Tests are added to the existing repository test discovery, but no pass is claimed until a successful Node.js 24 run on the exact PR head is recorded.

**Current disposition: IN-MEMORY ORCHESTRATION CORE IMPLEMENTED / TRUSTED ADAPTERS NOT CONNECTED / DURABLE STATE NOT IMPLEMENTED / PRODUCTION HOLD.**
