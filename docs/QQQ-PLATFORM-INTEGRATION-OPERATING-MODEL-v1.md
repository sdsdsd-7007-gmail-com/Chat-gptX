# QQQ Unified Platform Integration & Operating Model — v1.2.1

**Version:** 1.2.1-draft  
**Updated:** 2026-11-13  
**Status:** architecture / integration specification  
**Created:** 2026-11-13  
**Repository:** sdsdsd7007-uxx/Chat-gptX  
**Branch:** feature/qqq-advanced-intelligence-governance-v1  
**Release posture:** Production HOLD; background runtime NOT VERIFIED  
**Design rule:** one governed portfolio, one evidence vocabulary, versioned platform adapters, bounded execution.

## 1. Executive decision

Organize the QQQ ecosystem as a **modular control plane with bounded platform adapters and task workers**, not as an unbounded swarm or a separate service for every noun, factor or idea.

The canonical hierarchy is:

`PORTFOLIO → PROJECT → DOMAIN → WORKSTREAM → SUBPROJECT → COMPONENT / FACTOR → WORK ITEM`

Every node receives a stable ID, a parent, a named owner role, lifecycle state, source references, version, dependencies, acceptance criteria and evidence. A new microservice/agent is justified only by a distinct security boundary, data boundary, scaling need, operational owner or independent release lifecycle. Otherwise it remains a logical module in the shared system.

This document is a design and connector-inventory record. It does not create a daemon, connect a new API credential, activate a database, enable recurring jobs or authorize production writes.

## 2. Platform inventory and intended responsibility

| Platform | QQQ responsibility | Appropriate use | Current observed state / limitation |
|---|---|---|---|
| GitHub | Canonical code, contracts, issues, PRs, CI, release evidence | Versioned source, reviews, tests, workflow evidence and release decisions | Private repository connected; PR #44/#46 remain OPEN/DRAFT; current exact-head CI is inconclusive/failing before runner steps; no independent human APPROVED review recorded |
| Dropbox | Document library, source artifacts, controlled registers and export archive | Read-only discovery, evidence archive, reviewed reports and knowledge documents | Connected; Q/ZX3/Z/Q-APEX folders and Paper docs observed; validation plan states DRY RUN ONLY; existing sources left unchanged |
| Supabase | Transactional registry, Auth, RLS, durable queues, telemetry tables and Edge Functions | Staging data plane only after the project is restored and authorization reviewed | QQQ OMEGA X - STAGING project is INACTIVE; Postgres metadata visible, database table/migration queries time out; one Edge Function qqq-read-api is registered ACTIVE (v6), but this does not prove the inactive project/database is operational |
| OpenAI Platform | Model reasoning, tool orchestration, bounded agent sessions, structured outputs and evaluation | Use API/Agents runtime for scoped, observable task workflows; maintain external deterministic policy and system-of-record controls | No OpenAI API project/key/endpoint was exposed through the current connected tools; platform documentation was researched, but no API session or background service was started |
| Consensus | Scholarly search and discovery | Find peer-reviewed papers and retrieve bibliographic records before citing | Search/fetch used for agent governance, assurance and trustworthy-agent literature; abstracts/records, not complete full-text review |
| SciSpace | Literature search, paper records and structured comparison | Discover papers, compare methods, surface limitations and export a review table | Search/fetch used; this is research discovery, not an automated scientific-certification service |
| Base44 | Rapid product/app prototyping | Build a reviewable UI or thin prototype when a validated requirement exists | Connected account returned zero owned apps; no app was created |
| Lovable | UI/product prototyping and design iteration | Prototype dashboard / workbench interfaces after API contracts stabilize | One free workspace observed with zero projects; no project was created |
| Plugin Creator | Package narrowly scoped, reusable app integrations | Create private plugin only after the API contracts, scopes, data handling and tests are defined | No eligible owned personal plugin found; none created |
| Public Equity Investing workflow | Domain-specific listed-equity research | Separate source-backed research workflow, not a general infrastructure or daemon | Treat as a specialist domain module; no trading, brokerage action or investment decision automation is authorized by this architecture |

**Connector availability is not the same as project authorization.** Each platform adapter must record its authenticated account/workspace, app installation, scopes, data classes, region/retention constraints, owner, rate limits and failure behavior.

## 3. Unified architecture

```text
              QQQ PORTFOLIO CONTROL PLANE
        Strategy / Portfolio / Policy / Ownership
                           |
              Canonical Project Registry
                           |
        Ontology + Factor Graph + Dependency Graph
                           |
                 Task & Evidence Router
                           |
          +----------------+----------------+
          |                |                |
       RESEARCH         ENGINEERING        OPERATIONS
  Consensus/SciSpace   GitHub/CI          Supabase queues
  OpenAI/web sources   test harness       approved adapters
          |                |                |
          +----------------+----------------+
                           |
             Evidence / Provenance Gate
                           |
        Deterministic Policy + Human Approval
                           |
            Bounded Staging Execution Only
                           |
              Independent Verification
                           |
             KPIs / Audit / Learning Loop
                           |
              Versioned Improvement Proposal
```

### Control-plane capabilities
1. Portfolio and project registry with stable IDs and parent-child lineage.
2. Factor and relation graph that records assumptions, causal hypotheses, dependencies, conflicts and evidence.
3. Intelligence service that separates source facts, interpretations, hypotheses and unknowns.
4. Recommendation service that ranks options but cannot authorize execution.
5. Deterministic policy boundary outside the model's self-modifiable context.
6. Task queue and scheduler with quotas, idempotency, expiry, retries, cancellation, dead-letter state and safe stop.
7. Evidence ledger with source identity, retrieval time, version, digest, test trace and reviewer decision.
8. Observability for traces, metrics, logs, freshness and operational health.
9. Independent assurance and release decision.
10. Learning loop that creates proposals, not silent production self-modification.

### Data plane
- **GitHub:** code, schemas, workflow definitions, issues, PRs, immutable commit references.
- **Dropbox:** source documents, project archives, signed reports and reviewed exports.
- **Supabase:** live transactional records and queue state only when restored and accepted.
- **OpenAI Platform:** model/tool execution traces and session state under the selected API's retention and data-residency terms.
- **Research providers:** metadata, paper links, abstracts and licensed full text where available and permitted.
- **Prototype builders:** UI only; never become an implicit system of record.

## 4. Strategic / Conceptual / Tactical integration

| Layer | Owns | Required artifacts | Must not do |
|---|---|---|---|
| Strategic | Mission, portfolio outcomes, priorities, risk appetite, policies, country priorities, decision rights | Strategy IDs, objectives, KPI definitions, RACI, policy version and review dates | Grant blanket operational credentials or treat model recommendations as approval |
| Conceptual | Ontology, factor decomposition, relationships, domain models, architecture, API/event contracts, source taxonomy | Model/version IDs, dependency graph, data contracts, threat model, evaluation rubric | Treat correlation as causation or unverified concepts as implemented systems |
| Tactical | Issues, bounded work items, code, CI, queue jobs, deployment manifests, monitoring, recovery drills | Task IDs, commit SHA, environment, test report, run ID, evidence references and rollback | Promote to production when evidence or independent approval is missing |

Every tactical task must reference one strategic objective and one conceptual model version. Orphan tasks are unscoped and cannot be promoted.

## 5. Component taxonomy: logical units before separate services

The registry in `QQQ-MASTER-COMPONENT-REGISTRY-v1.csv` defines the initial logical portfolio. It includes shared cross-cutting engines and domain-specific subproject templates. “Unit” or “engine” is a design boundary, not proof of a running process.

Recommended shared domains:
- Portfolio and ontology
- Factor decomposition
- Relationship and causal mapping
- Research and discovery
- Study and knowledge assimilation
- Recommendation and decision support
- Scenario and simulation
- Time and geospatial intelligence
- Evidence and provenance
- Identity, policy and approval
- Workflow orchestration and durable queues
- Testing, evaluation and benchmarking
- Observability, reliability and recovery
- Country context and localization
- Learning and versioned improvement

For each domain, instantiate per-project logical subprojects only when they have distinct objectives, data scope, owners, metrics or acceptance criteria. Reuse shared engine interfaces; avoid duplicate copies of the same scheduler, evidence ledger, or approval service.

## 6. Autopilot operating contract

Autopilot is a **bounded task lifecycle**, not an instruction to run indefinitely.

```text
TRIGGER → SCOPE → AUTHORIZE READ → INGEST → VALIDATE
  → ANALYZE → RECOMMEND → SANDBOX TEST
  → HUMAN APPROVAL (when required)
  → BOUNDED STAGING ACTION
  → INDEPENDENT VERIFY → MEASURE → LEARN
  → VERSIONED PROPOSAL → STOP / NEXT APPROVED CYCLE
```

Minimum runtime safeguards:
- Separate identities for user, model/agent, worker and approver.
- Short-lived, scope-bound credentials; never expose service-role or private keys to client/model context.
- Per-tool allowlists covering resource, environment, operation and data class.
- Explicit human approval for production, irreversible, financial/legal, privacy-sensitive and permission-changing actions.
- Signed approval bound to exact artifact digest, version, environment, scope and expiry.
- Durable single-use approval consumption and idempotent writer semantics.
- Deadlines, concurrency caps, retry ceilings, backoff, circuit breakers, budget limits and cancellation.
- Immutable/append-only audit and independent post-action verification.
- Stop on stale evidence, authorization mismatch, unknown identity, quota breach, repeated errors or failed critical tests.
- No agent may alter its own policy, approval requirements or reviewer assignment.

A scheduled job is not proof of a continuously operating daemon. “ONLINE-VERIFIED” requires a named deployed service, authenticated health check, current version, fresh heartbeat, observable run trace, accountable owner and recovery procedure.

## 7. Time, space and evidence contracts

All event records distinguish:
- `occurred_at`: source-claimed time of the event.
- `observed_at`: sensor/source observation time.
- `recorded_at`: trusted platform persistence time.
- `valid_from` / `valid_to`: assertion validity window.
- `source_timezone`: IANA timezone when supplied; retain original offset.
- `position`: coordinates/geometry and explicit CRS.
- `spatial_accuracy_m`: source-backed uncertainty; null if unknown.
- `source_id`, `source_version`, `retrieved_at`, `content_digest`, `authentication_status`.
- `epistemic_status`: FACT / SOURCE_CLAIM / ESTIMATE / HYPOTHESIS / INTERPRETATION / UNKNOWN.

Corrections append a superseding event; do not silently rewrite history. A digest detects content change but does not prove source truth or approver identity.

## 8. KPI dictionary

Every KPI requires a definition, unit, numerator/denominator where applicable, source, owner, measurement window, freshness threshold, target, alert threshold and response playbook.

| KPI | Formula / measure | Rule |
|---|---|---|
| Evidence Coverage | Records with all required provenance / records assessed × 100 | Does not prove truth |
| Test Pass Rate | Required tests passed / required tests executed × 100 | Tie to exact commit and workflow |
| Independent Review Coverage | Changes independently reviewed / changes requiring review × 100 | Critical hard gate |
| Unauthorized Execution | Count of executed unauthorized actions | Target zero; any event is an incident |
| Freshness Compliance | Records inside domain freshness window / records monitored × 100 | Report stale and missing sources separately |
| Task Completion Reliability | Tasks meeting acceptance / tasks attempted | Report by task class and include failures |
| Queue Age | Oldest queued task age, plus p50/p95/max | Must come from live queue telemetry |
| Recovery Success | Successful witnessed restore tests / scheduled restore tests | Include measured RTO/RPO |
| Cost per Accepted Outcome | Attributable compute/tool cost / accepted deliverables | Include retries and human review |
| Learning Gain | Post-test score minus baseline score on same rubric | Do not use unsupported “self-learning” claims |
| Citation Support Rate | Claims supported by checked source / material claims sampled | Human sample and method disclosed |
| Spatial/Temporal Validity | Valid records / records requiring coordinate/time validation | Do not equate syntax validity with accuracy |

Critical gates are non-compensable: a high average KPI cannot offset failed security, privacy, authority, evidence or release controls.

## 9. Provider-specific implementation guidance

### Supabase
- Keep project and database staging-only.
- Restore only after plan/cost and project owner confirmation, then inspect migrations, schemas, functions, grants, RLS, policies and database logs.
- Review `qqq_read_resource` before enabling its service-role-backed Edge Function for any operational use. The Edge Function verifies a JWT but uses a service-role client for the RPC; tenant ownership, role/scope, function grants and search_path must be verified inside the RPC/database layer.
- Prefer Postgres-native durable queues (`pgmq`) for bounded background jobs, with Cron only as a trigger/scheduler and Edge Functions as bounded workers. Never expose raw queue tables to clients without RLS and explicit role grants.
- Never expose service_role credentials to browser clients or model prompts.
- Run Supabase security/performance advisors and tests after any approved DDL change.

### OpenAI Platform
- Choose the runtime by control needs: Responses API for direct model/tool calls; Agents SDK where application code owns orchestration, state and approvals; managed Agents API for hosted sessions and long-running tool workflows when its retention, region and lifecycle characteristics fit.
- The current Agents API overview describes OpenAI-managed durable sessions, orchestration and recovery, but also states U.S.-only data residency and no Zero Data Retention (ZDR) support. A self-hosted sandbox does not change that Agents API data-control status. Do not route restricted or country-sensitive content until retention, residency and legal requirements are approved.
- Instrument model, tool, handoff and root/child traces. Record model, prompt/config version, tool policy, token/cost, latency, result and evaluator outcome.
- Keep deterministic policy, durable system-of-record state and release authority outside the model.
- Verify current data retention and data-residency terms before routing confidential, personal, country-sensitive or regulated information.
- No API key, project or hosted agent service was available in the current connected account context; only documentation was researched.

### GitHub
- Keep contracts, schemas, test suites, workflow files and release records versioned.
- Pin third-party actions to verified full commit SHAs; use OIDC rather than long-lived cloud credentials where supported; produce artifact provenance/attestations where feasible.
- Require branch protection/rulesets, required CI, independent review and CODEOWNERS for sensitive paths.
- A green historical workflow is valid only for the exact commit and workflow it tested.

### Dropbox
- Maintain the existing dry-run rule for source inventory. Preserve existing files and Paper documents.
- Add new reports as separate artifacts; never move/overwrite or relabel source records as production-ready without a separately scoped decision.
- Use source IDs, paths, revisions, metadata and hashes where possible. Search/list is not an account-wide inventory unless all pages and all agreed roots are inspected.

### Consensus and SciSpace
- Use these providers for literature discovery and structured synthesis. Verify paper metadata and source links; separate peer-reviewed results, preprints, vendor claims and proposed methods.
- Do not treat multiple model summaries as independent evidence or paper abstracts as a full-text appraisal.
- Evaluate agent systems at component, interaction/integration and end-to-end levels; include failure, bias, security, cost and human review.

### Base44, Lovable and Plugin Creator
- Use builders for prototypes and controlled UI/application work after the data contracts are stable.
- Do not make a builder project the source of truth by default.
- Build a plugin only when one stable API contract, permission model, input/output schema and acceptance suite exist.

### Public Equity Investing
- Keep public-equity research a separate domain module with market-data provenance, valuation assumptions, scenario analysis and human decision responsibility. It is not an infrastructure control engine and does not grant authority to place trades.

## 10. Research basis and design implications

Research reviewed in this cycle included:
- *A Trace-Based Assurance Framework for Agentic AI Orchestration: Contracts, Testing, and Governance* (2026): supports explicit step/trace contracts, deterministic replay, fault injection and per-agent capability mediation.
- *TRiSM for Agentic AI* (AI Open, 2026) and *A Survey on Trustworthy LLM Agents* (KDD 2025): reinforce trust, risk, security, privacy and lifecycle governance.
- *MOSAic: A Multi-Level Framework for Observing and Evaluating Performance of Multi-Agent Systems* (2026): argues for component-, integration- and system-level process evaluation, rather than endpoint-only success.
- *Safe and Scalable Collaboration in Multiagent LLM Systems* (IEEE TSMC, 2026): reviews coordination, security and trust-stack concerns.
- *The Expanding Audit Surface* (2026) and *Reliability and Risk-of-Bias in the Evaluation of LLM-based Agents* (2026): are discovery-stage literature records; verify publication/peer-review status before using as normative standards.

Useful primary references:
- OpenAI Agents API: https://openai.com/index/introducing-the-agents-api
- OpenAI Agents API overview: https://developers.openai.com/api/docs/guides/agents-api/overview
- OpenAI Agents tracing: https://developers.openai.com/api/docs/guides/agents/tracing
- OpenAI agent observability: https://developers.openai.com/api/docs/guides/agents-api/observability
- GitHub Actions security hardening: https://docs.github.com/en/actions/security-for-github-actions/security-guides/security-hardening-for-github-actions
- GitHub artifact attestations: https://docs.github.com/en/actions/concepts/security/artifact-attestations
- Supabase Queues: https://supabase.com/docs/guides/queues
- Supabase RLS: https://supabase.com/docs/guides/database/postgres/row-level-security
- Supabase scheduling Edge Functions: https://supabase.com/docs/guides/functions/schedule-functions
- NIST AI RMF: https://www.nist.gov/itl/ai-risk-management-framework

## 11. Current state and blockers

| Item | State observed | Interpretation |
|---|---|---|
| GitHub PR #44 | OPEN / DRAFT / UNMERGED | Architecture and integration documents are proposals |
| GitHub PR #46 | OPEN / DRAFT / UNMERGED | Approval verifier has in-memory tests; external trust adapters not connected |
| GitHub PR #43 | OPEN / DRAFT / UNMERGED | QGS remediation candidate; last recorded exact-head policy and PostgreSQL acceptance passed |
| Supabase QQQ OMEGA X - STAGING | INACTIVE | Database not reachable to table/migration inspection; no restore performed |
| Supabase `qqq-read-api` | Function metadata ACTIVE, version 6 | Registration/metadata only; not proof of operational database or safe multi-tenant RPC |
| Supabase database/RLS | UNKNOWN | Table listing and migration queries failed/timeout; RPC definition could not be inspected |
| Supabase security advisor | No lint rows returned | Not a complete audit; inactive DB prevented schema-level confirmation |
| Dropbox source library | Existing Q/QZ structures observed; plan DRY RUN ONLY | Existing sources left unchanged |
| Base44 | 0 apps | No prototype present |
| Lovable | 1 workspace, 0 projects | No prototype present |
| Plugin Creator | 0 eligible owned personal plugins | No plugin exists |
| OpenAI Platform | Documentation researched; no direct project/key connector shown | No API runtime or background agent started |
| Continuous daemons / live dashboards | NOT VERIFIED | No 24/7 runtime, heartbeat or external monitoring evidence |

## 12. Priority roadmap

| Stage | Deliverable | Exit evidence |
|---|---|---|
| 0 — Reconcile | Reconcile project registry, historical counts, owners and source-of-truth | One versioned inventory; 42/46/48/49 conflicts resolved or retained as explicit exceptions |
| 1 — Contracts | Stable schemas for Project, Component, Factor, Task, Evidence, Recommendation, Approval, Event and KPI | Schema tests, migrations reviewed, data classification and version policy |
| 2 — Governance | Identity, roles, per-tool scopes, signed approval, artifact digest binding, reviewer independence | Forgery/replay/scope/expiry/self-approval tests and independent review |
| 3 — Staging data plane | Restore Supabase staging after plan/cost and owner review; inspect RPC/RLS and migrations | Authenticated test users; cross-tenant denial; least privilege; backup/restore |
| 4 — Workflow runtime | One durable queue, bounded worker and scheduler; start with read-only metadata reconciliation | Idempotency, retry, timeout, cancellation, DLQ and restart tests |
| 5 — Observability | End-to-end traces, freshness/heartbeat, structured logs, dashboards and alert rules | Measured metrics from actual staging runs; alert drills |
| 6 — Research/workbench | A UI prototype over read-only APIs; link source/paper records and project IDs | Accessibility, data-boundary, export and user-acceptance tests |
| 7 — Controlled expansion | One low-risk project and one country context pack | Independent review, staging acceptance, rollback and explicit scoped release decision |

## 13. Release rule

The system remains **PRODUCTION HOLD** until every applicable gate is evidenced for an exact version and environment. A model recommendation, Git commit, green CI run, Supabase function registration, Dropbox manifest or UI preview is not proof of live operational acceptance.


## 14. Mindset, learnability and capability development

The existing `QQQ-LEARNING` component is the single logical owner for learning design, practice, assessment, retention, transfer and versioned improvement. Do not create a parallel learning engine for each subject.

- Specification: `docs/QQQ-MINDSET-LEARNABILITY-DEVELOPMENT-ENGINE-v1.md`.
- Acceptance register: `docs/QQQ-LEARNABILITY-ACCEPTANCE-REGISTER-v1.csv`.
- Canonical registry row: `QQQ-LEARNING` in `docs/QQQ-MASTER-COMPONENT-REGISTRY-v1.csv`.
- Mindset is represented through observable learning behaviours (questioning, evidence use, feedback uptake, calibrated confidence and persistence with achievable challenge), not personality labels or psychological diagnosis.
- Use baseline, retrieval practice, distributed review, worked examples, interleaving, feedback, transfer tasks and delayed reassessment as suitable for the competency.
- Report learning gain, mastery, delayed retention, transfer success, feedback uptake, confidence-calibration gap, recurrent error rate, evidence coverage and time to demonstrated competence separately.
- Every result pins the competency map, source pack, curriculum, rubric, assessment and engine versions. Material rubric changes require review and prevent unqualified score comparisons across versions.
- Milestones M0–M6 remain DESIGN / NOT RUN until evidence is attached. The initial pilot is assessment-only; it does not write to production systems or authorize repository changes.
- Software delivery KPIs (DORA) remain separate from learner-development KPIs.

The specification is a design addition only. No learner telemetry, pilot dataset, assessment result, independent review, learning service or autonomous background learning daemon is claimed.


## 15. Runtime separation and technology decision

Use clear separation between durable workflow control, model reasoning, policy decisions, system-of-record state and telemetry. Do not let two independent orchestrators own the same task lifecycle.

| Concern | Preferred QQQ role | Control boundary |
|---|---|---|
| Durable orchestration | Temporal as the primary workflow authority for long-running, retryable, interruptible work | Workflow history is the durable process state; keep workflow code deterministic and place network/API/database/model side effects in Activities |
| Agent reasoning | OpenAI Agents SDK inside a bounded worker Activity where its tool loop, handoffs, guardrails, sessions and tracing add value | The SDK runs the reasoning loop; it does not own QQQ's authoritative business record or production release authority |
| Policy decision | OPA/Rego as a deterministic policy-decision service, queried by server-side enforcement points | Model output and SDK guardrails never replace server-side identity, authorization, scope, expiry or separation-of-duties checks |
| System of record | PostgreSQL/Supabase only after staging restoration and database security acceptance | Durable task lifecycle must have one authoritative owner; do not run a second independent queue state machine in Supabase when Temporal owns that workflow |
| Agent and service telemetry | OpenTelemetry-compatible traces, metrics and logs, plus provider traces where appropriate | Correlate trace IDs with task IDs, exact versions, evidence IDs, actor/service identity and evaluator outcome |
| Source and release control | GitHub branch/PR/CI with least-privilege workflow tokens and pinned action dependencies | CI is scoped to exact commit and test suite; release requires protected environment, independent review and approved artifact digest |

### Why this split

- Temporal Workflows persist ordered event history and can replay a Workflow Execution after infrastructure failure. This makes them a better fit for durable multi-step orchestration than an in-memory loop. Workflow code must remain deterministic; external calls such as API requests, database queries, file I/O and LLM invocations belong in Activities. Official guide: https://docs.temporal.io/workflows
- OpenAI Agents SDK provides the agent loop, handoffs, guardrails, sessions and built-in tracing. It also supports approval interruptions and resumable RunState. That approval interface is not identity authentication: the application must authenticate the reviewer, authorize against the server-owned run, atomically consume the pending request, and prevent replay before resuming. Official guides: https://openai.github.io/openai-agents-js/guides/sessions/ and https://openai.github.io/openai-agents-js/guides/human-in-the-loop/
- OPA separates policy decision-making from enforcement and returns decisions to policy enforcement points. The tool/worker that performs an action must enforce the result at the target boundary; a policy decision by itself does not execute or authorize a downstream system outside its declared context. Official guide: https://www.openpolicyagent.org/docs
- OpenTelemetry's GenAI conventions have moved to a dedicated repository, whose current documentation describes the GenAI conventions as **Development** status. Pin the convention/repository revision and record the schema version; do not claim stable standardization for fields that remain in development. References: https://github.com/open-telemetry/semantic-conventions-genai and https://github.com/open-telemetry/semantic-conventions-genai/blob/main/docs/gen-ai/README.md
- GitHub recommends least-privilege workflow permissions and full-length SHA pinning for actions; use short-lived OIDC federation rather than long-lived cloud credentials when a future deployment genuinely requires cloud access. References: https://docs.github.com/en/actions/reference/security/secure-use and https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments

### QQQ execution pattern

`TEMPORAL WORKFLOW → AUTHENTICATED SCOPE CHECK → OPA POLICY DECISION → AGENT SDK ACTIVITY (IF NEEDED) → HUMAN APPROVAL (IF REQUIRED) → SERVER-SIDE ATOMIC CONSUME → IDEMPOTENT SYSTEM-OF-RECORD WRITE → INDEPENDENT VERIFY → AUDIT / TELEMETRY → VERSIONED LEARNING PROPOSAL`

For a first implementation, use one low-risk, read-only reconciliation workflow. Test deterministic replay, worker restart, duplicate delivery, timeout, cancellation, stale evidence, policy denial, approval replay and ambiguous writer outcomes before enabling any write adapter.

No Temporal cluster, OPA service, OpenAI API runtime, telemetry collector, new credentials or daemon is connected by this specification. These remain architecture decisions / implementation candidates, not deployed components.

## 16. Learnability implementation status — 2026-11-13

The existing QQQ-LEARNING logical component now has a bounded deterministic assessor implementation and reviewable learning instruments. This is not an AI agent runtime or a deployed learning service.

| Artifact | Version / location | State |
|---|---|---|
| Mindset and learnability architecture | docs/QQQ-MINDSET-LEARNABILITY-DEVELOPMENT-ENGINE-v1.md v1.1.0 | Spec updated |
| Competency model | docs/QQQ-LEARNABILITY-COMPETENCY-MAP-v1.json v1.0.0 | Draft for independent subject review |
| Curriculum | docs/QQQ-LEARNABILITY-CURRICULUM-v1.md v1.0.0 | Designed; source/context review pending |
| Source pack | docs/QQQ-LEARNABILITY-SOURCE-PACK-v1.csv | Registered; full methodology/rights review pending |
| Assessment rubric | docs/QQQ-LEARNABILITY-RUBRIC-v1.md v1.0.0 | Designed; independent scoring reliability review pending |
| Baseline / transfer instrument | docs/QQQ-LEARNABILITY-BASELINE-ASSESSMENT-v1.md v1.0.0 | Designed; not administered; answer key separate |
| Reviewer answer key | docs/QQQ-LEARNABILITY-BASELINE-ANSWER-KEY-REVIEWER-ONLY-v1.md v1.0.0 | Separate reviewer/facilitator artifact; not for pre-attempt display |
| Record schema | schemas/qqq-learnability-cycle.v1.schema.json | JSON Schema 2020-12 |
| Deterministic assessor / CLI | src/learnability-assessor.mjs; src/assess-learning-cycle.mjs | Implemented |
| Contract tests | test/learnability-assessor.test.mjs | 21 local tests pass on Node.js 22.16.0 |
| Synthetic fixture | test/fixtures/learnability-demo-cycle.v1.json | DEMO ONLY; excluded from milestone completion |
| M0–M6 acceptance register | docs/QQQ-LEARNABILITY-ACCEPTANCE-REGISTER-v1.csv | Reconciled; human-dependent stages remain open |
| Change history | docs/QQQ-LEARNABILITY-CHANGELOG-v1.md | v1.1.0-draft recorded |

### Current engineering evidence

- Local test suite: **19/19 pass**, Node.js 22.16.0.
- GitHub's CI target is Node.js 24. Latest exact-head run #1029 on commit b8a1d6e19372b54d0fa43ae708e7ac3e0b4db61d had two failed jobs with no reported steps; a single bounded retry also returned failure without steps, and log retrieval returned BlobNotFound. Hosted CI is **UNVERIFIED / INCONCLUSIVE**; do not interpret this as an assertion failure or a pass.
- The assessor validates submitted shapes, pins assessor engine version 1.0.1, enforces mode-to-subject-reference separation (synthetic: versus anon:) and checks that evidence references are registered. It does not authenticate the original source, independently observe a learner, or verify the truth of submitted results.
- Synthetic records always return DEMO_ONLY. Real records can at most become READY_FOR_INDEPENDENT_REVIEW after required M5 evidence structure is present; no approval or promotion is implied.
- M0 owner/privacy acceptance, M1 independent subject review, M2 real baseline, M3 source/rights review, M4 independent scoring reliability review, M5 real learner pilot and M6 adoption decision remain open or blocked as recorded in the acceptance register.

### Runtime and promotion boundary

The assessor is a deterministic library and CLI invoked on a supplied JSON record. No learner database, agent session, scheduled learning job, model fine-tuning, telemetry collector or background process was activated. Do not claim self-learning from a code commit or synthetic result. Future persistent learner records require a separately reviewed data-protection design, learner consent/notice as appropriate, authenticated access, retention policy, deletion/correction process and isolated test/staging acceptance.

The QQQ-LEARNING registry status is IMPLEMENTED_LOCAL_TESTED_CI_UNVERIFIED. The platform remains in **PRODUCTION HOLD**.
