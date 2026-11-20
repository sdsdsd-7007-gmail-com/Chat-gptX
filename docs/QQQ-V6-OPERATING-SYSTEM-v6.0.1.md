# QQQ V6 Operating System — v6.0.1

**Status:** PROPOSED OPERATING STANDARD / DRAFT PR  
**Parent architecture:** QQQ V6.0.0 proof-first architecture  
**Scope:** strategic, conceptual and tactical integration; engine operating model; learning and KPI measurement; milestone and version control  
**Release posture:** PRODUCTION HOLD

## 1. Operating doctrine

QQQ V6 is governed by five rules:

1. Evidence before claims: every status and KPI must identify its source, period, owner, method and evidence artifact.
2. Propose before acting: intelligence engines may recommend; governance evaluates authority; execution engines act only within approved scope.
3. Fail closed: missing, stale, contradictory or unauthenticated evidence never becomes PASS.
4. Separate design, implementation, verification, integration and operational acceptance.
5. Improve by controlled experiments: preserve a baseline, change one bounded factor where practical, measure outcomes, review regressions and retain the lesson.

The operating loop is:

`SCAN → LEARN → BASELINE → ANALYZE → DESIGN → AUTHORIZE → EXECUTE → MEASURE → VERIFY → REVIEW → ADAPT`

Every cycle ends with a recorded decision: CONTINUE, CHANGE, HOLD, ROLLBACK or CLOSE.

## 2. Three-layer intelligence integration

### Strategic layer
Owns objectives, context, scenarios, priorities, portfolio trade-offs and outcome definitions. It consumes source-graded intelligence and produces a decision brief with options, uncertainty, risks and success measures.

### Conceptual layer
Owns architecture, data definitions, domain models, contracts, policies, engine boundaries, interfaces and version compatibility. It turns an approved strategic decision into testable specifications.

### Tactical layer
Owns implementation, task sequencing, tests, deployments, operations, incident handling and evidence capture. It cannot change strategic objectives or grant its own production approval.

### Integration contract
Each hand-off must carry: `work_id`, `objective_id`, `source_refs`, `decision_id`, `contract_version`, `owner_id`, `environment`, `risk_class`, `acceptance_criteria`, `evidence_refs`, `status` and `created_at_utc`.

Unknown fields, missing required references, invalid versions or unauthorized transitions must be rejected.

## 3. Eight-engine operating mesh

| Engine | Inputs | Required output | Boundary |
|---|---|---|---|
| ENG-FAN | Feedback, events, provenance | Deduplicated, classified feedback | Does not decide policy |
| ENG-SIMX | Baselines, assumptions, ranges | Reproducible scenario set | Simulation is not observed fact |
| ENG-GOV | Identity, role, scope, policy | Allow/deny/require-review decision | Cannot self-approve |
| ENG-EST | Historical data, assumptions | Forecast plus uncertainty | Forecast is not realized outcome |
| ENG-SIN | Sources, timestamps, context | Evidence-linked situation assessment | Must show confidence and source gaps |
| ENG-SAM | Verified findings, objectives | Ranked options, plan, rollback | Recommendation is not authorization |
| ENG-URE | Human review, user outcomes | Review, acceptance and lessons | Reviewer identity must be authenticated outside free-text metadata |
| ENG-DRIFTG | Versioned checks and evidence | 48-check result set | Contract aggregation is not a live detector |

All engines use shared identity, policy, registry, version, evidence, event, data-quality, workflow, recovery and observability services. Do not create a new engine where a deterministic shared service is more reliable.

## 4. KPI specification and scorecard

Every KPI record must define: name, purpose, formula, unit, direction, numerator, denominator, cohort, source, owner, reviewer, time window, baseline, target, actual, uncertainty, exclusions, version and evidence reference.

### Core operational indicators

| KPI | Formula | Initial pilot threshold | Guardrail |
|---|---|---:|---|
| Evidence completeness | Required evidence items present / required items | 100% | Missing mandatory evidence blocks |
| Drift execution coverage | Checks executed / 48 | 48/48 | NOT_RUN is never PASS |
| Reproducibility | Replays within declared tolerance / valid replay attempts | 100% on deterministic fixtures | State tolerance and runtime |
| Critical fixture detection | Known critical fixtures correctly blocked / all labelled critical fixtures | 100% | Validate against labelled fixtures |
| False-positive rate | Incorrect alerts / all alerts on labelled set | Establish baseline first | Never optimize recall alone |
| Review timeliness | Reviews completed by due date / reviews due | ≥85% pilot | No substitute for reviewer independence |
| Learning retention | Delayed unaided score / immediate unaided score | ≥80% pilot | Comparable assessments only |
| Transfer score | New-context rubric points / available points | ≥70% pilot | Use a predefined rubric |
| Feedback closure | Actionable feedback items with recorded disposition / actionable items due | ≥90% pilot | Rejected feedback needs a reason |
| Release gate integrity | Unauthorized releases | 0 | Any occurrence is a critical incident |

Targets are pilot hypotheses, not achieved results or universal standards. For each KPI report raw numerator and denominator, sample size, period, trend and source. Do not publish a percentage without its denominator. Do not collapse all dimensions into one opaque “intelligence score”.

### Learning quality indicators

Measure question formulation, source evaluation, recall, reasoning, calibration, transfer, error correction and reflective review separately. Use repeated comparable tasks, not one-off impressions.

## 5. Learning, mindset and learnability system

Use a growth-oriented practice loop without treating a score as a fixed label of a person's ability:

1. **Define:** choose one skill and a clear performance rubric.
2. **Baseline:** complete a short unaided task before study.
3. **Study:** use primary sources first; record source date, author, claim and limitations.
4. **Retrieve:** explain the idea from memory without looking at notes.
5. **Apply:** solve a new problem in a different context.
6. **Feedback:** compare the answer with the rubric; record the exact error type.
7. **Correct:** revise the mental model and complete a fresh practice task.
8. **Retest:** repeat a comparable task after 7 days and again after 14 days.
9. **Transfer:** test whether the skill works in a new domain.
10. **Reflect:** record what changed, what did not, and the next experiment.

### Learning record

Each learning cycle records:
- skill and learning objective;
- baseline task and rubric version;
- source register and source quality;
- practice attempts and error categories;
- immediate and delayed assessment;
- transfer task;
- confidence estimate before feedback;
- actual result and calibration gap;
- lesson, next action and reviewer where needed.

Prefer specific feedback (“the claim lacked a primary source”) over trait labels (“not intelligent”). Reward question quality, persistence, evidence literacy and correction of errors—not speed alone.

## 6. Version and evidence control

Use Semantic Versioning for public contracts and engine interfaces:
- MAJOR: incompatible contract, policy or data semantics.
- MINOR: backward-compatible capability.
- PATCH: backward-compatible correction.

Every code or configuration change must record:
- immutable commit SHA and branch;
- schema and engine versions;
- change request and hypothesis;
- owner and reviewer;
- tests and exact-head CI run;
- source and artifact digests;
- deployment environment;
- approval and rollback reference.

A CI result applies only to the exact commit tested. Any later commit requires a new exact-head run. A reviewer name in a document is not identity proof. Automated review is useful evidence, but it does not replace an independent human review where the release policy requires one.

Recommended branch model:
- `main`: protected integration baseline;
- `feature/*`: bounded changes;
- `release/*`: candidate stabilization only when needed;
- draft PR: default for changes lacking complete acceptance evidence.

Never force-push or overwrite another contributor's work as a shortcut. Preserve superseded artifacts and document their disposition.

## 7. Milestones and acceptance evidence

| Milestone | Deliverable | Exit criteria | Status at this document |
|---|---|---|---|
| M0 | V6 architecture baseline | Scope, boundaries and vocabulary documented | Proposed in parent PR |
| M1 | Drift result contract | Schema, validator, negative tests | Initial slice present; exact-head CI unresolved |
| M2 | Evidence/KPI record schema | Schema and malformed-record tests | This PR proposes the standard |
| M3 | Eight engine contracts | Inputs/outputs, versioning, failure semantics | Not implemented |
| M4 | 48 executable drift checks | 48 implementations plus labelled fixtures | Registry only; detectors not implemented |
| M5 | Learning measurement harness | Baseline, delayed and transfer assessments | Not implemented |
| M6 | Workflow and observability integration | Traceable end-to-end run and recovery tests | Not implemented |
| M7 | Staging acceptance | Reproducible end-to-end evidence, owner acceptance | Not started |
| M8 | Independent assurance | Attributable review and dispositions | Pending |
| M9 | Operational release decision | Explicit authorized decision and rollback readiness | Production HOLD |

A milestone is DONE only when its exit criteria and evidence are attached. “Designed”, “coded”, “tested”, “integrated”, “accepted” and “deployed” are separate statuses.

## 8. Release and automation gates

Automation levels:
- L0 Manual: human executes and records.
- L1 Assisted: system drafts, human approves.
- L2 Bounded: low-risk, reversible actions execute under explicit policy.
- L3 Orchestrated: multiple services cooperate with per-action authorization and traceability.
- L4 Adaptive: bounded tuning against approved objectives with rollback, alerting and periodic review.

High-impact, destructive, financial, identity, security, personal-data and production actions require an appropriate human authorization. Agents receive short-lived, least-privilege credentials; tool calls are scoped and audited. Untrusted content is data, never authority.

Before production:
1. exact-head CI and artifacts are available;
2. security, privacy and threat-model reviews are complete;
3. critical failure-injection and recovery tests pass;
4. independent review is recorded;
5. staging acceptance is signed by the accountable owner;
6. rollback and incident response are demonstrated;
7. production authorization is explicit and attributable.

## 9. Current known status and first improvement priorities

The parent V6 branch currently contains the 48-ID registry, result schema, validator and deterministic regression tests. Its implementation notes explicitly state that the domain detectors are not implemented, owner/reviewer strings do not prove identity, and the exact-head Actions attempts failed before job steps were recorded. Those runs are UNVERIFIED for code behavior—not a code-test pass and not proof of a test assertion failure.

Priority order:
1. Diagnose GitHub Actions runner-stage failure independently of application tests.
2. Run the test suite on the exact current head and preserve logs/artifacts.
3. Add a schema-validation test using a pinned validator and negative fixtures.
4. Implement one detector per domain as a vertical slice, with labelled fixtures and explicit thresholds.
5. Add a KPI/evidence record validator and traceable run manifest.
6. Add delayed-retention and transfer assessment harness.
7. Add end-to-end workflow traces and recovery/failure-injection tests.
8. Obtain independent review before changing release posture.

## 10. Decision record

**Decision:** Continue as a draft, proof-first engineering programme.  
**Do not:** merge, deploy, claim live monitoring, claim 48 detectors are active, or infer production approval from the contract tests.  
**Next review:** after exact-head CI diagnosis and the first fully implemented detector with positive, negative and missing-evidence fixtures.
