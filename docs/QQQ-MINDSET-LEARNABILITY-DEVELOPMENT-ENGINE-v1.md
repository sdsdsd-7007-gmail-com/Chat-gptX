# QQQ Mindset, Learnability & Development Engine — v1.1.1

**Document ID:** QQQ-LEARN-DEV-001  
**Version:** 1.1.1  
**Status:** SPECIFICATION + DETERMINISTIC ASSESSOR IMPLEMENTED / LOCAL TESTS PASS / PILOT NOT RUN  
**Parent:** QQQ-LEARNING  
**Layer:** Strategic / Conceptual / Tactical  
**Authority:** Read, teach, assess, and propose only; no self-modifying policy or production authority.

## 1. Purpose

Establish one evidence-led learning and capability-development system inside QQQ. Its purpose is to improve how people and teams set goals, learn concepts, apply knowledge, reason with evidence, receive feedback, transfer skills to new situations, and improve through verified outcomes.

"Mindset" is measured through observable learning behaviours and decision quality, not personality labels, psychological diagnosis, or a score of personal worth. Mistakes are information for the next learning cycle; they are not identity labels. The system must support curiosity, realistic challenge, reflection, learner agency, privacy and constructive feedback.

This is a logical engine specification within the existing QQQ-LEARNING component. It does not authorize a new service, autonomous model training, credential issuance, or background runtime.

## 2. Design principles

1. **Outcome before activity:** define the capability and observable performance before selecting content or counting study time.
2. **Baseline before claims:** record a comparable pre-assessment or clearly state that no baseline exists.
3. **Active learning:** use retrieval practice, distributed review, interleaving, worked examples, application and feedback where appropriate to the subject.
4. **Transfer matters:** require application to a new problem, not only recall of familiar wording.
5. **Calibration over confidence alone:** capture a confidence estimate before feedback, then compare it with the observed result.
6. **Evidence before completion:** completion requires a rubric, assessment artefacts, provenance and review appropriate to impact.
7. **Adaptive, achievable challenge:** adjust difficulty using demonstrated performance and learner feedback; do not maximize workload.
8. **Human control:** learner and accountable instructor/owner can correct records, contest automated assessment, pause, or opt out where applicable.
9. **Version every dependency:** pin the competency map, source pack, curriculum, rubric, assessment form and engine version for every result.
10. **No silent self-improvement:** the engine proposes changes; reviewed changes are versioned and tested before adoption.

## 3. Evidence-informed learning cycle

Use the following adaptable sequence; it is a design pattern, not a universal timetable:

`DEFINE → BASELINE → EXPLAIN / MODEL → RETRIEVE → PRACTISE → FEEDBACK → APPLY / TRANSFER → REFLECT → REASSESS → IMPROVE`

- **Define:** translate a broad ambition into one competency and observable success criteria.
- **Baseline:** use a short diagnostic or prior-work sample. Record the instrument version.
- **Explain / model:** provide a concise explanation, worked example, diagram or demonstration.
- **Retrieve:** ask the learner to recall or explain without simply rereading the source.
- **Practise:** use a sequence from guided examples to independent tasks.
- **Feedback:** identify what is correct, the precise gap, why it matters and the next practice item.
- **Apply / transfer:** test the competency on an unfamiliar but in-scope task.
- **Reflect:** ask what strategy worked, what remained uncertain and what should change.
- **Reassess:** repeat a comparable assessment after an interval suitable for the skill.
- **Improve:** update the learning plan only when evidence shows a specific improvement is needed.

Distributed practice, retrieval practice and interleaving are supported learning strategies, but their effects depend on subject, task, feedback and assessment conditions. A 2026 meta-analysis of 53 classroom studies (7,303 learners) reported average effects of g=0.37 for retrieval/testing, g=0.20 for spacing and g=0.40 for interleaving, with moderators. These are group-level findings, not guarantees for an individual learner. The U.S. What Works Clearinghouse practice guide also recommends spacing learning over time and interleaving worked examples with problem-solving.

Research references:
- Camp et al. (2026), meta-analysis of retrieval, distributed and interleaved practice: https://link.springer.com/article/10.1007/s10648-026-10225-5
- U.S. Institute of Education Sciences, What Works Clearinghouse, *Organizing Instruction and Study to Improve Student Learning*: https://ies.ed.gov/ncee/wwc/PracticeGuide/1

## 4. Logical units within QQQ-LEARNING

| Unit ID | Logical unit | Responsibility | Default authority |
|---|---|---|---|
| LRN-01 | Goal & Competency Mapper | Break outcomes into observable skills, prerequisites and rubric criteria | Propose |
| LRN-02 | Source & Curriculum Curator | Select suitable sources, record scope, date, provenance and usage restrictions | Read / propose |
| LRN-03 | Explanation & Representation | Create explanations, worked examples, diagrams and contrasting cases | Generate drafts |
| LRN-04 | Retrieval & Practice Planner | Produce recall prompts, exercises, interleaving and adaptive review plans | Propose |
| LRN-05 | Feedback & Reflection | Compare responses with rubrics and suggest a corrective next step | Assess / propose; human appeal |
| LRN-06 | Assessment & Transfer Evaluator | Evaluate baseline, mastery, delayed retention and novel-task transfer | Evaluate with evidence |
| LRN-07 | Metacognitive Calibration | Compare pre-answer confidence with actual assessment results | Report aggregate calibration |
| LRN-08 | Learning Analytics & Improvement | Calculate KPIs, detect gaps and propose versioned improvements | Propose only |

These units should initially be functions in one QQQ-LEARNING service boundary. Split them into separate agents or services only when a distinct security, data, scaling, ownership or release boundary is demonstrated.

## 5. Three-layer integration

### Strategic — capability outcomes
- Maintain a capability portfolio aligned to approved project goals.
- Define which competencies matter, who benefits, risk/impact, priority and review cycle.
- Set quality expectations and resource constraints.
- Outputs: capability roadmap, strategic objectives, role/owner assignments and outcome measures.

### Conceptual — learning and knowledge models
- Maintain versioned skill taxonomy, prerequisites, concept maps, source graph, rubric and assessment design.
- Distinguish facts, interpretations, hypotheses, model-generated examples and unknowns.
- Track dependencies between competencies without assuming a causal relationship from correlation.
- Outputs: competency graph, curriculum map, source packs, rubrics and evaluation datasets.

### Tactical — practice and evidence
- Deliver one bounded learning cycle at a time.
- Record attempt, answer, feedback, rubric version, evidence and follow-up assessment.
- Create reviewable development tasks; do not autonomously assign high-stakes consequences.
- Outputs: learning record, assessment report, transfer artefact, reflection and next-cycle proposal.

Every tactical learning activity must link to one strategic objective and one conceptual competency-map version.

## 6. KPI dictionary

All scores must carry a measurement window, sample size, instrument/rubric version, source, owner and limitations. Do not publish a target as achieved until a real baseline and repeatable measurement exist.

| KPI | Formula | Guardrail / interpretation |
|---|---|---|
| Baseline Skill Score (BSS) | Baseline rubric points earned ÷ available points × 100 | Store instrument and date; do not compare unlike assessments |
| Learning Gain (LG) | Post-assessment score − baseline score | Report percentage-point change and sample size |
| Mastery Rate (MR) | Competencies meeting their defined rubric threshold ÷ competencies assessed × 100 | Threshold is subject-specific and set before assessment |
| Delayed Retention (DR) | Delayed assessment score − immediate post-assessment score | Negative values show decay; state delay interval |
| Transfer Success (TS) | Novel tasks meeting rubric ÷ novel tasks attempted × 100 | Tasks must be genuinely novel and difficulty-described |
| Feedback Uptake (FU) | Actionable feedback items correctly addressed ÷ actionable items selected for correction × 100 | Human review for ambiguous cases |
| Confidence Calibration Brier Score (CCBS) | Mean((pᵢ − yᵢ)²) across N predictions, where pᵢ is pre-answer confidence in [0,1] and yᵢ is 1 when the stated criterion is met or 0 otherwise | Lower is better; report N and calibration by confidence band; overconfident wrong answers receive a larger penalty than calibrated predictions |
| Recurrent Error Rate (RER) | Reoccurrences of previously corrected error types ÷ eligible later opportunities × 100 | Define error taxonomy and observation window |
| Evidence Coverage (EC) | Learning claims with linked assessment artefact and source/rubric version ÷ claims sampled × 100 | Coverage is traceability, not truth |
| Time to Demonstrated Competence (TDC) | Elapsed time from declared learning start to first independently accepted demonstration | Report median/P90 and distinguish active practice from calendar time |
| Review Completion (RC) | Records with required reviewer disposition ÷ records requiring review × 100 | Reviewer must meet independence rules |
| Learner Goal Progress (LGP) | Completed rubric criteria ÷ predeclared rubric criteria × 100 | Display missing criteria; never infer completion from time spent |

### Measurement rules
- Report numerator, denominator, dates, sample size, missingness and exclusions for every percentage.
- Report small samples as counts with uncertainty; do not over-interpret percentages.
- Never combine all measures into one score that can conceal a failed critical requirement.
- Practice completion and time spent are diagnostic inputs, not proof of mastery.
- Set initial targets only after a baseline pilot; revise targets through a documented decision.

## 7. Version control and reproducibility

Version these artefacts independently using semantic versioning:

- `competency-map`: skill IDs, definitions and prerequisites.
- `source-pack`: references, versions, retrieval timestamps, rights and quality status.
- `curriculum`: sequence, learning objectives and activity definitions.
- `rubric`: criteria, score bands, critical misconceptions and evaluator guidance.
- `assessment`: item set, task difficulty, scoring key and delayed-test variant.
- `learning-engine`: code, prompts, policies and dependencies.

For each result preserve:
- `learning_cycle_id`, learner-controlled pseudonymous identifier where appropriate;
- strategic objective and competency IDs;
- all six artefact versions above;
- baseline and assessment instrument IDs;
- assessment result, numerator/denominator and timestamps;
- source references and provenance;
- generated feedback and human corrections;
- reviewer role, disposition and review reference where needed;
- proposed change, decision, effective version and rollback reference.

Use a feature branch and pull request for curriculum, rubric, assessment or engine changes. Run schema/contract checks, regression tests, answer-key checks and sample scoring review. Require an independent reviewer for material rubric, assessment, privacy or policy changes. Keep previous versions read-only and preserve a migration note when IDs or scoring semantics change.

A changed rubric invalidates direct comparison with prior scores unless a documented equivalence study or recalibration bridges the versions.

## 8. Mindset and learnability practices

The engine should encourage observable habits, not fixed labels:
- Ask clear questions and name assumptions.
- Separate "I do not know yet" from "I cannot learn this".
- Seek counterexamples and alternative explanations.
- Use feedback to choose one next action.
- Explain a concept in one's own words, then apply it.
- Compare confidence with evidence and update the explanation when wrong.
- Review progress against one's own baseline, not against other people.
- Pause or reduce workload when the plan is no longer useful.

Reflection prompts:
1. What can I explain or demonstrate now that I could not demonstrate at baseline?
2. Which evidence changed my understanding?
3. What remains uncertain or unsupported?
4. Which error recurred, and what practice would address it?
5. What is the smallest useful next learning task?

## 9. Milestones and acceptance gates

| Milestone | Deliverable | Exit evidence | Initial state |
|---|---|---|---|
| M0 — Charter | Objectives, learner scope, data/privacy boundaries, owner roles | Approved charter and data-minimization review | DESIGN |
| M1 — Competency model | Versioned skills and observable criteria | Reviewed competency map and prerequisite links | NOT RUN |
| M2 — Baseline & rubric | Baseline instrument and scoring rubric | Rubric reviewed; pilot baseline recorded | NOT RUN |
| M3 — Curriculum & practice | Source pack, worked examples, retrieval and spaced practice plan | Source audit and sample lesson review | NOT RUN |
| M4 — Assessment | Immediate, delayed and transfer tasks | Blind/independent sample scoring and rubric reliability review | NOT RUN |
| M5 — Pilot evaluation | Small bounded pilot and KPI results | Pre/post/delayed data, transfer task results, uncertainty and regression analysis | NOT RUN |
| M6 — Adoption decision | Versioned improvement proposal | Independent review, owner decision and rollback plan | NOT RUN |

No milestone becomes PASS because this specification exists. A milestone is complete only when its exit evidence is attached and reviewed.

## 10. Safe initial pilot

Start with one low-risk, non-sensitive competency already represented in QQQ work (for example: reading a GitHub PR state and correctly distinguishing commit, workflow run, review and deployment status).

Pilot sequence:
1. Freeze a v1.0 competency map, rubric and assessment set.
2. Record a brief baseline using equivalent questions/tasks.
3. Teach with one concise explanation, one worked example and one diagram.
4. Use retrieval questions and guided practice with corrective feedback.
5. Require a new PR-status interpretation task not used in teaching.
6. Reassess after a defined delay; record the delay explicitly.
7. Compare results and calibration; inspect errors and learner feedback.
8. Publish a pilot report with all limitations and a proposed v1.0.1 adjustment.

The initial pilot is assessment-only. It does not grant repository write permissions, approve a PR, or perform operational actions.

## 11. Relationship to software delivery KPIs

Learning outcomes and engineering delivery outcomes must be reported separately. For software work, adopt DORA's current five metrics as appropriate: change lead time, deployment frequency, failed deployment recovery time, change fail rate and deployment rework rate. They measure software delivery throughput/instability, not a learner's ability or personal development.

Reference: https://dora.dev/insights/dora-metrics-history/

## 12. Governance and release conditions

Apply the NIST AI RMF cycle—GOVERN, MAP, MEASURE, MANAGE—to the learning engine's intended purpose, risks, data, evaluation and ongoing monitoring. Its use is risk-based and contextual; this specification is not a certification.

- Learner data is minimized and protected; use pseudonymous identifiers where appropriate.
- Do not infer sensitive traits, diagnose conditions, or rank learners by personality.
- Never use an unreviewed LLM score as the sole basis for high-impact decisions.
- Provide correction/appeal and human review for disputed assessments.
- Keep copyrighted or restricted training materials within permitted usage rights.
- No model fine-tuning or training on learner records is implied.
- No external write, account change, credential issuance or deployment is authorized.

Reference: NIST AI RMF Core, GOVERN / MAP / MEASURE / MANAGE: https://airc.nist.gov/airmf-resources/airmf/5-sec-core/

## 13. Current disposition

**Specification:** v1.1.1 versioned and linked to implementation.  
**Registry:** QQQ-LEARNING is IMPLEMENTED_LOCAL_TESTED_CI_UNVERIFIED.  
**Implementation:** deterministic assessor and CLI IMPLEMENTED; local tests PASS.  
**Pilot:** NOT RUN.  
**Live telemetry / autonomous learning daemon:** NOT VERIFIED.  
**Production:** HOLD.

The improvement loop is:

`OBSERVE → BASELINE → LEARN → RETRIEVE → APPLY → VERIFY → REFLECT → VERSION → REVIEW → IMPROVE`


## 14. Deterministic assessor implementation — engine v1.0.1 / specification v1.1.1

The first bounded implementation of this specification is now in the repository:

| Artifact | Responsibility | State |
|---|---|---|
| `src/learnability-assessor.mjs` | Validate cycle records, calculate KPIs and enforce review-readiness completeness | IMPLEMENTED |
| `src/assess-learning-cycle.mjs` | JSON stdin command-line entry point | IMPLEMENTED |
| `schemas/qqq-learnability-cycle.v1.schema.json` | Strict JSON Schema Draft 2020-12 contract | IMPLEMENTED |
| `test/learnability-assessor.test.mjs` | 21 positive, negative, KPI, identity-boundary, CLI and schema contract tests | LOCAL TESTED |
| `test/fixtures/learnability-demo-cycle.v1.json` | Clearly synthetic demo record | FIXTURE ONLY |

Run the assessor from the repository root:

```sh
node src/assess-learning-cycle.mjs < test/fixtures/learnability-demo-cycle.v1.json
node --test test/learnability-assessor.test.mjs
```

The assessor is deterministic and reads only the supplied JSON. It does not call an AI model, fetch evidence, verify source authenticity, observe learner activity, issue credentials, approve changes or write to external systems. Evidence checks validate reference membership and record completeness; they do not establish that the cited source is authentic or that a claimed score is true.

### Assessor disposition states

- `BLOCKED`: the record fails schema or semantic checks.
- `DEMO_ONLY`: the record is synthetic and must never count as a learner milestone.
- `PARTIAL_NEEDS_EVIDENCE`: a real-pilot record lacks delayed assessment, novel transfer or complete evidence coverage.
- `READY_FOR_INDEPENDENT_REVIEW`: the submitted record has the required fields and M5 evidence structure, but still requires source/learner verification and independent reviewer disposition.

Every output sets `approvalStatus=NOT_GRANTED` and `promotionEligible=false`. These values are deliberate: assessment readiness is not approval or completion.

### Current test evidence

- Local execution: **21/21 passed, 0 failed**, on Node.js **22.16.0**.
- Repository CI target: Node.js 24 on Ubuntu 24.04 and 26.04.
- Latest inspected PR #44 exact-head workflow #1053 ran on commit `7fc2135adfdce1fc97315541cab0f3f06d0d45ab`; both Ubuntu jobs concluded failure before steps were reported, and log retrieval returned BlobNotFound. This is inconclusive for test assertions.
- Earlier workflow run #995 and latest run #1029 both concluded with matrix jobs marked failure, but neither exposed steps or runner logs. This is **CI UNVERIFIED / INCONCLUSIVE**; it does not prove the tests ran or that an assertion failed.
- Independent scoring reliability review remains pending.

The local pass is scoped to the implementation source and checked-out 21-test suite on Node.js 22.16.0. The repository CI target is Node.js 24. It is not a substitute for exact-head CI on the repository's Node 24 matrix.

## 15. Reconciled M0–M6 status

| Milestone | Design evidence | Current verification state | Remaining gate |
|---|---|---|---|
| M0 — Charter | Scope, authority and privacy principles documented | OWNER APPROVAL PENDING | Named accountable owner and independent data/privacy review |
| M1 — Competency model | Versioned six-skill map and observable behaviour definitions | SUBJECT REVIEW PENDING | Independent reviewer disposition |
| M2 — Baseline & rubric | Ten-item baseline instrument and scoring rubric designed | BASELINE NOT RUN | Voluntary learner attempt; record confidence and item-level rationale |
| M3 — Curriculum & practice | Source pack and S0–S5 learning sequence documented | SOURCE / RIGHTS REVIEW PENDING | Source/context review and sample lesson check |
| M4 — Assessment | Schema, deterministic assessor, CLI, fixture and 21 tests implemented | LOCAL 21/21 PASS; GITHUB CI UNVERIFIED | Exact-head Node 24 CI and independent scoring reliability review |
| M5 — Pilot evaluation | Pilot design and novel transfer assessment defined | NOT RUN | Real learner's consented, pseudonymous baseline, immediate, delayed and transfer evidence |
| M6 — Adoption | Adoption and rollback decision criteria defined | BLOCKED PENDING M5 / INDEPENDENT REVIEW | Independent review, accountable owner decision and versioned rollback record |

A document, synthetic fixture or local test cannot satisfy the learner-dependent milestones. Missing or delayed learner evidence is `NOT_RUN`, never zero and never PASS.

## 16. Version history

| Version | Change | Evidence / compatibility |
|---|---|---|
| 1.0.0 | Initial learning model, KPIs, governance, strategic/conceptual/tactical integration and M0–M6 gates | Design baseline |
| 1.1.0 | Added deterministic assessor, CLI, strict schema, pseudonymous record validation, KPI calculations, Brier score, M5 evidence completeness and initial local test suite | Output contract is `qqq.learnability-cycle.v1`; assessor 1.0.0 |
| 1.1.1 | Bound record mode to subject-reference class (synthetic: for fixtures; anon: for real pilot), added stable URN schema ID and regression coverage | Assessor 1.0.1; 21/21 local tests; hosted CI still inconclusive |

Bump the engine MAJOR version if a KPI formula, status meaning, evidence gate or record semantics change incompatibly. Use MINOR for additive fields/KPIs and PATCH for corrections that preserve the contract. Every output must retain all six artefact versions.

## 17. Current disposition

**Design and instruments:** DOCUMENTED.  
**Deterministic assessor:** IMPLEMENTED.  
**Local test suite:** 21/21 PASS on Node.js 22.16.0; JSON Schema meta-validation and fixture validation PASS.  
**Exact-head GitHub CI:** UNVERIFIED / INCONCLUSIVE (run #1060 on exact head `54e5f1cf5962756d68f344a1f3eaecb4fbc87de3`; both jobs exposed no steps/logs, with BlobNotFound on log retrieval).  
**Independent rubric reliability review:** PENDING.  
**Real learner baseline and pilot:** NOT RUN.  
**M5 and M6:** NOT COMPLETE.  
**Background learning daemon / live telemetry:** NOT VERIFIED.  
**Production:** HOLD.
