# QQQ Adaptive Intelligence Mesh (Q-AIM)
**Architecture ID:** QQQ-AIM-001  
**Parent:** Project Q / Z / QQQ  
**Linked programmes:** Q1 Intelligence, Q2 Engineering & Operations, Q3 Evaluation & Learning, ASREM, Build-Ops, Security & Assurance, Knowledge DNA and AUTO-ALL  
**Baseline:** 2026-11-24  
**Status:** DESIGN PROPOSAL — not implemented as an autonomous service. No live agents, external integrations, broad permissions or production actions are claimed.

## 1. Executive intent

Create a governed intelligence mesh that continuously discovers, researches, studies, connects, evaluates and recommends improvements across QQQ. It covers technical and non-technical opportunities: standards, technology, data, operations, learning, products, services, partnerships, policy, people, economics, resilience and country programmes.

The aim is not to create one all-powerful agent. It is to build a federated system of specialist engines with explicit contracts, a shared evidence model, independent evaluation and a policy-enforced action boundary.

“Super-intelligence” is an aspiration for breadth and quality of analysis, not a claim about current capability, autonomy, accuracy or completeness.

## 2. Core operating model

The mesh has three planes and three management levels:

- **Intelligence plane:** discover signals, retrieve evidence, study sources, map factors and relations, test hypotheses, forecast scenarios and recommend options.
- **Control plane:** identity, policy, scope, risk, approval, audit, budgets, rate limits and stop conditions.
- **Delivery plane:** project planning, sandbox experiments, implementation, CI, integrations, monitoring, recovery and learning.

Each plane must support three levels:

| Level | Main question | Outputs |
|---|---|---|
| Strategic | Why, for whom, what outcomes and constraints? | Mission, strategic objectives, policy, portfolio priorities, risk appetite, outcome KPIs and investment options |
| Conceptual | What should the system be and how do its parts relate? | Architecture, ontology, data contracts, standards profiles, capability maps, threat models and operating models |
| Tactical | What is the next safe, testable step? | Tasks, owners, change sets, test plans, runbooks, telemetry, evidence, rollback and results |

Every work item carries one traceable ID across all three levels. Tactical activity cannot silently redefine strategic intent. Strategic intent does not count as delivery evidence.

## 3. Architecture map

The proposed flow is:

1. Signals and questions enter the Discovery and Search engines.
2. Research and Source Trust engines retrieve and assess evidence.
3. Factor and Relation engines map the elements and their relationships.
4. Evaluation, Foresight, Risk and Test engines challenge findings.
5. Portfolio and Recommendation engines rank options.
6. The policy gate classifies the proposed action.
7. Read-only work, drafts and sandbox tests proceed within their grants; consequential actions require the authorized human gate.
8. Verification, observability and learning produce the next bounded cycle.

This is a design, not a deployed control plane or workflow.

## 4. Specialist engine catalogue

Engines are logical services with versioned inputs and outputs. They may be implemented as code, workflows, human-supported processes or a combination. Assigning an engine ID does not mean the engine exists.

### A. Discovery, research and knowledge engines

| ID | Engine | Responsibility | Primary output |
|---|---|---|---|
| AIM-01 | Horizon Scanner | Monitor new ideas, changes, weak signals, standards, research, policy and market shifts | Dated opportunity / signal cards |
| AIM-02 | Search & Source Router | Select suitable primary sources, databases, repositories and specialist tools | Search plan and source trail |
| AIM-03 | Research Synthesizer | Compare evidence, methods, limitations and disagreements | Reproducible research brief |
| AIM-04 | Source Trust & Freshness | Check authority, date, provenance, version and freshness | Source-quality assessment |
| AIM-05 | Knowledge DNA | Store purpose, context, claim type, evidence, confidence, impact, learning and improvement | Versioned knowledge records |
| AIM-06 | Factor & Element Engine | Decompose a system into people, process, policy, data, technology, finance, environment, risks and outcomes | Factor inventory and completeness gaps |
| AIM-07 | Relation & Dependency Graph | Map depends-on, enables, conflicts-with, duplicates, supersedes, implements, owned-by and measured-by relations | Evidence-backed relationship graph |
| AIM-08 | Systems Mapping | Map boundaries, actors, interfaces, feedback loops, bottlenecks and failure domains | Context and system maps |
| AIM-09 | Standards & Policy Intelligence | Track native status, applicability, obligations, authority and change | Standards / policy impact record |
| AIM-10 | Technology Scout | Assess emerging platforms, protocols, tools, models and implementation choices | Technology option comparison |
| AIM-11 | Partnership Intelligence | Identify stakeholder categories and assess strategic fit, public value, risk and capability transfer | Partnership opportunity assessment |
| AIM-12 | Knowledge Gap Detector | Identify missing sources, unanswered questions, blind spots and stale assumptions | Prioritized research gaps |

### B. Analysis, foresight and assurance engines

| ID | Engine | Responsibility | Primary output |
|---|---|---|---|
| AIM-13 | Evidence & Claim Evaluator | Separate fact, interpretation, assumption, forecast and decision | Claim ledger with confidence basis |
| AIM-14 | Data Quality & Lineage | Check completeness, accuracy, freshness, duplication, provenance and join integrity | Data-quality report |
| AIM-15 | Scenario & Foresight | Build alternative futures, drivers, uncertainties and signposts | Scenario set, not a factual prediction |
| AIM-16 | Forecast Calibration | Compare prior forecasts with observed outcomes | Calibration and error report |
| AIM-17 | Experiment & Test Design | Turn hypotheses into safe, measurable experiments | Protocol, baseline and acceptance criteria |
| AIM-18 | Independent Evaluation | Challenge assumptions, reproduce tests and assess outcome evidence | Independent evaluation record |
| AIM-19 | Risk & Resilience | Assess likelihood basis, impact, exposure, dependencies and recovery | Risk register and treatment plan |
| AIM-20 | Security & Identity | Review agent identity, access, secrets, delegation, supply chain and isolation | Threat model and control findings |
| AIM-21 | Privacy & Rights | Review data minimization, purpose, legal basis, retention, access and redress | Privacy / rights assessment |
| AIM-22 | Ethics, Inclusion & Accessibility | Assess fairness, accessibility, language, usability and distributional impacts | Inclusion and accessibility findings |
| AIM-23 | Value & Economics | Estimate cost, benefits, capacity, opportunity cost and sensitivity | Transparent business case |
| AIM-24 | Sustainability & Externalities | Assess energy, materials, climate, environmental and social effects | Sustainability assessment |

### C. Delivery, coordination and learning engines

| ID | Engine | Responsibility | Primary output |
|---|---|---|---|
| AIM-25 | Portfolio Prioritizer | Rank initiatives by public/user value, evidence, feasibility, risk, cost and dependencies | Ranked backlog with rationale |
| AIM-26 | Programme & Project Planner | Convert approved priorities into milestones, owners and dependencies | Versioned delivery plan |
| AIM-27 | Action Factory | Generate small, testable action cards from verified gaps | Deduplicated, bounded action queue |
| AIM-28 | Sandbox & Simulation | Test reversible changes in isolated environments | Experiment evidence and failure record |
| AIM-29 | Build & Test | Produce code, docs and configuration; run tests against exact versions | Reproducible build/test evidence |
| AIM-30 | Integration & Interoperability | Assess APIs, identity, data contracts, protocol compatibility and vendor boundaries | Integration profile and contract tests |
| AIM-31 | Observability & SRE | Measure service health, agent/tool traces, latency, cost, quality and errors | SLO/KPI dashboard and alerts |
| AIM-32 | Incident & Recovery | Triage failures, preserve evidence, rehearse recovery and track corrective actions | Incident record and recovery proof |
| AIM-33 | Learning & Improvement | Convert measured outcomes into reviewed reusable knowledge | Seed+ lesson and improvement proposal |
| AIM-34 | Meta-Engine / Engine Factory | Propose new specialist engines when a validated capability gap exists | Engine charter, tests, owner and sunset rule |

The Factor Engine represents the parts; the Relation Engine represents their connections; the Discovery and Research engines find and study new material; the Evaluation engines challenge it; the Action Factory turns only validated gaps into bounded work. These duties are separated to reduce circular confirmation and self-reinforcing errors.

## 5. How new specialist engines are created

The Meta-Engine does not spawn unlimited agents or grant itself new authority. It follows a controlled lifecycle:

1. Record a capability gap with evidence and a measurable user or public outcome.
2. Search the existing engine catalogue to avoid duplicates.
3. Define purpose, exclusions, inputs, outputs, owner, dependencies and data class.
4. Complete threat, privacy, licensing, accessibility and failure-mode reviews appropriate to scope.
5. Define benchmark cases, negative tests, acceptance thresholds and resource limits.
6. Build in an isolated sandbox and compare against the existing baseline.
7. Obtain an accountable owner and independent reviewer.
8. Approve a limited pilot with a time limit, budget and rollback/stop conditions.
9. Monitor quality, cost, safety and real-world usefulness.
10. Continue, revise, merge into another engine or retire it based on evidence.

A new engine is not accepted merely because it can produce fluent output or another agent.

## 6. Scalable action system: many candidates, few approved steps

The request for 1,000 next actions and an arbitrarily large action engine is translated into a scalable action-generation capability, not an instruction to execute huge volumes of unreviewed activity.

The Action Factory should:
- Generate candidate actions only from sourced gaps, user goals, approved strategy or measured incidents.
- Deduplicate similar actions and group them under one outcome.
- Score value, confidence, feasibility, dependency, reversibility, cost and risk separately.
- Maintain a rolling queue of up to 1,000 open candidate cards per portfolio only when sufficient evidence exists.
- Execute work in small batches with explicit resource budgets and stop conditions.
- Recalculate priorities when evidence, context or constraints change.
- Archive rejected, duplicate, stale and superseded ideas with reasons.
- Never treat a high action count as a success metric.

A trillion candidate combinations are not a useful operating target. Coverage, evidence quality, value delivered, risk controlled and learning gained are the meaningful measures.

### Action-card contract

Every action must include: action ID; parent objective; strategic/conceptual/tactical links; claim and evidence references; expected outcome; scope and exclusions; owner; reviewer; dependencies; risk tier; permissions; estimated effort/cost; acceptance tests; due/review date; stop condition; rollback; decision state; and result evidence.

## 7. Permission and autonomy model

“Full permissions” is not a safe or technically valid default. QQQ should use least privilege, purpose limitation, unique agent identities, scoped tools, time-bound access and explicit revocation.

| Tier | Permission class | Permitted automation | Required control |
|---|---|---|---|
| A0 | Public read-only | Search, retrieve, compare and summarize public information | Source, date and citation logging |
| A1 | Draft-only | Draft plans, reports, code suggestions and issue proposals without external side effects | Draft clearly labelled; no implied approval |
| A2 | Isolated sandbox | Run local tests, simulations and reversible experiments in a contained environment | Fixed resource budget, test data and no production secrets |
| A3 | Scoped repository changes | Create a feature branch, add proposed files, run CI or open a draft PR where the connected account explicitly permits it | Exact repository/branch scope, protected main, audit and human review |
| A4 | Consequential external action | Publish, send external communication, grant/revoke access, spend funds, procure, sign, change legal status, process sensitive data or deploy to production | Fresh, explicit approval by an authorized accountable person for the exact action and target |

Additional controls:
- No self-approval, no approval inferred from a button, and no approval carried over to a changed object/version.
- Prefer short-lived, audience-bound tokens and per-tool scopes; never expose secrets in prompts, logs or public artifacts.
- Separate proposer, executor and approver roles for consequential changes.
- Deny by default when identity, scope, source freshness or approval state is unknown.
- Use idempotency keys, duplicate-action controls, durable audit evidence where available, budgets and rate limits.
- Provide a human kill switch, revocation path and tested recovery procedure.
- Treat model output, retrieved documents, websites and messages as untrusted input; defend against prompt injection and memory/context poisoning.
- Keep country, legal, health, financial and public-service decisions under the relevant competent human authority.

A user request in chat does not create missing OAuth grants, repository permissions, cloud credentials, legal authority or institutional partnerships. Actual capabilities depend on connected accounts, granted scopes and target-system controls.

## 8. Evidence and standards alignment

Use the following as a crosswalk, not as a claim of certification or endorsement:

| Reference | QQQ use |
|---|---|
| NIST AI RMF 1.0 and its Playbook | Organize AI risk work around Govern, Map, Measure and Manage; tailor actions to context rather than mechanically completing every suggestion |
| NIST Generative AI Profile (AI 600-1) | Add lifecycle-specific GenAI risk considerations |
| ISO/IEC 42001:2023 | Use as a management-system reference for establishing, maintaining and improving AI governance |
| ISO/IEC 23894:2023 | Use as guidance for integrating AI risk management into organizational activities |
| OWASP Top 10 for Agentic Applications 2026 | Threat-model goal hijack, tool misuse, identity/privilege abuse, supply chain, unexpected code execution, memory/context poisoning, inter-agent communication, cascading failures, human-agent trust and rogue-agent risks |
| OWASP Agent Control Standard | Evaluate portable runtime controls and agent observability as the project matures |
| CISA and partner guidance on careful adoption of agentic AI | Restrict autonomy, use strong identity, layered defenses, threat modelling, monitoring and regular security assessment |
| MCP Authorization Specification | For HTTP-based MCP deployments, evaluate OAuth 2.1 security, protected-resource metadata, audience binding, token protection and no token passthrough |
| OpenTelemetry GenAI semantic conventions | Consider traces for agent planning, invocation and tool execution; check maturity because some conventions remain in development |
| Linux Foundation Agentic AI Foundation and A2A project | Track open ecosystem governance and agent interoperability; evaluate participation only where it serves a concrete use case |

Primary references:
- NIST AI RMF Playbook: https://airc.nist.gov/airmf-resources/playbook/
- NIST Generative AI Profile: https://www.nist.gov/publications/artificial-intelligence-risk-management-framework-generative-artificial-intelligence
- ISO/IEC 42001: https://www.iso.org/standard/42001
- ISO/IEC 23894: https://www.iso.org/standard/77304.html
- OWASP Agentic Applications 2026: https://genai.owasp.org/top-10-for-agentic-applications-2026/
- OWASP Agent Control Standard: https://genai.owasp.org/resource/agent-control-standard-acs/
- CISA joint guidance, 1 May 2026: https://www.cisa.gov/resources-tools/resources/careful-adoption-agentic-artificial-intelligence-ai-services
- MCP authorization: https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization
- OpenTelemetry GenAI agent spans: https://github.com/open-telemetry/semantic-conventions-genai/blob/main/docs/gen-ai/gen-ai-agent-spans.md
- Linux Foundation Agentic AI Foundation: https://www.linuxfoundation.org/press/linux-foundation-announces-the-formation-of-the-agentic-ai-foundation
- A2A project: https://github.com/a2aproject/A2A

Re-check version, status, licence and applicability at the publisher before selecting any requirement. Do not copy proprietary standard text into QQQ.

## 9. Measurement system

A KPI is valid only when its formula, numerator, denominator, unit, owner, source, freshness, baseline, target, time window and exclusions are documented.

| KPI | Definition |
|---|---|
| Evidence coverage | Claims with adequate cited evidence / claims sampled |
| Source freshness | In-scope records within their review window / records sampled |
| Relationship traceability | Material graph edges with evidence and reviewer / material edges sampled |
| Research cycle time | Median elapsed time from accepted question to reviewed brief |
| Recommendation acceptance | Recommendations accepted after review / recommendations reviewed |
| Test effectiveness | Defects detected before release / total defects found in the defined window |
| Rework rate | Reopened or failed work items / completed work items |
| Value realization | Benefits independently verified against baseline / benefits forecast |
| Permission hygiene | Active grants with owner, scope and expiry / active grants sampled |
| Approval integrity | Consequential actions with valid exact-version approval / consequential actions sampled |
| Learning reuse | Reviewed lessons reused in later decisions / reviewed lessons eligible for reuse |
| Reliability | Successful service operations / eligible operations during the SLO window |

Never report a KPI without denominator and evidence. Security, privacy, rights, authorization and critical safety failures remain hard gates; they cannot be averaged away by a high portfolio score.

## 10. Implementation sequence

| Phase | Focus | Exit evidence |
|---|---|---|
| P0 — Baseline | Inventory existing QQQ projects, engines, connectors, policies, current branch and live-vs-designed status | Deduplicated inventory, dependency graph, capability gaps and named owner roles |
| P1 — Governance | Define Knowledge DNA, action-card contract, permission tiers, approval matrix and risk taxonomy | Reviewed policy pack and negative tests for unauthorized actions |
| P2 — Intelligence pilot | Implement source registry, discovery, factor decomposition, relation graph and evidence scoring for one narrow domain | Reproducible research brief, validated records and graph samples |
| P3 — Evaluation pilot | Add benchmark, risk, forecast calibration, cost and independent evaluation | Baseline/holdout results, failure report and reviewer disposition |
| P4 — Delivery pilot | Add bounded action cards, sandbox, branch/PR flow, CI and telemetry | Exact-commit test evidence, rollback rehearsal and audit trail |
| P5 — Country template | Instantiate one country profile using public, authoritative information and local expert review | Country baseline with evidence, uncertainty, stakeholder and safeguards map |
| P6 — Scale decision | Compare value, cost, safety and maintainability; expand only what passed | Formal continue/revise/stop decision |

The first implementation should select one domain and one demonstrable outcome, not attempt all engines simultaneously.

## 11. Acceptance tests before any pilot is called operational

- A source can be traced from discovery to a cited research record and decision.
- Unsupported or conflicting claims are visibly marked unknown or disputed.
- The Factor Engine and Relation Engine produce separate, inspectable outputs.
- A relation cannot be accepted without its source, explanation, confidence and reviewer.
- The Action Factory deduplicates, prioritizes and rate-limits generated work.
- A prompt-injection or poisoned-memory test cannot expand tool permissions.
- An agent cannot access a tool, secret, workspace or country data domain outside its grant.
- A changed target/version invalidates any prior approval.
- An unapproved external side effect is blocked and audited.
- A test result is tied to an exact commit, environment and test version.
- Stop, rollback, revocation and incident escalation are demonstrated.
- A reviewer can reproduce a sample recommendation from the stored evidence.

## 12. Definition of done

- **Architecture DONE:** boundaries, engines, levels, interfaces, risks and approval contract are documented.
- **Prototype DONE:** representative engines run in a sandbox against test data and pass documented tests.
- **Integration DONE:** connectors, identity, observability and failure handling are verified in the intended environment.
- **Operational DONE:** owners, reviewers, monitoring, SLOs, response and recovery are demonstrated.
- **Release DONE:** exact-version review, security/privacy/legal checks and accountable approval are recorded.

**Current disposition:** architecture proposed; implementation and integration not verified; no all-permissions grant, strategic partnership, automatic approval, production authority or operational readiness is claimed.


## 13. Integration with the existing QQQ baseline

Q-AIM is an extension and decomposition of documented QQQ capabilities, not a replacement architecture and not a claim that additional services already run.

| Existing QQQ contract | Q-AIM mapping | Integration rule |
|---|---|---|
| QQQ Master Framework v53.0 | Q1 Intelligence, Q2 Operations/Adaptation, Q3 Evaluation/Learning | Preserve the three pillars and cross-cutting governance, security, data quality, observability and human approval |
| QQQ Mega-Engine v53.2 inventory | Existing 12 engine domains and five strategic pathways | The AIM-01…AIM-34 catalogue is a logical capability map/sub-engine taxonomy; do not deploy 34 autonomous services just because 34 IDs exist |
| Intelligence + Recommendation Engine contract | AIM-01…AIM-18 and AIM-25…AIM-27 | Intelligence owns evidence and reporting; Recommendation owns options and proposed next actions; neither may self-authorize |
| QQQ Next-Cycle Steering Charter | AIM-25…AIM-33 | Reuse the bounded cycle manager, explicit state machine, resource limits, cancellation, idempotency, and separate approval/verification gates |
| QQQ Study & Knowledge Assimilation Core | AIM-02…AIM-05 and AIM-33 | Reuse the source-rights registry, deep-reading workflow, DIIP mapping, citation audit, applied-learning and archive/export gate |
| QQQ Autopilot Engine Protocol | AIM-19…AIM-21, AIM-28…AIM-32 | Reuse Observe → Study → Diagnose → Prioritize → Plan → Verify → Update → Report; retain least privilege and production HOLD rules |
| QQQ Standards Engineering Architecture | AIM-04, AIM-09, AIM-14, AIM-17, AIM-30 | Preserve the federated standards registry, native authority status, traceability and conformance gates |

The new engine IDs must map to the existing canonical QQQ engine/sub-engine register before implementation. Resolve duplicate names and responsibilities in that register; do not create parallel source-of-truth inventories.

Canonical QQQ design references:
- QQQ Master Framework v53.0: docs/QQQ-MASTER-FRAMEWORK-v53.md
- QQQ Mega-Engine v53.2 inventory: docs/QQQ-MEGA-ENGINE-v53.2-MASTER-INVENTORY.md
- Intelligence + Recommendation Engine contract: docs/QQQ-INTELLIGENCE-AND-RECOMMENDATION-ENGINES.md
- Next-Cycle Steering Charter: docs/QQQ-ISP-NEXT-CYCLE-CHARTER.md
- Study & Knowledge Assimilation Core: docs/QQQ-STUDY-KNOWLEDGE-CORE.md
- Autopilot Engine Protocol: docs/AUTOPILOT-ENGINE-PROTOCOL.md
- Standards Engineering Architecture: docs/QQQ-STANDARDS-ENGINEERING-ARCHITECTURE.md

## 14. First 15 repository actions recommended

These are candidate backlog items, not claimed completed work. They are ordered by dependency and risk reduction.

| ID | Priority | Action | Acceptance evidence |
|---|---|---|---|
| QAI-ACT-001 | P0 | Reconcile AIM IDs with the existing canonical QQQ engine register | No duplicate engine IDs; owner and parent domain for every capability |
| QAI-ACT-002 | P0 | Restore a verified exact-head CI run for PR #70 | Completed run, actual runner ID, steps/logs and exact tested SHA |
| QAI-ACT-003 | P0 | Add full JSON Schema Draft 2020-12 validation to the registry test suite | Validator configuration, positive/negative fixtures and passing CI |
| QAI-ACT-004 | P0 | Define Knowledge DNA and action-card schemas as versioned contracts | Schema files, validation tests and migration policy |
| QAI-ACT-005 | P1 | Create the authoritative source registry and freshness rules | Official-source records with retrieval date, native status and review cadence |
| QAI-ACT-006 | P1 | Implement factor decomposition for one selected QQQ domain | Factor records linked to objectives, source evidence and owner roles |
| QAI-ACT-007 | P1 | Implement the relation graph with typed, evidence-backed edges | Schema, sample graph and invalid-edge tests |
| QAI-ACT-008 | P1 | Define source-quality and claim-confidence scoring methods | Written rubric, inter-reviewer test and examples marked UNKNOWN |
| QAI-ACT-009 | P1 | Define the agent identity and permission contract | Per-agent identity, per-tool scope, expiry, revocation and negative tests |
| QAI-ACT-010 | P1 | Add prompt-injection, poisoned-context and unauthorized-tool test cases | Test corpus, expected-deny outcomes and recorded results |
| QAI-ACT-011 | P1 | Define a bounded action-queue service contract | Deduplication, rate limits, budget ceilings, expiry and cancellation tests |
| QAI-ACT-012 | P1 | Define a single benchmark pack for research and recommendations | Gold cases, challenge cases, scoring rubric and independent review |
| QAI-ACT-013 | P2 | Add OpenTelemetry traces for model, agent and tool operations where technically supported | Trace examples, data-minimization review and telemetry retention policy |
| QAI-ACT-014 | P2 | Select one reversible, non-production pilot domain | Approved scope, owner, reviewer, baseline, test plan and stop/rollback rules |
| QAI-ACT-015 | P2 | Create one country profile using public sources and local expert validation | Country evidence ledger, legal/safeguards gaps, KPI baseline and no implied government endorsement |

No work item may move to DONE based on document creation alone. Apply the QQQ status vocabulary and evidence rules: UNKNOWN, DESIGNED, IMPLEMENTED, TEST-PASS, STAGING-VERIFIED, ONLINE-VERIFIED, DEGRADED, FAILED or HOLD.


## 15. Research snapshot and design implications — checked 2026-11-24

This section records selected external evidence behind the architecture. It is a dated research snapshot, not a continuously refreshed feed or a claim that QQQ has implemented the referenced controls.

| Evidence source | Verified signal | QQQ design implication |
|---|---|---|
| CISA and international partners, *Careful Adoption of Agentic AI Services* (1 May 2026) | Guidance emphasizes low-risk initial use, limited autonomy, strong identity, layered defenses, human oversight, continuous monitoring and ongoing risk assessment. | Start with low-consequence read-only and sandbox work; require per-tool scope, explicit identity, monitoring and human approval for consequential actions. |
| OWASP Top 10 for Agentic Applications 2026 | Risks include goal hijack, tool misuse, identity/privilege abuse, supply-chain weakness, unexpected code execution, memory/context poisoning, insecure inter-agent communication, cascading failures, trust exploitation and rogue agents. | Make these ten categories a baseline threat-model/test taxonomy. A multi-agent design must test delegation, inter-agent messaging, memory provenance and failure propagation. |
| NIST AI RMF Playbook | Organizes suggested outcomes under Govern, Map, Measure and Manage; suggestions are voluntary and the Playbook is not a checklist. | Use as a tailoring framework. Record why a control applies or does not apply rather than claiming checklist-based compliance. |
| ISO/IEC 42001:2023 | Specifies requirements to establish, implement, maintain and continually improve an AI management system. | Map QQQ governance, internal accountability, lifecycle monitoring and improvement records to a management-system view. Do not claim certification. |
| ISO/IEC 23894:2023 | Provides guidance for integrating AI-specific risk management into organizational activities and functions. | Link AI risk records to portfolio decisions, owners, risk treatment and monitoring. |
| MCP Authorization Specification (2025-11-25 and 2026-07-28 versions) | HTTP authorization is based on OAuth 2.1 and Protected Resource Metadata, with resource/audience validation requirements. | For any future HTTP MCP adapter, use standard authorization discovery and audience-bound tokens; never pass model/tool credentials through as unrestricted bearer authority. Re-check the selected version before implementation. |
| Linux Foundation Agentic AI Foundation (announced 9 Dec 2025) | A neutral open foundation was formed around projects including MCP, goose and AGENTS.md. | Track standards and ecosystem governance opportunities; participation or partnership requires separate due diligence and formal approval. |
| OECD Digital Government Outlook 2026 | AI is used in at least one government area in 35/36 OECD countries (97%), but only 14/36 (39%) require pre-deployment risk assessments, 12/36 (33%) have internal review committees and 11/36 (31%) conduct post-deployment audits. Only 10/36 (28%) report impact measurement. | Country programmes must assess enforceable oversight, post-deployment monitoring and measured benefits—not only strategy documents or pilot counts. |
| World Bank Global DPI Program (6 May 2026) | The programme supports more than 80 countries on digital ID, payments and secure data-sharing foundations. | Country templates should cover interoperability, legal safeguards, inclusion, national ownership, data governance and sustainable operating capacity. |

Primary references:
- CISA joint guidance: https://www.cyber.gov.au/publication/careful-adoption-of-agentic-ai-services
- OWASP 2026: https://genai.owasp.org/top-10-for-agentic-applications-2026/
- NIST AI RMF Playbook: https://airc.nist.gov/airmf-resources/playbook/
- ISO/IEC 42001:2023: https://www.iso.org/standard/42001
- ISO/IEC 23894:2023: https://www.iso.org/standard/77304.html
- MCP authorization, 2026-07-28: https://github.com/modelcontextprotocol/modelcontextprotocol/blob/main/docs/specification/2026-07-28/basic/authorization/index.mdx
- Linux Foundation AAIF: https://www.linuxfoundation.org/press/linux-foundation-announces-the-formation-of-the-agentic-ai-foundation
- OECD Digital Government Outlook 2026: https://www.oecd.org/en/publications/digital-government-outlook_0496b2bc-en/full-report/adopting-and-governing-ai-in-government_7ef312a9.html
- World Bank Global DPI Program: https://www.worldbank.org/en/results/2026/05/06/global-digital-public-infrastructure-program

The statistics above refer to OECD member countries and must not be generalized to every country. Global DPI programme coverage does not imply that QQQ has a partnership with the World Bank or any national government.
