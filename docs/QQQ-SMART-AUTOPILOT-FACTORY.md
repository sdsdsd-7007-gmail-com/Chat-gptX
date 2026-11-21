# QQQ Smart Autopilot Factory — Temporal Specialist System

**Version:** 1.0.1  
**Implementation branch:** `feature/qqq-smart-autopilot-factory-v1`  
**Status:** bounded blueprint factory v1.0.1 and in-memory evidence-gated orchestration implemented; optional read-only Agents SDK adapter added; live API execution, trusted external source resolution and production deployment remain unverified.

## 1. Mission

The Smart Autopilot Factory turns a well-scoped issue into a small, versioned family of specialist autopilot blueprints. It separates work by time horizon and domain, gives each specialist a narrow mandate, and provides a measured learning loop for proposing better future versions.

It extends the repository's existing Intelligence + Recommendation Engine contract and ASSD study cycle. It does not replace them.

**Design principle:** one governed factory creates bounded specialist definitions; specialists analyze and recommend; independently authorized systems decide whether any external action may occur.

## 2. Architecture

```text
PAST EVIDENCE ─┐
CURRENT SIGNALS ├──> ISSUE INTAKE + EVIDENCE REGISTER
FUTURE DRIVERS ─┘                 |
                                  v
                       META AUTOPILOT FACTORY
                                  |
                                  v
                    EVIDENCE INTEGRITY SPECIALIST
                                  |
                    +-------------+-------------+
                    |                           |
                 NOT PASS                       PASS
                    |                           |
                    v                           v
                  HOLD              +------------+------------+
                                    |            |            |
                                    v            v            v
                                  PAST         NOW         FUTURE
                                Historical   Current      Scenario
                                 review      triage      foresight
                                    |            |            |
                                    +------------+------------+
                                                 |
                                      DOMAIN SPECIALIST
                             Operations / Data / Security /
                          Software / Strategy / Service /
                                  Sustainability
                                                 |
                                                 v
                                   INDEPENDENT SYNTHESIS
                                                 |
                                                 v
                                 RECOMMENDATIONS — NOT PERMISSION
                                                 |
                                      HUMAN / POLICY GATE
                                                 |
                                  SEPARATE AUTHORIZED RUNTIME
                                                 |
                                                 v
                                  OUTCOME METRICS + AUDIT
                                                 |
                                                 v
                                   LEARNING / EVAL / VERSION
                                                 |
                                       INDEPENDENT REVIEW
                                                 |
                                      NEXT VERSION OR REJECT
```

The Evidence Integrity specialist is executed first. If it does not return a schema-valid `PASS` and cite every registered source, the orchestrator blocks all temporal and domain specialists. Its review improves traceability but does not authenticate source publishers or replace independent human review.

## 3. The three time horizons

| Horizon | Specialist | Core question | Required outputs |
|---|---|---|---|
| PAST | Historical Review | What happened, what is verified, and what can be learned? | Dated timeline, root-cause hypotheses, lessons, open questions |
| NOW | Current-State Triage | What is true now, how fresh is the evidence, and what needs attention? | Current-state snapshot, impact/priority, response options, verification checklist |
| FUTURE | Future Foresight | What could plausibly happen, what signals would warn us, and how can we prepare? | Conditional scenarios, assumptions, early-warning indicators, contingency options |

The intake must state the time horizon. The factory does not silently infer whether evidence is historical, current or predictive. Cross-temporal issues activate all three specialists.

Future outputs are conditional scenarios, not certainty claims. Historical findings require dated evidence and distinguish causation from correlation. Current assessments label source freshness and missing live data.

## 4. Specialist catalogue

Every blueprint contains a clear mandate, work plan, output contract, evaluation metrics, evidence references, bounded runtime limits, capability allowlist and prohibited capabilities.

| Specialist | Focus |
|---|---|
| Evidence Integrity | Provenance, traceability, freshness, contradictions and unsupported claims |
| Historical Review | Timeline reconstruction, contributing-factor analysis and lessons learned |
| Current-State Triage | Freshness, impact, urgency, dependencies and response options |
| Future Foresight | Scenarios, assumptions, leading indicators and preparedness |
| Operations Optimization | Process constraints, queues, handoffs, service levels and improvement |
| Data Integrity | Contracts, lineage, duplicates, conflicts, completeness and reconciliation |
| Security Governance | Defensive control review, least privilege, approval and audit boundaries |
| Software Reliability | Exact-version change impact, tests, dependencies and rollback readiness |
| Strategy Alignment | Objectives, alternatives, trade-offs and outcome measures |
| Service Quality | User impact, service journeys, reliability and feedback |
| Resource Sustainability | Resource flows, lifecycle assumptions, waste and resilience |

The factory generates the temporal specialists plus the matching domain specialist and evidence specialist. A hard cap limits the family to five children in v1.0.1. Effective limits, including the evidence-reference cap, are copied into the output blueprint so the applied policy is inspectable. A capped result is marked `PARTIAL`, never silently represented as complete.

## 5. How the factory creates smarter specialists

### Stage A — Intake

Required: issue ID, title, description, requester, UTC creation time, time horizon, domain, severity and evidence references. Future and cross-temporal issues must also provide `futurePlanningHorizonDays` (1–3650). This prevents open-ended forecasting. Missing evidence or a missing future planning horizon blocks the generated child blueprints.

### Stage B — Specialization

The factory selects only from the reviewed template catalogue. It creates versioned declarative blueprints, not arbitrary model-generated code. Each child receives a narrow task, an output contract and relevant capability scopes.

### Stage C — Independent evidence review

Specialists must cite registered evidence references. Unknown, stale, contradictory or unsupported inputs remain explicit. Critical issues require human review before recommendations can be actioned.

### Stage D — Recommendation synthesis

The intelligence layer reports what is known, how it is known, what is uncertain and what changed. The recommendation layer compares options, dependencies, risks, owners, acceptance criteria, monitoring and rollback.

### Stage E — Measurement and learning

`assessAutopilotOutcome(spec, evaluation, policy)` compares a defined baseline to an observed result. It only accepts an approved metric catalogue, a benchmark ID, a configurable minimum of at least five observations, a measurement timestamp and evidence references. Ratio metrics are constrained to the 0–1 range. The example `config.evaluation` object can be passed as the policy argument; unapproved metric names are rejected.

Possible decisions:
- `IMPROVEMENT_CANDIDATE`: the measured metric improved; create a review candidate.
- `NO_PROMOTION`: the metric did not improve.
- `NEEDS_EVIDENCE`: the benchmark, sample or evidence is insufficient.

A learning candidate never edits code, changes permissions, changes policy, or promotes itself. A new version requires regression tests, safety evaluation, independent review and a separate release decision. SHA-256 fingerprints provide deterministic integrity identifiers; they are not digital signatures, reviewer authentication, or proof of evidence authenticity.

## 6. Autonomy and security boundaries

V1.0.1 is **PLAN_ONLY / ANALYSIS_ONLY**. It creates specifications; it does not instantiate model agents or execute external tools.

Hard controls:
- Children cannot create children: `maxChildAutopilots = 0`, `maxDepth = 1`.
- Read-only by default. No production writes, deployment, deletion, financial execution or external publishing.
- No access to credentials or secrets.
- No policy, permission, approval-gate or source-registry self-modification.
- Bounded iterations, tool-call budget, timeout, cancellation and idempotency requirements.
- The factory cannot remove forbidden capabilities through caller-supplied options.
- Missing, extra, malformed or digest-mismatched evidence fails closed. The orchestrator now enforces a configurable maximum retrieval age (default 48 hours), future clock-skew bound (default 5 minutes), valid source dates, source-date/retrieval chronology and an optional per-run maximum source age. It requires an explicit resolver-supplied conflict assessment: missing/unassessed or unresolved conflicts fail closed; resolved conflicts must cite registered sources and include bounded documented resolutions. The resolver's conflict classification remains a trusted assertion, not independent proof of publisher authenticity or semantic correctness. Domain-specific source-age thresholds must be configured for the issue and evidence types.
- A consequential side effect requires a separate trusted approval service, authenticated reviewer, exact proposal/version binding, expiry and replay protection.
- Reviewer identity fields or caller-created approval objects are not proof of authentication.
- Every proposed change needs owner, independent reviewer, evidence, version, decision and rollback plan.

Do not grant a child agent a capability merely because it appears in its blueprint. The eventual runtime must enforce capability scopes at every tool boundary.

## 7. Learning KPIs

Measure these from actual run records; do not invent values when runtime telemetry is absent.

| KPI | Definition |
|---|---|
| Evidence coverage | Material findings with valid source references / all material findings |
| Fresh evidence coverage | Findings supported by sources within the declared freshness window |
| Specialist acceptance rate | Specialist outputs accepted by an independent reviewer / outputs reviewed |
| Triage quality | Correct priority and routing against a reviewed benchmark |
| False-positive rate | Findings later rejected as unsupported / findings reviewed |
| Forecast calibration | Accuracy of dated, testable scenario indicators over repeated cohorts |
| Rework rate | Outputs returned for material correction / outputs reviewed |
| Cost per accepted result | Measured runtime cost divided by accepted deliverables |
| p95 cycle latency | 95th percentile of measured start-to-accepted-output duration |
| Unauthorized side effects | Count of side effects without required authorization; target is zero |

A better model, longer prompt or larger swarm is not automatically a smarter system. Complexity must earn its place through repeatable quality gains after cost, latency, reliability and safety are measured.

## 8. Implementation inventory

| Component | Path | State |
|---|---|---|
| Factory and temporal/domain template selection | `src/autopilot-factory.mjs` | Implemented; v1.0.1 |
| Versioned output contract | `schemas/qqq-autopilot-blueprint.v1.schema.json` | Added |
| Example bounded policy | `config/qqq-autopilot-factory.example.json` | Added |
| Factory regression tests | `test/autopilot-factory.test.mjs` | 30 tests added; execution pending CI |
| In-memory evidence-gated orchestrator | `src/autopilot-orchestrator.mjs` | Implemented; live evidence validation pending |
| Read-only OpenAI Agents SDK adapter | `src/openai-agents-sdk-adapter.mjs` | Implemented; live model call not verified |
| Model runtime CLI | `scripts/run-autopilot-family.mjs` | Added; local evidence digest mode only |
| SDK adapter tests | `test/openai-agents-sdk-adapter.test.mjs` | 6 tests added; execution pending CI |
| Orchestrator contract tests | `test/autopilot-orchestrator.test.mjs` | 37 tests added; execution pending exact-head CI |
| Orchestrator design and trust boundaries | `docs/QQQ-SMART-AUTOPILOT-ORCHESTRATOR.md` | Added |
| Isolated Node 24 validation workflow | `.github/workflows/qqq-autopilot-node24.yml` | Added; runner failed before steps |
| Operating design and controls | `docs/QQQ-SMART-AUTOPILOT-FACTORY.md` | Added |

## 9. Roadmap and acceptance gates

1. **Blueprint foundation (this PR):** deterministic factory, temporal and domain specialists, schema, limits, tests and documentation.
2. **Model runtime:** optional read-only OpenAI Agents SDK adapter and local CLI are implemented. Next, verify the first model invocation in an approved isolated Node.js 24 environment, using approved evidence only. Durable state, trusted source provenance and authenticated approvals remain separate requirements.
3. **Evidence adapters:** connect approved read-only sources with authenticated provenance, per-source freshness policies and independently auditable conflict classification. The current orchestrator enforces the returned policy contract but does not itself authenticate publishers.
4. **Durable orchestration:** persist state, support resume/cancel, bounded retries, idempotency and explicit failure states.
5. **Human authorization:** integrate trusted identity, reviewer separation, signed/verified approval, expiry and one-time use.
6. **Evaluation flywheel:** maintain versioned historical/current/future benchmarks, trace runs, regression suites and cost/quality comparisons.
7. **Staging and production:** independent security review, access review, restore/rollback drill, operational-owner acceptance and separately authorized release.

No roadmap stage is considered complete because its design is documented. Each needs implementation evidence and acceptance against the exact version.

## 10. Using the blueprint generator and running tests

Generate a cross-temporal specialist family from the sample issue using the versioned example configuration:

```sh
node scripts/create-autopilot-blueprint.mjs --config config/qqq-autopilot-factory.example.json < examples/autopilot-issue.cross-temporal.json
```

The CLI checks the configuration schema and factory version before applying it, then writes a JSON blueprint to stdout. Exit codes are: `0` = PROPOSED, `1` = invalid input, `2` = BLOCKED, and `3` = PARTIAL due to the child cap. Replace example evidence IDs with authorized, resolvable evidence references before relying on any output. The CLI does not validate that a reference resolves to an authentic source.

Run the focused tests and full suite:

```sh
node --test test/autopilot-factory.test.mjs
node --test
```

Node.js 24 is the repository CI target. The portable exact-head verifier writes a log and machine-readable result:

```sh
EXPECTED_SHA="$(git rev-parse HEAD)" bash scripts/verify-qqq-autopilot-factory.sh
```

Use the script only on an approved isolated development host or CI runner. This PR adds the tests and verifier but does not claim that either has passed until a successful run on the exact PR head is recorded.

## 11. Research basis

- OpenAI Agents SDK recommends starting with one narrowly scoped agent, defining tools and structured outputs, and adding specialists only where separate responsibilities or policy boundaries justify them.
- OpenAI's orchestration guidance distinguishes manager-controlled agents-as-tools from handoffs, and advises keeping specialist jobs narrow.
- OpenAI's guardrails and human-review guidance distinguishes automatic input/output/tool checks from human approval of sensitive side effects.
- OpenAI's agent-evaluation guidance recommends traces for debugging and repeatable datasets/evaluation runs for measuring changes.
- OWASP's 2026 Agentic Applications Top 10 provides a current security risk baseline; NIST AI RMF Generative AI Profile provides lifecycle risk-management context.

This reference list informs the design; it is not a certification or independent security assessment.

**Current disposition: FACTORY + IN-MEMORY ORCHESTRATOR IMPLEMENTED ON A FEATURE BRANCH / TEST EXECUTION PENDING / TRUSTED MODEL ADAPTER NOT CONNECTED / DURABLE STATE NOT IMPLEMENTED / FRESHNESS AND CONFLICT GATES INCOMPLETE / PRODUCTION HOLD.**
