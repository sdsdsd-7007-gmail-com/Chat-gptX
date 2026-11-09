# QQQ — 1,000 Candidate Action Portfolio & Country Federation Blueprint

**Document ID:** QQQ-ACT-CATALOGUE-001  
**Version:** 1.2.0-draft  
**Review date:** 2026-11-02  
**Status:** PROPOSED / NOT SCHEDULED / NOT EXECUTED / NOT APPROVED · catalogue validation passed on PR merge preview  
**Companion register:** docs/QQQ-1000-ACTION-CANDIDATE-CATALOGUE-v1.csv

## 1. Executive decision

Create a bounded, traceable QQQ portfolio of exactly 1,000 distinct candidate records: ten portfolios with 100 candidates each. The catalogue is a backlog seed, not evidence that 1,000 actions have been performed, approved, staffed, funded, scheduled or automated. The trillion/infinity horizon is an extensible design metaphor, not a literal execution quota.

The catalogue contains 24 domain factor families × 40 domain-scoped candidates (960), plus 40 cross-domain control candidates. The ten 100-item portfolios follow the action lifecycle, avoiding arbitrary bulk generation while ensuring each domain receives end-to-end coverage. Portfolio J is explicitly routed through QQQ-SP06 / QQQ-COUNTRY-05 so country-local source, indicator, comparability, ownership and learning work has dedicated candidates.

All 1,000 rows are PROPOSED_NOT_SCHEDULED_NOT_EXECUTED; owners are UNASSIGNED; priorities are UNRANKED; approvals are NOT_REQUESTED_OR_GRANTED. No blanket permissions are created.

## 2. QQQ subproject and workstream routing

The six user-facing subproject views route into the five existing canonical QQQ workstreams. They are not six new services and do not justify duplicate engines.

| Subproject view | Canonical workstream | Main responsibility |
|---|---|---|
| QQQ-SP01 Factor & Element Intelligence | QQQ-FACTOR-01 | Factor ontology, decomposition, indicators, units, source quality and measurement |
| QQQ-SP02 Relationship Intelligence | QQQ-REL-02 | Dependency graph, association, causal hypotheses, feedback and conflict reconciliation |
| QQQ-SP03 Exploration & Discovery | QQQ-RSRCH-03 | Horizon scanning, source discovery, gap and opportunity discovery |
| QQQ-SP04 Research, Study & Testing | QQQ-RSRCH-03 | Literature, methodology, reproducible studies and synthetic/offline testing |
| QQQ-SP05 Recommendation & Governed Action | QQQ-ACT-04 | Alternatives, prioritization, approval routing, bounded action planning and verification |
| QQQ-SP06 Country Intelligence Federation | QQQ-COUNTRY-05 | Country-local factor/relationship/source registries and reviewed recommendations |

Keep twelve logical control units inside these canonical workstreams: U01 Scope & Intake; U02 Source Discovery; U03 Provenance & Evidence; U04 Factor/Element Registry; U05 Relationship Graph; U06 Research/StudyCore; U07 Evaluation & Test; U08 Recommendation; U09 Identity/Policy/Approval; U10 Bounded Orchestration; U11 Verification/Audit; U12 KPI/Learning/Country Federation. These are capability boundaries, not newly deployed daemons.

## 3. Ten portfolios and count reconciliation

| Portfolio | Lifecycle emphasis | Domain candidates | Cross-domain candidates | Total |
|---|---|---:|---:|---:|
| A | Strategy & governance | 96 | 4 | 100 |
| B | Factor, element & conceptual models | 96 | 4 | 100 |
| C | Exploration & source discovery | 96 | 4 | 100 |
| D | Data quality & evidence assurance | 96 | 4 | 100 |
| E | Analysis & relationships | 96 | 4 | 100 |
| F | Research, study & testing | 96 | 4 | 100 |
| G | Recommendations & options | 96 | 4 | 100 |
| H | Governed action planning | 96 | 4 | 100 |
| I | Monitoring, verification & reporting | 96 | 4 | 100 |
| J | Country federation & continuous learning | 96 | 4 | 100 |
| **Total** |  | **960** | **40** | **1,000** |

The 24 domain families reuse the existing QZ factor registry: STR-01, ECO-02, MKT-03, FIN-04, GEO-05, DIP-06, ERP-07, PUR-08, INV-09, LOG-10, PRD-11, CUS-12, PPL-13, QUA-14, AI-15, DAT-16, SEC-17, RSK-18, LEG-19, TEC-20, RES-21, SUS-22, GOV-23 and EDU-24. These are proposed registry scopes, not a claim that 24 live engine services exist.

Every row in the CSV includes a stable ID, portfolio, subproject/workstream, domain, operating level, lifecycle stage, objective, deliverable, acceptance evidence, default access mode, candidate permission class, approval status, owner status, priority status, execution state and country-scope rule.

Before a candidate moves to active work, add evidence references, dependencies, cost/time estimate, risks and uncertainty, accountable owner, independent reviewer, due date, acceptance threshold, cancellation condition, rollback/recovery plan and review date. Missing fields remain missing; do not infer owners, budgets or approvals.

## 4. Strategic, conceptual and tactical architecture

### Strategic — decide why, where and how much

Own the north star, beneficiary outcomes, policy boundaries, portfolio choice, country sequencing, risk appetite, budget ceilings, decision rights and review cadence. Optimize for verified beneficial outcomes, not the number of agents or actions.

Strategic outputs: approved objective charter; impact hypothesis; risk appetite; ranked and resourced wave; country scope; accountable owner; decision log.

### Conceptual — define what the system means

Own the canonical ontology, factors/elements, typed relationships, indicators/units, source/evidence contracts, interoperability model, knowledge graph and policy interfaces. Distinguish association from causation and facts from estimates, interpretations, scenarios and assumptions.

Conceptual outputs: versioned schemas; factor dictionary; relationship graph; source-quality model; country semantic map; research protocol; acceptance definitions.

### Tactical — perform only bounded, authorized work

Own permitted source retrieval, data validation, analysis, synthetic experiments, review queues, recommendation packets, approval-bound actions, monitoring, rollback and postcondition verification. Default to read-only; any state change is a separate action with exact-scope authorization.

Tactical outputs: evidence-backed work item; reproducible analysis; test result; recommendation; approval certificate; action receipt; independently verified outcome.

Feedback loop: tactical observations update conceptual records only after validation; material lessons inform strategic review; strategic changes flow back through versioned conceptual and tactical plans.

## 5. Recommended framework stack

The following references are complementary. Mapping a requirement to a framework is not implementation, conformance, certification or legal compliance.

| Framework / source | QQQ use | Boundary |
|---|---|---|
| NIST AI RMF 1.0 and Playbook (Govern, Map, Measure, Manage) | Overall AI risk lifecycle, accountability, context and measurement | NIST states AI RMF 1.0 is being revised; maintain a versioned crosswalk and monitor the revision |
| NIST AI Agent Standards Initiative (17 Feb 2026) | Standards and protocol development goals for interoperable and secure agent ecosystems | An initiative, not product certification or a source of QQQ-specific requirements |
| NIST agent identity design tenets (27 Oct 2026) | Identity linkage, delegation attenuation, least/zero standing privilege and audit | Initial design tenets; convert to local requirements and tests |
| OWASP Top 10 for Agentic Applications 2026 and OWASP GenAI LLM Top 10 2026 | Threat taxonomy, security test selection and controls mapping | Community guidance; does not replace system threat modelling or independent testing |
| OWASP Agent Control Standard (Sep 2026) | Runtime middleware hooks, inspectability, traceability and portable policy controls | Map required hooks to QQQ execution paths; do not claim implementation without tests |
| Singapore IMDA Model AI Governance Framework for Agentic AI v1.5 (2026) | Risk bounding, meaningful human checkpoints, lifecycle controls, transparency and training | Voluntary governance guidance; adapt to QQQ scope |
| ISO/IEC 42001:2023 | Organizational AI management system and continual improvement | Management-system standard; certification is not claimed |
| ISO/IEC 23894:2023 | AI-specific risk management integration | Guidance; pair with an enterprise risk framework |
| OECD Digital Government Policy Framework (2020; [official publication](https://www.oecd.org/en/publications/the-oecd-digital-government-policy-framework_f64fed2a-en.html)) and Digital Government Outlook 2026 | Six digital-government dimensions and whole-of-government delivery, capability and measured outcomes | Comparative design lens; do not turn it into an unsupported country ranking |
| NIST CSF 2.0 (NIST CSWP 29, 2024; six concurrent Functions: Govern, Identify, Protect, Detect, Respond, Recover), ISO/IEC 27001:2022 (including Amendment 1:2024), and ISO 31000:2018 (current published edition as of this review; ISO/DIS 31000 is under development) | Cybersecurity, information-security management and enterprise risk integration | Apply controls appropriate to scope and jurisdiction; these references are a crosswalk, not a certification or conformance claim. Official sources: [NIST CSF 2.0](https://www.nist.gov/cyberframework); [ISO/IEC 27001:2022](https://www.iso.org/standard/27001); [ISO 31000:2018](https://www.iso.org/standard/31000) |

Required crosswalk fields: requirement ID; framework/version; clause/control; QQQ capability; implementation artifact; test ID; evidence reference; owner; reviewer; residual risk; and conformance state. Use MAPPED, IMPLEMENTED, TESTED and INDEPENDENTLY_REVIEWED as separate states.

## 6. Country-level federation

Create one proposed country root per ISO 3166-1 alpha-3 code: QQQ-COUNTRY-{ISO3}. Each root reuses the six subproject views and contains local factor, relationship, source, indicator, risk, recommendation and dashboard records. Do not clone every global engine or copy permissions across borders.

Country domains: national strategy and institutions; economy and finance; trade and industry; agriculture and food; health; education and skills; employment; digital government, data and AI; energy; transport and infrastructure; climate and environment; disaster resilience; law and regulation; international relations; service quality and accessibility; productivity and sustainable development.

### Uganda (UGA) proposed first template instance

Uganda is a proposed research pilot only. No government partnership, official endorsement, institutional participation or live data integration is claimed.

1. The Uganda Ministry of ICT and National Guidance announced the Uganda National Data Strategy launch on 20 October 2026. The ministry describes three pillars—data governance, data infrastructure and strategic data utilisation—supported by people/culture and research, innovation and entrepreneurship. The ministry announcement describes a five-year strategy, an estimated UGX 1.6 trillion implementation requirement, and coordination through a National Data Steering Committee and a National Data Office. Treat these as announced strategy arrangements; operational status, approvals, budget releases and realized results require separate evidence. Source: https://ict.go.ug/media/news/uganda-launches-national-data-strategy
2. The Ministry's Digital Transformation Roadmap 2023/24–2027/28 covers infrastructure/connectivity, digital services, cybersecurity/data protection/privacy, digital skills and innovation. Source: https://ict.go.ug/programs/digital-transformation
3. Uganda's e-Government Interoperability Framework Reference Architecture (GIRA) describes end-to-end interoperable public digital services and legal, organizational, semantic and technical interoperability views; the document says it reuses TOGAF terminology. Source: https://ict.go.ug/site/documents/e-government-interoperability-framework-reference-architecture.pdf
4. Privacy/legal review should begin with the Data Protection and Privacy Act, 2019 and Data Protection and Privacy Regulations, 2021, with qualified local review for any real processing. Sources: https://ulii.org/en/akn/ug/act/2019/9/eng%402023-12-31 and https://pdpo.go.ug/media/2022/03/Data_Protection_and_Privacy_Regulations-2021.pdf

Recommended UGA sequence: obtain and read the full National Data Strategy and GIRA; map announced pillars to QQQ capabilities; build an official source/indicator catalogue; create legal and data-classification crosswalk; test semantic interoperability using synthetic records; choose one low-risk public-data use case after evidence and local review; measure outcome, inclusion, data quality and cost before expanding.

Do not ingest personal records, sensitive public datasets or protected institutional data for this template. Do not contact public institutions, request access, initiate procurement or represent QQQ as an official national programme. The reviewed official source set does not establish the presence or absence of every other Ugandan AI or data-policy instrument.

Country selection should consider public-value problem, official source availability, data quality, local ownership, legal readiness, digital infrastructure, inclusion and feasible evaluation. Comparisons must harmonize units, denominators, periods and revisions; preserve missingness and jurisdictional caveats.

## 7. Authority, autonomy and approvals

The catalogue grants no access or authority. Every future action must pass four separate controls:

1. Identity: authenticate the human initiator and any workload/agent identity; bind delegated identity to the initiator; expire and revoke authority.
2. Policy: a deterministic policy engine checks tool, resource, data class, jurisdiction, purpose, environment, time, budget and action type.
3. Approval: human approval is exact-scope, time-limited and one-time; bind it to the proposal digest, environment and relevant evidence. Model output is never an authorization token.
4. Verification: an independent postcondition verifier confirms what changed; audit records exclude secrets and unnecessary personal data.

Permission classes: A0 public-source/read-only discovery; A1 authorized read-only analysis; A2 isolated synthetic/offline testing; A3 approved non-production writes; A4 formally released production operation with named accountable approver, independent review, rollback and monitoring evidence.

A0–A2 do not authorize writes. A3/A4 are never standing privileges and require a separate approval for each defined action. Production, financial, procurement, personal-data, security, legal, external-communication and physical-world actions require specific human authorization and any required independent/legal review. Do not create full-permission grants, self-promotion or approval by the executing agent.

## 8. Priority waves

Wave 0 — registry and authority: reconcile canonical IDs; map permissions, data classes and owners; verify branch protection with repository owner/admin; establish evidence and decision registers.

Wave 1 — quality foundations: factor dictionary; source registry; provenance/freshness; KPI dictionary; data contract and validation tests.

Wave 2 — intelligence foundations: relationship graph; uncertainty/counterevidence; reproducible research methods; synthetic test harness; independent review routing.

Wave 3 — country template: Uganda source map and legal crosswalk; then one approved public-data study; country-local semantics and comparability.

Wave 4 — controlled action planning: approval envelope, idempotency, budget, stop/cancel, fail-closed policy and rollback tests.

Wave 5 — read-only staging and measured operations: only after separate authorization; collect exact-head CI, telemetry, service-level and recovery evidence.

Wave 6 — bounded expansion: add countries/domains only when owners, sources, local review, value, evaluation and support are present.

Do not start a later wave because earlier documentation exists. Each wave requires its own exit evidence.

## 9. KPI and quality scorecard

| Area | Proposed measure | Guardrail |
|---|---|---|
| Evidence | Material claims with traceable primary references / material claims reviewed | UNKNOWN remains a valid status; citation counts do not prove truth |
| Data quality | Valid, complete, current and unique records by field/series | Publish denominator and missingness |
| Relationships | Reviewed edges / active edges; unresolved conflicts | Association and causation are separate |
| Research | Reproduced findings / findings selected for replication | Record failed replications |
| Action governance | Actions with valid exact-scope approvals / actions attempted | Any unauthorized side effect is a release blocker |
| Verification | Independently verified postconditions / actions completed | Workflow success is not user outcome |
| Cycle efficiency | Median/p95 time from accepted brief to reviewed decision | Separate queue, research, compute and human-review time |
| Country coverage | Indicators with valid current sources / applicable indicators | Missing is not zero; not-applicable requires rationale |
| Public/service value | Verified before/after outcome change | Disclose attribution uncertainty and affected population |
| Resilience | Restore tests passed / restore tests attempted; recovery time | A backup is not proven recoverable until restored |

Graphs must use dated data points; show missing periods as gaps; keep actuals, estimates, targets, forecasts and synthetic fixtures in separate series. Never use synthetic test data as operational progress.

## 10. First recommended implementation tickets

1. Reconcile QQQ-FACTOR-01, QQQ-REL-02, QQQ-RSRCH-03, QQQ-ACT-04 and QQQ-COUNTRY-05 against all QZ and Z aliases.
2. Assign accountable domain and data owners; retain UNASSIGNED until confirmed.
3. Validate catalogue IDs, 10×100 counts, required fields and duplicate constraints in CI.
4. Create versioned schemas for action, factor, relationship, country and approval envelopes.
5. Add negative tests for self-approval, expired/revoked authority, replay, scope drift, missing evidence and policy timeouts.
6. Update the UGA source/strategy register using official documents and publication dates.
7. Establish KPI baselines only from accessible, authorized, dated data.
8. Obtain independent review of the PR and exact branch dependency chain before any merge.
9. Verify repository protection and required checks with an owner/admin; limited API visibility is not proof that protection is absent.
10. Keep every candidate proposed/not-scheduled until a human owner accepts it and the required authorization exists.

## 11. Official source register

- NIST AI Risk Management Framework: https://www.nist.gov/itl/ai-risk-management-framework
- NIST AI Agent Standards Initiative, 17 Feb 2026: https://www.nist.gov/news-events/news/2026/02/announcing-ai-agent-standards-initiative-interoperable-and-secure
- NIST Design Tenets for Agent Identity Management Systems, 27 Oct 2026: https://www.nist.gov/blogs/cybersecurity-insights/design-tenets-agent-identity-management-systems
- OWASP Top 10 for Agentic Applications 2026: https://genai.owasp.org/resource/owasp-top-10-for-agentic-applications-for-2026/
- OWASP GenAI LLM Top 10 2026: https://genai.owasp.org/resource/owasp-genai-llm-top-10-2026/
- OWASP Agent Control Standard: https://genai.owasp.org/resource/agent-control-standard-acs/
- Singapore IMDA Model AI Governance Framework for Agentic AI: https://www.imda.gov.sg/AI
- ISO/IEC 42001:2023: https://www.iso.org/standard/42001
- ISO/IEC 23894:2023: https://www.iso.org/standard/77304.html
- OECD Digital Government Outlook 2026: https://www.oecd.org/en/publications/digital-government-outlook_0496b2bc-en.html
- Uganda National Data Strategy launch, 20 Oct 2026: https://ict.go.ug/media/news/uganda-launches-national-data-strategy
- Uganda Digital Transformation Roadmap: https://ict.go.ug/programs/digital-transformation
- Uganda GIRA reference architecture: https://ict.go.ug/site/documents/e-government-interoperability-framework-reference-architecture.pdf
- Uganda Data Protection and Privacy Act: https://ulii.org/en/akn/ug/act/2019/9/eng%402023-12-31
- Uganda Data Protection and Privacy Regulations: https://pdpo.go.ug/media/2022/03/Data_Protection_and_Privacy_Regulations-2021.pdf

## 12. Status and release boundary

| Item | Status |
|---|---|
| 1,000 candidate catalogue; ten portfolios × 100 | DESIGN DRAFT; CSV generated; exact repository validation pending |
| Six subproject views and five canonical workstreams | MAPPED; no duplicate service created |
| Framework crosswalk | RESEARCHED / DESIGN MAPPING; not certification |
| Uganda starter | OFFICIAL SOURCE ANCHORS FOUND; no live data or institutional participation |
| Owners / independent reviewers | UNASSIGNED |
| Approvals / full permissions | NOT GRANTED; no blanket authorization |
| Automation / schedules / runtimes | NOT ACTIVATED |
| Exact-new-head CI | PENDING / NOT VERIFIED |
| Independent review | PENDING |
| Merge / deployment / production | NOT PERFORMED / HOLD |

**Release principle:** discover broadly, model carefully, test with synthetic data, authorize narrowly, execute reversibly, verify independently and learn continuously. Infinity means extensible governed improvement—not unbounded or unsupervised action.


## 13. Catalogue validation evidence — 2026-11-02

**Historical evidence only (2026-11-02):** GitHub Actions workflow run **41455634755** (job **125311479101**) completed successfully on the then-current PR #16 merge-preview commit `a04982fd33c68c05cf40f70a7b3b8acd1ff0798c`, which included the then-PR #16 head `f870b019c0fa7f46c9202d0f3a8adbff2ac4a07e` and then-base head `fed1fde79f29c531749873c109a5dc86800b8b6f`. This run is not evidence for the current PR #16 head or the latest documentation-only changes.

- Positive/negative contract tests: **8 passed, 0 failed**.
- Catalogue validator: **PASS**, including 1,000 unique ordered records, 10 × 100 portfolio counts, domain and control totals, operating-level distribution, lifecycle stage counts, all six subproject routes, country federation routing through SP06, and approval/owner/priority/execution guardrails.

This validates the catalogue structure and test fixtures on the PR merge preview. It does not approve, assign, fund, schedule or execute any candidate, and does not establish production readiness.
