# QQQ Smart Autopilot Orchestrator — Evidence-Gated Runtime Core

**Version:** 0.4.0  
**Status:** in-memory orchestration v0.4.0 and optional read-only OpenAI Agents SDK adapter added; live model execution and trusted source resolution remain unverified.

## 1. Purpose

The factory creates specialist blueprints. The orchestrator coordinates a family of those specialists through a strict sequence:

```text
VALIDATE BLUEPRINT
       |
       v
RESOLVE EVERY REGISTERED SOURCE + CONTENT + SHA-256 DIGEST
       |
       +---- not complete / invalid ----> BLOCKED
       |
       v
RUN EVIDENCE INTEGRITY SPECIALIST FIRST
       |
       +---- result is not PASS ----------> BLOCKED; DO NOT START CHILDREN
       |
       v
RUN TEMPORAL + DOMAIN SPECIALISTS WITH BOUNDED CONCURRENCY
       |
       v
VALIDATE REPORT CONTRACT + EVIDENCE REFERENCES
       |
       v
COMPLETE / PARTIAL / BLOCKED / CANCELLED
```

The evidence-verification step is deliberately separate from model reasoning. A language model must not be the authority that declares its own source references authentic. The Evidence Integrity specialist then performs a semantic review first; every registered source must be cited by that report before temporal or domain specialists may run. This is an additional model review, not proof that the source is genuine.

## 2. Interface

`runAutopilotFamily(blueprint, adapters, options)` requires two trusted adapters:

- `verifyEvidence({ issue, evidenceReferences }, { signal, runId })`
- `executeSpecialist(specialist, context, executionMetadata)`

The evidence adapter must return:
- `status: PASS`;
- an explicit `conflictAssessment` with `status: CLEAR` and no conflicts, or `status: RESOLVED` with unique conflict IDs, registered source references and documented resolutions; `UNASSESSED`, `UNRESOLVED` or a missing assessment blocks the run;
- one evidence item for each and only each registered reference;
- a bounded title, publisher and valid UTC retrieval timestamp;
- the fetched content itself, within per-source and total size limits;
- a SHA-256 content digest that the orchestrator recomputes and matches to the exact content;
- a digest map with exactly the same reference set.

If a source is missing, extra, unresolved, has no content, has invalid provenance metadata, exceeds a size limit or fails its digest check, specialist execution does not begin. The orchestrator passes content to the specialist adapter but returns metadata and digests—not source bodies—in its result.

**Evidence freshness and conflict gate in v0.4.0:** `normalizeVerification` validates retrieval timestamps and content digests, enforces a configurable maximum retrieval age (default 48 hours, hard maximum 30 days), applies a future-clock-skew bound (default 5 minutes), validates real `sourceDate` values, rejects source dates later than retrieval, and optionally enforces a maximum source age. It requires an explicit resolver-supplied conflict assessment (`CLEAR` or `RESOLVED`); missing/UNASSESSED or unresolved conflicts fail closed, and resolved conflicts must cite registered sources and document bounded resolutions. Freshness is measured against the runtime host clock, not a caller-supplied timestamp; production still needs monitored time synchronization. The resolver's assessment remains a trust assertion: the in-memory coordinator cannot independently prove publisher authenticity or semantic correctness. A model-based Evidence Integrity `PASS` is not proof of source authenticity or semantic correctness.

The specialist adapter must return:
- `status: PASS | PARTIAL | BLOCKED`;
- a non-empty summary;
- findings with a claim, classification and evidence references.

The Evidence Integrity specialist is executed before all other specialists. Its report must be schema-valid, have at least one finding and cite every registered source. A `PARTIAL` or `BLOCKED` result, invalid report, or incomplete source coverage blocks the remaining specialists. Its output remains fallible model analysis, not an independent security attestation.

The Evidence Integrity specialist runs before any temporal or domain specialist. If its result is `PARTIAL` or `BLOCKED`, no downstream specialist is started. This is an additional model-based review gate, not a replacement for trusted source resolution or human approval; its semantic assessment can still be wrong.

A `VERIFIED` finding must cite at least one source that passed the evidence gate. Every cited reference must belong to the verified source set. Unsupported references block that specialist's report.

## 3. Runtime controls

- Accepts only factory version `1.0.1` and blueprint schema `1.0`; checks issue metadata, declared limits and the expected specialist template sequence.
- Recomputes the blueprint and specialist fingerprints before execution. Fingerprints are integrity hashes, not signatures.
- Enforces a built-in capability allowlist, parent runtime limits and mandatory forbidden capabilities.
- Requires read-only permission flags plus all mandatory approval-policy requirements, even though this runtime exposes no action tools.
- Maximum 5 children, concurrency 1–3, per-task timeout at most 300 seconds, and at most one retry. Child limits may not exceed the parent factory's declared limits.
- Specialist definitions must match the issue's time horizon and domain; incomplete prefixes must remain marked PARTIAL.
- Uses a stable per-specialist idempotency key within a run.
- Passes AbortSignal to adapters for cancellation.
- Uses in-memory state history and reports; it does not claim durable storage.
- Does not promote, update policy, approve actions, or issue external writes.

The orchestrator returns a declared execution policy. It does **not** claim that the supplied adapter is sandboxed or that its permissions were independently enforced. That enforcement must live in the trusted adapter and its tool server.

## 4. Security and trust limitations

This module is a coordination and contract-validation layer, not a security boundary by itself.

- A SHA-256 fingerprint detects accidental or unapproved content changes when the digest is trusted; it is not a digital signature or authenticated identity.
- The evidence adapter is a trusted component. It must resolve references against approved sources, enforce access controls, calculate digests from fetched content, record retrieval time, apply deterministic freshness and conflict policies, and protect against prompt injection in source content.
- The in-memory orchestrator enforces the declared retrieval-freshness, source-date and conflict-assessment contract. It still does not authenticate publishers or independently prove that the resolver's conflict classification is correct. Its Evidence Integrity specialist is a model-based review step, not a substitute for trusted source resolution.
- The specialist adapter must enforce allowed tools server-side and expose only read-only operations. Do not rely on model instructions or blueprint text to enforce permissions.
- Adapters must not expose secrets or unnecessary personal data to model context.
- The optional OpenAI adapter disables SDK trace export for these source-bearing runs. This does not prevent the model provider from receiving the supplied evidence as request input; only send evidence that is authorized for that provider and appropriately minimized/redacted.
- The optional local evidence-file CLI verifies content digests and reference-set completeness only. Because the evidence file and digest may come from the same operator, it does not authenticate the publisher or prove the source is genuine.
- In-memory run history is lost when the process exits. Production requires a durable event store, authenticated service identities, signed approval records, replay protection, retention controls, monitoring and recovery.

## 5. Optional OpenAI Agents SDK adapter

`src/openai-agents-sdk-adapter.mjs` creates one model-backed specialist per factory blueprint. It uses the official JavaScript/TypeScript Agents SDK with a structured Zod output contract. The Agent is deliberately configured with empty tools, handoffs and MCP servers; it receives only the verified source content already checked by the orchestrator. It cannot browse, edit files, write to systems, create more agents, deploy, delete or carry out external actions.

The adapter uses `Runner` with `tracingDisabled: true` and `traceIncludeSensitiveData: false`. SDK tracing can be disabled through Runner configuration; this adapter turns it off because source excerpts are passed in the model request. This controls the separate SDK trace pipeline; it does not prevent the model provider from receiving the prompt content.

The SDK package is an optional runtime dependency, not required by the dependency-free base tests. The reviewed package release is `@openai/agents@0.22.0` and its release notes list Zod 4.6.6. Install those exact versions in an isolated Node.js 24 environment before running the model CLI:

```sh
npm init -y
npm install --save-exact @openai/agents@0.22.0 zod@4.6.6
```

Keep `OPENAI_API_KEY` in a runtime secret manager or environment variable; never commit it. The local CLI sends the evidence content to the configured model provider. Only send information that is approved for that provider and has been minimized/redacted. The adapter disables the SDK's separate trace export, but that does not prevent model-request processing by the provider.

The local-file CLI is intentionally a fail-closed demonstration: it validates local digests, marks conflicts UNASSESSED, and exits BLOCKED before loading the SDK or sending any evidence to a model. It cannot run model specialists until a trusted evidence resolver is connected. The intended command shape for a future trusted-resolver-backed runtime is:

```sh
node scripts/run-autopilot-family.mjs --blueprint blueprint.json --evidence evidence.json
```

The repository includes illustrative placeholder files:

```sh
node scripts/run-autopilot-family.mjs \
  --blueprint examples/autopilot-issue.cross-temporal.json \
  --evidence examples/autopilot-evidence.local.example.json
```

The sample content and publisher are placeholders, not genuine business evidence. Replace them with authorized, verified source records before any meaningful analysis. Optional flags: `--model <model>`, `--max-concurrency 1..3`, `--timeout-ms 100..300000`. The local evidence adapter recomputes each content digest and requires the references to match the blueprint exactly. It cannot independently authenticate publishers or external source origins. A future trusted source-resolver service must do that before any real deployment.

OpenAI documents two common orchestration styles: manager-controlled agents-as-tools when one coordinator owns the final synthesis, and handoffs when a specialist should take over the conversation. This QQQ design uses code-owned bounded orchestration and a single manager/synthesizer. The SDK also supports approval interruptions for sensitive tool calls; this version has no side-effect tools to approve. No sensitive action is enabled by simply installing the SDK.

## 6. Durable runtime and approval roadmap

The repository remains Node.js / ESM. The managed Agents API provides durable sessions, orchestration and recovery, but a cloud runtime would need its own data, approval and environment review before adoption.

The remaining requirements are:
1. deploy a trusted source resolver with access control, source provenance, timestamps, sanitization, digest verification, deterministic freshness thresholds and conflict classification;
2. add server-side authenticated run identity, durable run/event persistence and atomic idempotency records;
3. keep tool execution disabled until the tool server enforces exact capability allowlists independently of model instructions;
4. integrate authenticated independent approval, exact proposal/version binding, expiry and replay protection before any side effect;
5. implement retention, deletion, recovery and audit policies;
6. pass independent security review and staging acceptance before any production use.

## 7. Running tests

```sh
node --test test/autopilot-orchestrator.test.mjs
node --test test/openai-agents-sdk-adapter.test.mjs
node --test
```

The adapter tests inject a fake SDK and do not call the OpenAI API. Current test inventory: 30 factory tests, 38 orchestrator tests, and 6 SDK adapter tests (74 total). They are added to the repository test discovery, but no pass is claimed until a successful Node.js 24 run on the exact PR head is recorded.

## 8. Reference documentation

- OpenAI Agents SDK for JavaScript/TypeScript: https://openai.github.io/openai-agents-js/
- Agents SDK orchestration patterns: https://openai.github.io/openai-agents-js/guides/multi-agent/
- Agents SDK execution and Runner configuration: https://openai.github.io/openai-agents-js/guides/running-agents/
- Agents SDK human approval interruptions: https://openai.github.io/openai-agents-js/guides/human-in-the-loop/
- Agents SDK release history: https://github.com/openai/openai-agents-js/releases
- NIST NCCoE software and AI agent identity/authorization concept paper: https://www.nist.gov/news-events/news/2026/02/new-concept-paper-identity-and-authority-software-agents

**Current disposition: IN-MEMORY ORCHESTRATION + OPTIONAL READ-ONLY SDK ADAPTER IMPLEMENTED / TRUSTED LIVE SOURCE RESOLVER NOT CONNECTED / MODEL EXECUTION NOT YET VERIFIED / DURABLE STATE NOT IMPLEMENTED / FRESHNESS AND CONFLICT POLICIES NOT MACHINE-ENFORCED / PRODUCTION HOLD.**
