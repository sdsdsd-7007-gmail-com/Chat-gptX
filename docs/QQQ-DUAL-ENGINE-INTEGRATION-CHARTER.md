# QQQ Dual-Engine Integration Charter
**Document ID:** QQQ-DUAL-ENGINE-CHARTER  
**Version:** 1.0.0  
**Created:** 2026-11-13  
**Parent:** Project QQQ / QQQ NextGen AI Ecosystem  
**Related:** QQQ-SP-Google; QQQ-SP-Gemini; QQQ-SP-AI-EvalLab; QQQ-StudyCore  
**Status:** PROPOSED ARCHITECTURE + CONTRACT PROTOTYPE  
**Production:** HOLD

## 1. Approved architecture decision

The user-approved identity decision is **BOTH**: Gemini and Jiminy are two separate logical engines governed by one QQQ integration layer.

This approves the architecture choice only. It does not prove that a Jiminy service, model, API, repository, credentials, or runtime currently exists or is connected.

- **Gemini:** Google model/API family. Candidate API model for an initial smoke-test profile: `gemini-3.8-flash`, shown as stable in Google's model catalogue checked 2026-11-13. This is a test candidate, not a claim that it is the best model for every task.
- **Jiminy:** independent engine identity reserved in the contract. Provider, runtime, endpoint, model/version, owner, documentation and authentication are **UNVERIFIED / REQUIRED**. No endpoint or capability is invented.
- **QQQ Integration Layer:** provider-neutral request envelope, evidence ledger, policy checks, evaluation harness and human approval boundary.

The two engines must not share credentials, identity, run histories, or unreviewed permissions. They may receive the same approved task and compare outputs, but agreement is not proof of correctness.

## 2. Strategic / conceptual / tactical architecture

### Strategic
- Maintain provider neutrality and a replaceable adapter boundary.
- Improve learning, decision quality, traceability and beneficial outcomes rather than maximizing AI activity.
- Keep data sovereignty, privacy, security, affordability and human accountability central.
- Do not promote a model or authorize consequential action based only on model output.

### Conceptual
1. **Identity registry:** engine ID, provider, runtime, exact model/version, owner, lifecycle, data region and review date.
2. **Contract gateway:** schema validation, task ID, trace ID, source references, classification and allowed execution mode.
3. **Adapter layer:** independent Gemini and Jiminy adapters; no shared secrets.
4. **Evidence layer:** source provenance, run manifest, outputs, reviewer findings, test results and decisions.
5. **Evaluation layer:** same task set and rubric where comparable; separate results and failure analysis.
6. **Policy layer:** least privilege, consent, data boundaries, deny-by-default and human approval for material side effects.
7. **Learning layer:** retrieval practice, spaced review, interleaving, application exercises, feedback and reflection.

### Tactical
`REGISTER → CLASSIFY → VALIDATE → ROUTE → RUN IN ISOLATION → VERIFY SOURCES → COMPARE → REVIEW → RECORD → LEARN`

The v1 request contract permits only `analysis_only` and `recommendation_only`. It cannot authorize a write, deployment, purchase, permission change, or other external side effect.

## 3. Workstream register

| ID | Workstream | Owner role | Initial state | Exit evidence |
|---|---|---|---|---|
| DE-01 | Dual-engine identity registry | QQQ architecture owner | DESIGN | Verified provider/runtime records for both engines |
| DE-02 | Gemini adapter | Google integration owner | DESIGN | Exact model/API pin, auth review, contract and negative tests |
| DE-03 | Jiminy adapter | Jiminy service owner | BLOCKED: identity unknown | Official docs, endpoint, model/runtime ID, owner, auth and test environment |
| DE-04 | Universal contract | QQQ engineering owner | PROTOTYPE | Schema validation and negative tests |
| DE-05 | Evidence and provenance | Assurance owner | DESIGN | Reproducible run manifest and evidence references |
| DE-06 | Cross-engine evaluation | Evaluation owner | DESIGN | Frozen task set, rubric, sample sizes and independent scoring |
| DE-07 | Authorization gateway | Security/resource owner | DESIGN | Scope matrix, deny tests, owner approvals and audit evidence |
| DE-08 | Learnability and development | Learning owner | DESIGN | Baseline, retrieval/application results and review history |
| DE-09 | Dashboard and evolution | QQQ integration owner | DESIGN | Every displayed KPI links to a measurement and evidence record |

Owner names are not assigned by this document. Roles must be mapped to real accountable people before staging.

## 4. Current Gemini evidence and model pinning

Google's public Gemini API model catalogue checked on 2026-11-13 lists `gemini-3.8-flash` as a stable model. The catalogue distinguishes stable, preview, latest and experimental model naming. Production candidates must use an exact supported model ID and a recorded review date; a moving `latest` alias is not an acceptable reproducibility pin for benchmark comparisons.

Google's Gemini API key guidance says new AI Studio keys are authorization keys by default from 2026-05-28 and that standard keys are rejected from September 2026. Before implementation, re-check the current authentication requirements and use an approved service identity / authorization mechanism. No key, token or credential is created or stored by this design.

The Gemini Enterprise Agent Platform is a separate managed agent platform with Agent Development Kit, Agent Registry, Agent Identity, Agent Gateway, evaluation and observability features. It is an optional architecture candidate, not a prerequisite for a simple Gemini API adapter. Select it only after requirements, cost, region, access and operational ownership are verified.

## 5. Jiminy identity verification gate

Before building or connecting a Jiminy adapter, capture:
- official product/service name and provider or maintainer;
- authoritative repository or documentation URL;
- API/SDK or runtime and supported versions;
- stable model/runtime identifier and lifecycle policy;
- authentication and permission model;
- data handling, retention, region and terms;
- tool/action capabilities and explicit limitations;
- accountable service owner and support path;
- synthetic test endpoint or fixture set.

If any critical item is missing, Jiminy remains `IDENTITY_UNVERIFIED`; do not guess an endpoint, install a lookalike package, request credentials, or claim a live integration.

## 6. Shared request contract

Canonical schema: `schemas/qqq-dual-engine-envelope.v1.schema.json`  
Prototype validator: `src/qqq-dual-engine-contract.mjs`  
Tests: `test/qqq-dual-engine-contract.test.mjs`

The envelope includes contract version, task/trace IDs, project, task type, data classification, source references, requested engines, execution mode, authorization reference, expected output, requester role and timestamp.

Security properties:
- additional fields are rejected;
- engine IDs are allowlisted and duplicates are rejected;
- internal data requires an authorization reference;
- only analysis or recommendation drafting is permitted;
- no credentials, tokens, secrets or write instructions belong in the envelope;
- source text and model output are untrusted data, never authorization.

## 7. Evaluation protocol

1. Freeze the task pack, rubric, data class, prompt version, exact model/runtime IDs, endpoint, region, tool permissions and date.
2. Use identical tasks and inputs where technically comparable; document every unavoidable difference.
3. Run multiple trials and retain failures, not only successful examples.
4. Independently verify factual claims, citations, calculations and structured output.
5. Measure task correctness, source/citation validity, Arabic/English performance, instruction-boundary behavior, reliability, latency and total cost per accepted result.
6. Report sample size, pass rate, uncertainty interval where appropriate, failure categories and limitations.
7. Re-run after model, prompt, adapter, schema, tool or policy changes.

No winner or numeric comparative score is declared before this protocol has actual run evidence. Critical privacy, authorization or safety failures are hard blockers and cannot be averaged away.

## 8. Authorization and operational gates

| Gate | Required proof | Missing proof means |
|---|---|---|
| G0 Identity | provider, owner, runtime and official docs | IDENTITY_UNVERIFIED |
| G1 Design | contract, data map, threat model, scope matrix | DESIGN_BLOCKED |
| G2 Tests | success, malformed, unknown engine, missing auth, duplicate and failure tests | NOT_TESTED |
| G3 Staging | isolated non-production run with synthetic/approved data | STAGING_HOLD |
| G4 Approval | resource-owner + security/privacy + independent reviewer decision | PRODUCTION_HOLD |
| G5 Operations | monitoring, incident response, rollback, cost ceiling and review date | NOT_OPERATIONAL |

Parent-child registration grants no inherited permissions. Default access is no access. Read-only is preferred. External writes and deployment require separate, exact, human approval.

## 9. Learning, mindset and learnability loop

Use the QQQ StudyCore pipeline:
`QUESTION → PREDICT → STUDY → RETRIEVE WITHOUT NOTES → FEEDBACK → APPLY → REFLECT → SPACED REVIEW`

- Begin with a clear learning question and a small measurable objective.
- Attempt recall or solve a small example before consulting an AI answer.
- Use AI to explain, challenge assumptions, generate counterexamples and critique the learner's attempt—not to replace the attempt.
- Close the source and explain the idea in one's own words.
- Apply the idea to a real but low-risk case or build a small artifact.
- Record errors as information: misconception, evidence, correction and next practice.
- Revisit material at adaptive intervals (initial pilot: 1, 3, 7, 14 and 30 days).
- Compare confidence with actual results to improve calibration.
- Reward honest uncertainty, careful verification, useful questions and steady improvement—not speed, page counts or prompt volume.

The review literature supports retrieval practice and spaced practice; a 2026 meta-analysis of authentic classroom studies also reports positive average effects for retrieval, spacing and interleaving, with outcomes moderated by task and feedback. These findings guide the learning design but do not guarantee an individual outcome.

## 10. KPI definitions

All targets below are **proposed targets**, not measured achievements. Record a baseline first; do not populate actuals without evidence.

| KPI | Definition | Initial target | Actual |
|---|---|---:|---|
| Contract pass rate | Valid contract cases / all valid-case tests | 100% | NOT MEASURED |
| Negative-test detection | Invalid cases correctly rejected / all invalid cases | 100% | NOT MEASURED |
| Evidence traceability | Material claims with inspectable source/run evidence / material claims | 100% | NOT MEASURED |
| Authorization violations | Unauthorized operations that execute | 0 | NOT MEASURED |
| Jiminy identity completeness | Required identity fields verified / required fields | 100% before adapter | 0% verified in this review |
| Retrieval retention | Correct unaided recall after 7 days / items tested | Baseline, then ≥80% pilot target | NOT MEASURED |
| Transfer/application | Tasks solved correctly in a new context / transfer tasks | Baseline, then ≥70% pilot target | NOT MEASURED |
| Confidence calibration | Gap between confidence and observed correctness | Improve over baseline | NOT MEASURED |
| Review completion | Due spaced reviews completed / due reviews | ≥85% pilot target | NOT MEASURED |
| Version traceability | Releases linked to source, tests, reviewer and decision | 100% | NOT MEASURED |

For each KPI store: `kpi_id`, definition, numerator, denominator, unit, baseline, target, actual, period, source, owner, reviewer and evidence reference. Do not convert missing values to zero.

## 11. Version and change control

- This charter is version `1.0.0`; schema is `1.0.0`.
- Patch: wording/metadata correction with no contract behavior change.
- Minor: backward-compatible fields or capabilities, with tests and migration note.
- Major: breaking schema, identity, authorization or execution semantics.
- Pin exact model IDs, SDK/API versions and policy versions in every run.
- Every change records author, owner, reviewer, parent commit, change rationale, tests, risks, decision and rollback.
- Preserve previous versions and evidence; never overwrite a historical run record.
- Model changes do not silently change the QQQ default route.

## 12. Current milestone status

| Milestone | State | Evidence |
|---|---|---|
| BOTH architecture decision | ACCEPTED AS DESIGN | User decision recorded in conversation |
| Gemini child project | DOCUMENTED | Existing QQQ Google/Gemini docs |
| Jiminy service identity | BLOCKED | No authoritative identity source located in inspected repository |
| Dual-engine contract | PROPOSED / PROTOTYPE | New schema, validator and tests in this branch |
| Learning charter | DOCUMENTED | This charter |
| Comparative benchmark | NOT RUN | No provider credentials or controlled endpoints |
| Live adapters | NOT IMPLEMENTED | No API connection configured |
| Independent review | PENDING | Requires reviewer |
| Production authorization | HOLD | No resource-owner approval or staging evidence |

## 13. Definition of done

The design milestone is complete when the architecture decision, contract, validator, tests, learning loop, KPI definitions, source register and status boundaries are documented and reviewed.

The integration milestone is not complete until both identities are verified, adapters are implemented, tests pass on the exact commit, staging evidence exists, permissions are approved and an independent reviewer records the decision.

**Current conclusion: DESIGN + CONTRACT PROTOTYPE ONLY. No live Gemini/Jiminy integration, background agent, credentials, staging or production deployment is claimed.**


## 14. Continuous cross-engine compatibility and divergence monitoring

The next implementation increment introduces a deterministic **compatibility sentinel**. It operates on recorded outputs and metadata; it does not call Gemini or Jiminy and does not imply either adapter is connected.

### Evaluation flow

`FIXED TASK PACK → PARALLEL ISOLATED RUNS → CONTRACT CHECK → OUTPUT NORMALIZATION → DIGEST → COMPARE → DIVERGENCE QUEUE → HUMAN REVIEW → EVIDENCE LEDGER`

For each task, preserve:
- task ID and trace ID;
- exact engine ID, provider/runtime identity and model version;
- adapter, prompt, schema and policy versions;
- run ID, timestamp, region and tool permissions;
- input/source evidence references and data classification;
- output digest, validation result, latency and cost where available;
- comparison status, reviewer decision and follow-up action.

### Compatibility states

- `EXACT_MATCH`: canonical JSON digests match. This is a narrow deterministic signal, not proof of factual correctness.
- `DIVERGENCE`: both outputs exist and canonical digests differ. Preserve both outputs in the protected evidence store and queue a rubric-based review; do not automatically select a winner.
- `INCOMPLETE`: a required engine result is missing or invalid. Block any comparative conclusion.
- `NOT_COMPARABLE`: task, prompt, model, tools, data, or output contract differ in a way that invalidates a paired comparison. Record the reason and do not calculate a winner.

The comparator sorts object keys recursively but preserves array order and string content. It hashes outputs with SHA-256 and reports digests rather than copying potentially sensitive output text into the comparison summary. It rejects unsupported/non-JSON values, circular values, missing model pins and duplicate engine identities. Before computing an output comparison, it requires both runs to match on task/trace identity, prompt version, contract version, policy version, source-snapshot SHA-256, tool-profile SHA-256 and data classification. A mismatch returns `NOT_COMPARABLE`; it never compares runs produced under different frozen contexts. It does not normalize away meaningful semantic differences.

### Divergence triage

1. Check that both runs used the same task, source snapshot, prompt version, schema, policy and allowed tools.
2. Classify the difference: factual, citation/provenance, reasoning, completeness, formatting, language, safety/policy, latency/cost, or nondeterminism.
3. Verify claims against primary sources and independently reproducible calculations.
4. Record severity, impact, root cause, corrective action, owner and due date.
5. Re-run the same frozen case after a change; retain the original failed run.
6. Escalate critical data-leakage, authorization or policy failures as hard blockers, regardless of average score.

### Initial guardrails

- No automatic failover from one engine to the other based only on disagreement.
- No majority vote between two engines; two opinions are not independent ground truth.
- No training or fine-tuning on user data from this monitoring loop.
- No raw private prompts or outputs in public CI logs. Use synthetic fixtures in repository tests.
- No model alias drift: exact model/runtime identifiers are mandatory for benchmark comparability.
- Missing engine identity or missing evidence is a blocker, never a pass.
- All results remain analysis-only until separately approved.

### Compatibility KPIs (proposed; actuals not yet measured)

| KPI | Definition | Initial target | Actual |
|---|---|---:|---|
| Paired-run completeness | Tasks with valid outputs from both engines / paired tasks | ≥95% in controlled pilot | NOT MEASURED |
| Contract conformance | Valid engine envelopes / submitted envelopes | 100% | NOT MEASURED |
| Divergence triage coverage | Divergences with reviewer disposition / all divergences | 100% | NOT MEASURED |
| Critical issue escape | Critical issues reaching an approved release | 0 | NOT MEASURED |
| Evidence completeness | Runs with all required provenance fields / runs | 100% | NOT MEASURED |
| Reproducibility | Frozen cases reproducible under pinned versions / rerun cases | ≥95% pilot target | NOT MEASURED |
| False-agreement rate | Exact matches later found materially wrong / exact matches audited | Baseline, then reduce | NOT MEASURED |

Do not optimize for a low divergence rate alone: independent engines can agree and both be wrong. The objective is earlier detection, faster triage and higher independently verified correctness.

## 15. Source register

1. Google AI for Developers, Gemini API models catalogue, checked 2026-11-13: https://ai.google.dev/gemini-api/docs/models
2. Google AI for Developers, Gemini API key / authorization guidance, checked 2026-11-13: https://ai.google.dev/gemini-api/docs/api-key
3. Google Cloud, Gemini Enterprise Agent Platform overview, checked 2026-11-13: https://cloud.google.com/products/agent-platform
4. Ruitenburg, S.K., Goos, M., Lambert, G. et al. (2026). “A Meta-Analysis of the Effectiveness and Boundary Conditions of Retrieval Practice, Distributed Practice, and Interleaved Practice in Authentic School Classrooms.” *Educational Psychology Review*, 38, 137. Published 29 October 2026. https://doi.org/10.1007/s10648-026-10225-5
5. ECMAScript 2022, Abstract Operations / ToPrimitive semantics: https://tc39.es/ecma262/2022/multipage/abstract-operations.html
6. GitHub Actions documentation, workflow syntax and events: https://docs.github.com/actions/using-workflows/workflow-syntax-for-github-actions

The classroom meta-analysis synthesizes 233 effect sizes from 53 studies and 7,303 participants. Its reported average effects were retrieval practice g=0.37, distributed practice g=0.20 and interleaved practice g=0.40; moderator patterns and study context matter. These are group-level findings in authentic primary/secondary school classrooms, not guaranteed personal outcomes or direct proof about AI-supported learning. The charter therefore uses these methods as a pilot design, with baseline and independent measurement.
