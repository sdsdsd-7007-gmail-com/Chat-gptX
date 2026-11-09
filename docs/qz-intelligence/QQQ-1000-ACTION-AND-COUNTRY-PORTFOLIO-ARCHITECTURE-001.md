# QQQ Unified Portfolio, 1,000-Action Catalogue and Country Architecture

**Document ID:** QQQ-PORTFOLIO-1000-001  
**Version:** 1.0.0-draft  
**Review date:** 2026-11-02  
**Parent:** Project Q → QQQ Mega-Engine → QZ / Project Z / ASSD-ASD-SD  
**Related:** PR #8 master control register; PR #9 factor/relationship/country proposal; PR #14 Z Vision registry; PR #15 OMEGA X engineering assurance; PR #16 Q+ ↔ QQQ integration architecture  
**Status:** DESIGN PROPOSAL — NOT APPROVED, NOT DEPLOYED  
**Accountable owner:** To be assigned  
**Independent reviewer:** To be assigned  
**Production:** HOLD

> **Purpose.** Provide one coherent portfolio architecture for factor-by-factor intelligence, relationship analysis, discovery/research, StudyCore, testing, recommendations, country portfolios and bounded action planning across strategic, conceptual and tactical levels. This document creates a finite, traceable planning catalogue. It does not grant permissions, approve actions, activate services, create government mandates, or authorize production execution.

## 1. Executive decision

Adopt a **federated portfolio with shared engines and domain-specific adapters**, rather than creating hundreds of independent autonomous services.

The design has five principles:

1. One canonical QQQ portfolio registry; project, factor, engine, KPI, relationship and country are distinct entity types.
2. Every factor gets a domain-specific module/adapter, but common evidence, relationship, research, testing, recommendation and governance engines are reused.
3. Relationships are first-class records with typed edges, provenance, time, scope and uncertainty. Correlation, causation, dependency and opinion are never conflated.
4. Every project is structured across **Strategic → Conceptual → Tactical** layers. Execution is a bounded activity within the tactical layer, not an autonomous fourth authority tier.
5. Authority is external to model reasoning. A model may discover, study, test in an authorized sandbox and recommend; it cannot grant itself permissions, approve its own proposal, merge, deploy or authorize a financial, legal, personal-data or production action.

**Recommended decision:** approve this document for independent architecture review only. Do not activate the catalogue as 1,000 running tasks.

## 2. Reconcile the existing portfolio before adding more projects

The repository already has several proposed registries. They represent different classification axes and must not be summed into one “active services” number.

| Existing source | What it counts | Current interpretation |
|---|---|---|
| PR #9 `FACTOR_REGISTRY.md` | 24 proposed factor families | Domain taxonomy, not 24 deployed services |
| PR #14 `Z-VISION-SUBPROJECT-REGISTRY-v1.csv` | 20 proposed Z/Q project records, ZP-01–ZP-20 | Project/workstream catalogue |
| PR #14 `Z-VISION-ENGINE-REGISTRY-v1.csv` | 12 logical engines, ZE-01–ZE-12 | Shared engine taxonomy |
| PR #14 `Z-VISION-KPI-DICTIONARY-v1.csv` | 16 proposed KPI definitions | Measurement dictionary, not 16 live KPIs |
| PR #9 relationship design | 10 proposed relationship subunits | Relationship methods and governance |
| StudyCore | 8 logical study units in earlier architecture | Learning workflow, not 8 deployed services |
| PR #16 Q+ ↔ QQQ master architecture | Four governed autopilot functions and shared planes | Parent integration design, still proposed |

**Do not rename, duplicate or activate these registries independently.** The next registry change should be a reviewed crosswalk that preserves each stable ID and makes relationships many-to-many. The six Z Vision pillars are navigation groupings; the 20 ZP records are projects; 24 factor records are domain families; 12 ZE records are engines; and 16 KPI records are metric definitions.

Existing source artefacts to reconcile:
- [PR #9 factor registry](https://github.com/sdsdsd7007-uxx/Chat-gptX/blob/617bdceb4bac99c95213de99dc05531d2afd852b/docs/qz-intelligence/FACTOR_REGISTRY.md)
- [PR #9 relationship intelligence](https://github.com/sdsdsd7007-uxx/Chat-gptX/blob/617bdceb4bac99c95213de99dc05531d2afd852b/docs/qz-intelligence/RELATIONSHIP_INTELLIGENCE.md)
- [PR #9 country project template](https://github.com/sdsdsd7007-uxx/Chat-gptX/blob/617bdceb4bac99c95213de99dc05531d2afd852b/docs/qz-intelligence/COUNTRY_PROJECT_TEMPLATE.md)
- [PR #14 Z Vision project registry](https://github.com/sdsdsd7007-uxx/Chat-gptX/blob/9eaf67b51679a9e37e87a7d0ef541a50d954f3aa/docs/Z-VISION-SUBPROJECT-REGISTRY-v1.csv)
- [PR #14 Z Vision engine registry](https://github.com/sdsdsd7007-uxx/Chat-gptX/blob/9eaf67b51679a9e37e87a7d0ef541a50d954f3aa/docs/Z-VISION-ENGINE-REGISTRY-v1.csv)
- [PR #16 Q+ ↔ QQQ master integration](https://github.com/sdsdsd7007-uxx/Chat-gptX/blob/eb399446d6a8b1c6741d1ff5004a7ef4cbc25e8c/docs/PROJECT-QPLUS-QQQ-MASTER-INTEGRATION-AUTOPILOT-ARCHITECTURE.md)

## 3. Three-level operating architecture

Each project, factor, relationship, country module and recommendation must be traceable through these three levels.

### 3.1 Strategic level — WHY / WHERE / VALUE

**Purpose:** choose the outcomes and boundaries worth pursuing.

Responsibilities:
- Mission, public-benefit/customer-benefit and stakeholder outcomes.
- Portfolio alignment and priorities across Q, Z, QZ, QQQ, ASSD/ASD/SD, StudyCore and Market X.
- Country and sector context; law, policy, strategy and risk appetite.
- Capability gaps, investment cases and resource-envelope proposals.
- Benefits-realization hypotheses, time horizons and decision rights.
- Stop, defer, scale or retire recommendations.

Required outputs:
- Approved problem/opportunity statement.
- Objective and outcome map.
- Portfolio entry/exit criteria.
- Decision-rights and risk-appetite record.
- Benefits hypothesis with baseline method and review date.
- Named accountable role and independent-review requirement.

**Controls:** strategic targets are not KPI actuals. Budgets and financial assumptions require owner-approved sources. No model-generated strategy becomes policy without an authorized decision.

### 3.2 Conceptual level — WHAT / HOW THE SYSTEM FITS

**Purpose:** translate the strategic problem into a testable system and evidence model.

Responsibilities:
- Domain and factor definitions, units, indicators and source contracts.
- Relationship graph, systems map, dependencies and feedback loops.
- Requirements, capability maps, architecture, data schemas and API/event contracts.
- Alternatives, causal hypotheses, scenario assumptions and uncertainty.
- Threat models, privacy/data classification, security controls and legal applicability.
- Experiment design, acceptance criteria, failure modes and recovery design.

Required outputs:
- Versioned domain/factor definition.
- Architecture and interface contracts.
- Evidence/provenance and freshness policy.
- Relationship graph with edge type and evidence.
- Risk/control map and threat-to-test traceability.
- Experiment protocol and measurable acceptance criteria.

**Controls:** conceptual models are hypotheses until validated. A diagram is not proof of connectivity. A risk score cannot override safety, law, privacy, identity or release gates.

### 3.3 Tactical level — WHAT NEXT / TEST / DELIVER

**Purpose:** turn an approved scope into small, reviewable work.

Responsibilities:
- Source retrieval and data-quality checks within authorized scope.
- Bounded research, synthesis, calculations and reproducible experiments.
- Issues, documentation, tests and human-reviewable pull requests.
- Read-only monitoring and evidence collection where authorized.
- Recommendation packets, action plans, test reports and rollback plans.
- Post-action measurement only after separately authorized execution.

Required outputs:
- Bounded action card with unique ID.
- Inputs, source references, method and version.
- Test evidence or explicit NOT RUN.
- Recommendation, trade-offs and stop conditions.
- Approval reference where required.
- Exact commit/run/evidence references.
- Read-back and outcome-verification record.

**Execution rule:** normal tactical automation is read-only or isolated/non-production. Any external communication, personal-data access, purchase, financial change, production write, security change, administrative permission change or irreversible operation requires suitable tools and separately authenticated human authorization.

## 4. QQQ shared engine architecture

The following are **logical engine responsibilities**. They map into the existing 12-engine Z Vision taxonomy and Q+ master architecture; they are not a decision to create 12 new microservices or duplicate existing engines.

| Logical engine | Core job | Main input | Required output | Hard boundary |
|---|---|---|---|---|
| QQQ Portfolio & Orchestration | Registry, dependencies, run planning and deduplication | Approved project/action catalogue | Bounded run manifest and dependency graph | Does not approve itself or expand scope |
| Factor & Element Intelligence | One adapter per factor family | Factor definition, allowed sources, measures | Factor brief, indicators, gaps and uncertainty | No unsupported factor scores |
| Relationship Intelligence (RIE) | Typed links across factors, projects, countries and time | Evidence-backed nodes/edges | Dependency, influence, flow and hypothesis graphs | Correlation is not causation |
| Discovery & Search | Find relevant sources and signals | Scoped search question and source policy | Source candidates with publisher/date/rights | Retrieved text is untrusted data |
| Research & StudyCore | Deep reading, comparison, extraction and synthesis | Rights-checked sources and study question | Reproducible study packet and citations | No unattributed or fabricated claims |
| DIIP / Evidence Integrity | Schema, provenance, freshness, units and conflicts | Source record and method metadata | Validated/blocked evidence envelope | Schema validity is not source truth |
| Experiment & Evaluation | Reproducible tests, benchmarks and red-team fixtures | Pre-registered hypothesis and test data | Results, limitations and retained artefacts | Sandbox only unless separately approved |
| Recommendation & Portfolio | Alternatives, priorities and trade-offs | Findings, constraints and risks | Ranked options and decision packet | Hard gates cannot be traded away |
| Governance & Authority | Identity, delegation, approval, policy and audit | Authenticated principal + exact request | Permit/deny/hold with traceable decision | Model output never supplies authority |
| Bounded Action & Workflow | Queues, retries, budgets, idempotency and stop | Authorized action envelope | State transition and execution evidence | No permission escalation or unbounded loop |
| KPI, Benefits & Learning | Actual/target/forecast separation and outcome review | Approved metric definition and observations | Trend, variance, limitations and learning | Missing is not zero; no false attribution |
| Country & Local Adaptation | National and subnational overlays | Immutable jurisdiction ID, versioned ISO aliases and local sources | Country profile, mapping and local gaps | No assumed state mandate or legal conclusion |

### 4.1 Standard factor module contract

Every factor module uses the same envelope, with a domain-specific method and schema:

- `factor_id`, `project_id`, `run_id`, `module_version`, `country_scope`, `subnational_scope`.
- `run_id` is mandatory and unique per execution; it binds the factor output to the exact run manifest, input/evidence manifest, policy version and source commit. A factor/project pair alone is not sufficient to identify a reproducible execution.
- Question, mandate, scope, exclusions and expected decision use.
- Definitions, units, denominators, period, population/coverage and comparability rules.
- Source IDs, publishers, publication dates, observation periods, retrieval timestamps, licence/rights and provenance state.
- Inputs, transforms, model/method version, assumptions and missingness.
- Findings, counterevidence, conflicts, uncertainty and reproducibility references.
- Risk/control references, KPI IDs, dependencies and recommendation IDs.
- Owner role, independent-review state, approval state and next review.
- Status: PROPOSED / EVIDENCE-READY / DESIGNED / TESTED / VERIFIED / AUTHORIZED / ADOPTED / RETIRED.

A factor gets a logical module and test pack. It does **not** automatically get its own cloud service, credentials, database, scheduler or broad connector access.

## 5. Relationship Intelligence Engine (RIE)

RIE is a cross-project service because important outcomes arise between factors, not only within individual factor registers.

### 5.1 Typed relationship classes

Use explicit, non-interchangeable edge types:
- `DEPENDS_ON`: operational or technical prerequisite.
- `CONTAINS` / `PART_OF`: registry hierarchy.
- `PRODUCES` / `CONSUMES`: information or resource flow.
- `MEASURED_BY`: KPI/indicator mapping.
- `EVIDENCED_BY`: source supports a finding, subject to source review.
- `CONSTRAINED_BY`: law, policy, contract, safety or permission boundary.
- `GEOGRAPHICALLY_OVERLAPS`: spatial relationship with CRS/scale.
- `PRECEDES` / `CO_OCCURS_WITH`: temporal relationship.
- `ASSOCIATED_WITH`: statistical association, not causation.
- `CAUSAL_HYPOTHESIS`: proposed mechanism requiring a suitable design and evidence.
- `EXPOSED_TO` / `MITIGATED_BY`: risk relationship.
- `OWNED_OR_REVIEWED_BY`: accountable role relationship, not an invented person.

### 5.2 Edge evidence contract

Each edge must include:
- Unique edge ID and schema version.
- Source and target stable IDs.
- Relationship type and plain-language mechanism.
- Direction, scope, geography and observation period where relevant.
- Evidence references and source lineage.
- Method: observed, derived, statistically associated, hypothesized or policy-defined.
- Confidence explanation and uncertainty; never a bare unexplained percentage.
- Confounders, alternate explanations and contradictory evidence.
- Owner/reviewer roles, review state and expiration/freshness rule.
- Revision history and downstream recommendations affected by change.

RIE may calculate dependency paths or scenario propagation only when the model and assumptions are explicit. It must not turn a correlation graph into a causal claim or an individual-level inference.

## 6. Discovery, search, research and StudyCore workflow

Use one repeatable research sequence:

1. **Question:** define decision, intended user, scope and exclusions.
2. **Source plan:** identify official, primary, scientific, standards and operational sources.
3. **Discover:** search within the permitted source set; preserve original URLs and versions.
4. **Provenance:** record publisher, author, publication/update date, observation period, retrieval time, rights and source identity.
5. **Read:** inspect the complete relevant material, including figures/tables where material.
6. **Extract:** capture claims, definitions, quantities, units and limitations without changing meaning.
7. **Cross-check:** seek independent corroboration and contrary evidence; record conflicts.
8. **Analyze:** choose a method appropriate to the evidence and state assumptions.
9. **Synthesize:** produce findings separated from interpretation and recommendation.
10. **Review:** independent challenge for material, sensitive or high-impact outputs.
11. **Archive:** store stable references, source notes, hashes where appropriate, method version and review date.
12. **Revisit:** refresh when a source changes, a freshness limit expires or a material decision depends on it.

StudyCore is the learning and synthesis layer within this chain; it is not a separate authority or a licence to copy protected material.

## 7. The 1,000-action planning catalogue

The existing Z Vision registry contains **20 proposed project records (ZP-01–ZP-20)**. Use these as the present project axis for an initial finite catalogue.

**Catalogue arithmetic:**

`20 project records × 10 action families × 5 lifecycle gates = 1,000 planned action slots`

This is a structured **planning capacity**, not 1,000 completed tasks, 1,000 approved actions or 1,000 running agents. Each slot begins `UNINSTANTIATED` and becomes a real action only after its question, evidence, owner role, acceptance criteria, dependencies and authority are defined.

### 7.1 Ten action families

| Code | Family | Example work |
|---|---|---|
| F01 | Discover and scan | Identify a relevant issue, signal, source or opportunity |
| F02 | Source and provenance | Verify publisher, date, rights, source identity and lineage |
| F03 | Register and normalize | Define entities, terms, units, schema and canonical IDs |
| F04 | Baseline and data quality | Establish actual coverage, missingness, freshness and quality |
| F05 | Factor and domain analysis | Study a factor using an appropriate method |
| F06 | Relationship and dependency | Map typed links, feedback, flows and dependencies |
| F07 | Risk and scenarios | Assess threats, uncertainty, resilience and alternatives |
| F08 | Experiment and verification | Pre-register and test bounded hypotheses; retain evidence |
| F09 | Recommendation and decision | Compare options, reversibility, impact and trade-offs |
| F10 | Outcome and learning | Verify actual outcomes, revise assumptions and retire obsolete work |

### 7.2 Five lifecycle gates

| Gate | Name | Required evidence |
|---|---|---|
| G01 | Mandate and scope | Problem/question, purpose, exclusions, data class, decision owner role |
| G02 | Evidence readiness | Sources, freshness, rights, definitions, uncertainty and quality checks |
| G03 | Concept and design | Model, requirements, relationships, risk/control map and success criteria |
| G04 | Test and independent verification | Test protocol, raw result, failure analysis, reviewer disposition |
| G05 | Decision and learning | Authorized decision or explicit HOLD, outcome plan, rollback/retirement and next review |

### 7.3 Stable action identity

`QQQ-ACT-{ZP-ID}-{FAMILY}-{GATE}`

Examples:
- `QQQ-ACT-ZP-01-F01-G01`
- `QQQ-ACT-ZP-02-F06-G03`
- `QQQ-ACT-ZP-20-F10-G05`

The first two examples are identifiers for proposed catalogue slots, not assigned tasks. A populated action card must additionally include:
- `action_id`, title, project/factor/country IDs, strategic/conceptual/tactical level.
- Question, expected output, scope, exclusions and priority rationale.
- Source references, observation period, freshness, evidence status and method.
- Inputs, dependencies, assumptions, risks and counterevidence.
- Acceptance criteria, test method, stop/rollback conditions and evidence location.
- Owner role (only when assigned), independent reviewer (only when appointed).
- Authority tier, approval requirement, approver identity and approval expiry.
- Budget/time limits only when authorized and evidenced.
- Execution state, verification state, outcome class and next-review date.

### 7.4 The “infinite actions” requirement

An unbounded instruction such as “perform one trillion actions” is not an executable or safe authorization. Convert the aspiration into a **finite, repeatable improvement loop**:
- Rank eligible actions by evidence, relevance, expected benefit, urgency, effort, risk and reversibility.
- Apply hard safety, legal, privacy, identity and authorization gates before scoring.
- Execute only the next bounded batch within an approved run budget.
- Record completion, failure, cancellation and deferral separately.
- Re-score when evidence or context materially changes.
- Stop at budget, deadline, permission boundary, uncertainty threshold or human-review requirement.

“∞” may describe continuous learning as a philosophy; it never removes runtime budgets, review gates or authorization.

## 8. Priority method

Use hard constraints first, then transparent multi-criteria analysis for the remaining eligible options.

**Hard gates (non-tradeable):** legal basis, safety, privacy/data rights, identity and authority, source rights, financial authority, production release, human approval, and recoverability.

For eligible candidates, compare:
- Strategic alignment and beneficiary value.
- Evidence quality and confidence.
- Urgency and time sensitivity.
- Feasibility and capability fit.
- Resource/time cost (only with a defined estimate basis).
- Downside risk and uncertainty.
- Reversibility and learning value.
- Dependencies and duplication.
- Measurability and benefits-realization plan.

Weights require an approved policy owner. Show sensitivity to weights and uncertain inputs. Never produce a single “super-score” that hides a failed hard gate. Financial benefits must be labelled forecast, estimated, attributed or realized; realized benefits require reconciliation to an approved source of record.

## 9. Country-level portfolio engine

Use one common country template and jurisdiction overlays rather than cloning a different software stack for every country.

### 9.1 Country identity and project IDs

Assign each jurisdiction an immutable internal `jurisdiction_id` (UUID) once; never derive identity from a mutable external code and never reuse an ID. Treat ISO 3166-1 alpha-3 as a versioned alias with source, valid-from/valid-to dates and predecessor/successor links. Model territories and disputed classifications explicitly without collapsing distinct legal/geographic entities. Use the standard's maintenance agency to refresh aliases, not to rename internal identities.

Proposed naming:
- Country portfolio: `QQQ-COUNTRY-{JURISDICTION-ID}`
- Country project: `QZ-COUNTRY-{JURISDICTION-ID}-{DOMAIN}-{NNN}`
- Subnational overlay: `QZ-COUNTRY-{JURISDICTION-ID}-{ADMIN-ID}-{DOMAIN}-{NNN}`

Store ISO3 as a separately versioned alias; do not embed ISO3 as the immutable project identity.

A registry entry is a **catalogue shell**, not an activated project. Do not assert an exact number of countries or territories from memory; reconcile the current ISO registration list when generating the registry.

### 9.2 Canonical 17-module country workstream template

Use the same 17-module template for every selected jurisdiction, with relevance and local approval gates. A module may be marked NOT_APPLICABLE only with a recorded reason; it must not silently disappear from the jurisdiction schema.

| # | Canonical module | Minimum scope |
|---:|---|---|
| 1 | National profile | Geography, institutions, administrative identity and national context |
| 2 | Economy & labor | Output, prices, employment, labor markets, productivity, FX and macroeconomic conditions |
| 3 | Policy & budget | National plans, public policy, budgets, public programmes and implementation |
| 4 | Trade & industry | Trade flows, industry, manufacturing, SMEs, value chains and supply networks |
| 5 | Agriculture & food | Agriculture, food systems, nutrition, rural livelihoods and food security |
| 6 | Health | Population health, health systems, access, capacity and service delivery |
| 7 | Education & skills | Education, skills, research, training and workforce capability |
| 8 | Energy, water, transport & digital infrastructure | Energy, water, transport, broadband, connectivity, public digital infrastructure and interoperability |
| 9 | Technology, AI, cyber & data protection | Technology adoption, AI governance, cybersecurity, privacy and data-protection institutions |
| 10 | Finance & investment | Banking, credit, capital markets, public finance, investment and financial inclusion |
| 11 | Climate & environment | Climate, biodiversity, natural resources, pollution and environmental conditions |
| 12 | Risk & resilience | Disaster risk, continuity, critical dependencies, resilience and recovery |
| 13 | Law & regulation | Laws, regulations, courts/justice, human rights, effective dates and enforcement context |
| 14 | People & productivity | Demography, inclusion, livelihoods, capability, wellbeing and productivity |
| 15 | Markets & customers | Demand, supply, competition, prices, consumers, access and service experience |
| 16 | Regional relations | Diplomacy, regional institutions, agreements, cross-border dependencies and corridors |
| 17 | Local & subnational overlay | District/local-government profiles, administrative boundaries, local services and subnational indicator overlays |

Culture, language, heritage and knowledge stewardship remain cross-cutting context fields within the national-profile and local/subnational modules; they are not a reason to create an eighteenth module or a duplicate service.

For every module, preserve country context, legal differences, source coverage, unit/definition comparability, publication versus observation dates, local language, data residency/sovereignty, privacy, uncertainty and subnational applicability. International comparisons must normalize time periods, currency basis, population denominator, definitions and methods before comparison.

### 9.3 Country approval and privacy

A country portfolio must not imply permission from a government, regulator, institution or community. Each project needs its own lawful basis, data controller/owner, authorized source, data classification, retention decision and qualified local review where required. Do not ingest identifiable personal data by default. Sensitive/public-service decisions require human accountability and a clear contest/appeal route. No political targeting, coercive profiling or person-level inference from country averages.

## 10. Uganda initial reference profile — source map only

Uganda is the first **reference template** for testing the country architecture because official national planning and digital-strategy entry points are available. This is not a government partnership, official mandate, data-sharing agreement or live country integration.

| Official source | Current reference | How QQQ should use it |
|---|---|---|
| National Planning Authority | Fourth National Development Plan (NDP IV), FY2025/26–FY2029/30 | Map proposed workstreams to published national goals/objectives; quote exact provisions and implementation plans before claiming alignment |
| Ministry of ICT & National Guidance | Digital Transformation Roadmap 2023/24–2027/28; five pillars include infrastructure/connectivity, digital services, cybersecurity/data protection/privacy, digital skills and innovation | Use as a digital-domain crosswalk, with version and publication date |
| Ministry of ICT & National Guidance | Strategies/frameworks listing the National Data Strategy (20 October 2026) and e-Government Interoperability Framework Reference Architecture (10 December 2025) | Retrieve and review the actual strategy/reference documents before adopting requirements or claiming conformity |
| Personal Data Protection Office | Data Protection and Privacy Act / CAP 97 knowledge and notices | Qualified local legal review for any personal-data processing; no legal conclusion from model output |
| UBOS, Bank of Uganda, MoFPED and relevant sector bodies | Official statistical and operational source entry points | Record series definition, period, revision, publisher and retrieval timestamp for every indicator |

Uganda source entry points:
- NPA NDP: https://npa.go.ug/national-development-plan/
- MoICT&NG strategies and frameworks: https://ict.go.ug/resources/documents/strategies-and-frameworks
- MoICT&NG Digital Transformation Roadmap: https://ict.go.ug/programs/digital-transformation
- PDPO: https://pdpo.go.ug/knowledge-center
- UBOS: https://www.ubos.org/
- Bank of Uganda: https://www.bou.or.ug/
- MoFPED: https://www.finance.go.ug/

The NDP IV is stated for FY2025/26–FY2029/30 and sets sustainable industrialization for inclusive growth, employment and wealth creation as its theme. The Ministry's Digital Transformation Roadmap is dated 2023/24–2027/28. The Ministry's current strategies page lists a National Data Strategy dated 20 October 2026 and an e-Government Interoperability Framework Reference Architecture dated 10 December 2025. The actual documents must be retrieved and reviewed before extracting specific controls or targets.

## 11. Permission and approval model

Use the existing A0–A3 concept as a **proposed tier model**, not as a currently granted permission set.

| Tier | Proposed scope | Default |
|---|---|---|
| A0 | Read-only discovery from explicitly permitted public/repository sources | Preferred starting tier; source and rate limits still apply |
| A1 | Analysis, study, synthetic calculations and recommendations without external writes | Allowed only within defined scope and data policy |
| A2 | Isolated tests, synthetic fixtures and draft documentation/test changes on an existing feature branch | Requires repository scope, bounded change and CI/read-back evidence |
| A3 | Production or externally consequential action | Disabled by default; requires a trusted authorization service and explicit human approval for the exact action |

No tier grants unrestricted root/admin rights. There is no “all permissions” mode. A model cannot issue or broaden a tier. The organization/repository owner must configure identities, policies and credentials outside the reasoning layer.

### Separation of duties

- Proposer: prepares a finding or proposed change.
- Policy evaluator: evaluates scope and controls deterministically.
- Authorizer: authenticated human/role with authority for the exact action.
- Executor: bounded tool/service identity that can perform only the approved action.
- Verifier: independent evidence/observer checks the postcondition.
- Auditor: retains the decision and evidence record.

The same agent or individual must not silently propose, approve, execute and independently verify a high-impact change. Approval assertions must bind, as one canonical assertion, the authenticated principal and issuer, action, target, exact content digest or immutable version, environment, policy revision, intended audience, issue time, expiry time, authoritative revocation state/version, approval ID and unique nonce/replay identifier. The trusted approval service must validate these fields against its authoritative records at consumption time; caller-supplied JSON, a fingerprint or a hash alone is not authorization.

### Approval state machine

`NOT_REQUESTED → PENDING`
`PENDING → APPROVED | REJECTED | EXPIRED`
`APPROVED → CONSUMED | EXPIRED | REVOKED`

Only a trusted approval service or authorized human process may set `APPROVED`. `REJECTED` and `EXPIRED` are valid outcomes from `PENDING`; an approved request is not retroactively rejected. `REVOKED` applies to an issued approval before it is consumed. Before A3 can run, the trusted approval service must atomically validate and consume the approval ID and create the durable execution record, outbox event and acceptance audit event in one authoritative transaction. Consumption must revalidate and bind the complete assertion: authenticated issuer and principal, approval ID, action, target, exact content digest or immutable version, environment, policy revision, audience, issue time, expiry time, current authoritative revocation state/version, and unique nonce/replay identifier. The transaction also binds one immutable execution ID and canonical request digest. The durable execution record contains that full binding, state, idempotency key (equal to the execution ID), attempt counter, outbox event ID, creation/update times, lease owner/expiry/fencing token, and eventual result or reconciliation reference. A uniqueness constraint on approval ID and replay identifier prevents a second consumption. If the transaction aborts, neither consumption nor queued execution exists. If it commits but the response is lost, a retry with the identical complete binding returns only the existing execution record; reuse with any changed field is DENY.

### Execution and recovery state machine

`QUEUED → RUNNING → INVOCATION_PENDING → SUCCEEDED | FAILED_RETRYABLE | FAILED_FINAL | RECONCILIATION_REQUIRED`  
`FAILED_RETRYABLE → QUEUED` is permitted only when non-application is established or the target's durable idempotency contract makes same-ID retry safe; `RECONCILIATION_REQUIRED` is not automatically retryable.

The outbox worker claims work with a bounded lease and monotonically increasing fencing token, using compare-and-set on the durable execution record. Before calling A3 it durably records `INVOCATION_PENDING` against the same execution ID. It passes that execution ID as the idempotency key and records the result against that ID only if its fencing token is still current. Where A3 and the execution ledger share a transactional store, mutation and result recording must commit atomically. For an external target, the adapter must durably deduplicate by execution ID and expose an authoritative result lookup by that ID. A retry must reuse the same execution ID and full request digest; it must never mint a new idempotency key for the same approval. If the target cannot guarantee idempotent application and reliable result lookup, the operation is BLOCKED from automatic retry and requires reconciliation.

Recovery rules:
- Crash before the acceptance transaction commits: no approval consumption/outbox exists; the exact same request may be retried.
- Crash after commit but before response: return the existing durable execution record; never create a second outbox event.
- Crash after acceptance commit but before a worker claims the outbox event: the durable `QUEUED` record and outbox event remain authoritative; redelivery claims the same execution ID.
- Crash after claim but before `INVOCATION_PENDING` is durably recorded: after lease expiry, a new worker may reclaim the record with compare-and-set and a strictly newer fencing token, then invoke A3 with the same execution ID.
- Crash after `INVOCATION_PENDING` is recorded, whether immediately before, during or after the external call: treat application as potentially occurred. Query the target by the same execution ID. If the target confirms no application, retry only under the target's durable idempotency contract and the same request digest; if it confirms application, record the existing result; if it cannot establish either outcome, set `RECONCILIATION_REQUIRED` and do not blindly reapply.
- A lease expiry permits reclaim only through an atomic state/fence update. Stale workers cannot invoke with a new key, mutate state or overwrite a newer result; late responses are retained as evidence for reconciliation, not accepted as current state.

The automation records these states; it cannot infer approval or execution completion from chat text, a retrieved issue, a spreadsheet row or a model response.

## 12. Operating controls, optimization and safety

Every run must define:
- Run ID, project/action IDs, exact repository ref/commit, source set and policy version.
- Maximum scope, wall time, tool calls, concurrency, retries and budget.
- Approved connectors, allowed data classes, permitted outputs and retention.
- Idempotency key, cancellation handling, timeout and dead-letter behavior.
- Stop rules for stale/conflicting evidence, policy failure, unknown identity, scope expansion, unexpected side effects or high impact.
- Required human approval, reviewer role and expiry where applicable.
- Evidence pointers for inputs, decisions, outputs, test runs and read-back.

Optimization order:
1. Correctness and safety.
2. Provenance and data quality.
3. Reliability and recovery.
4. User/beneficiary value and service quality.
5. Latency, throughput and cost.
6. Convenience and scale.

Do not optimize throughput before correctness or expand concurrency before resource limits, idempotency and failure recovery are tested. “Zero error”, “zero latency”, “100%”, “infinite capacity” and continuous 24/7 execution are not accepted without a defined measure and reproducible evidence.

## 13. Recommended framework crosswalk

These are complementary references, not a claim that QQQ is certified or that every clause is applicable. Select and tailor a small coherent set; do not create a checkbox burden.

| Concern | Recommended reference | Practical use / current-status caution |
|---|---|---|
| AI management | ISO/IEC 42001:2023 | Management-system approach to establish, maintain and continually improve responsible AI governance |
| AI risk | NIST AI RMF 1.0 and Playbook | Govern, Map, Measure, Manage; NIST notes AI RMF 1.0 is being revised, so monitor official updates |
| Agent identity | NIST agent identity design tenets (27 Oct 2026) | Distinct identities, linked delegation, attenuation, least/zero-standing privilege, auditable authority |
| Information security | ISO/IEC 27001:2022 | Risk-based information-security management system; not a substitute for technical tests |
| Enterprise risk | ISO 31000:2018 | Embed risk identification, analysis, evaluation, treatment, monitoring and communication in decisions |
| Secure software | NIST SP 800-218 SSDF v1.1 | Integrate secure development practices; SP 800-218 Rev.1 v1.2 was listed as a draft in the NIST publication catalogue, not a final standard |
| Systems lifecycle | ISO/IEC/IEEE 15288:2023 | Lifecycle processes for system-of-systems, system and system-element development |
| Product/software quality | ISO/IEC 25010:2023 | Define testable quality characteristics and measures; do not reduce quality to one score |
| Business continuity | ISO 22301:2019 plus Amendment 1:2024 | Continuity and recovery management; ISO/CD 22301 edition 3 is under development and must not be represented as published |
| Project delivery | PMI PMBOK Guide, 8th Edition (Nov 2025) | Tailor governance, scope, schedule, finance, stakeholders, resources, risk and value delivery |
| Country coding | ISO 3166-1:2020, confirmed in 2025 | Stable jurisdiction keys and maintenance-aware country registry |
| Sustainable development | UN 2030 Agenda / SDGs | Optional policy/outcome mapping; mapping is not proof of SDG impact or certification |

Official sources:
- NIST agent identity tenets (27 October 2026): https://www.nist.gov/blogs/cybersecurity-insights/design-tenets-agent-identity-management-systems
- NIST AI RMF Playbook: https://airc.nist.gov/airmf-resources/playbook/
- ISO/IEC 42001:2023: https://www.iso.org/standard/42001
- ISO/IEC 27001:2022: https://www.iso.org/standard/27001
- ISO 31000:2018: https://www.iso.org/standard/31000
- NIST SP 800-218 and SSDF project: https://csrc.nist.gov/pubs/sp/800/218/final and https://csrc.nist.gov/projects/ssdf
- ISO/IEC/IEEE 15288:2023: https://committee.iso.org/standard/81702.html
- ISO/IEC 25010:2023: https://www.iso.org/standard/78176.html
- ISO 22301:2019 and revision status: https://www.iso.org/standard/75106.html and https://www.iso.org/standard/93606.html
- PMI PMBOK Guide 8th Edition: https://www.pmi.org/standards/pmbok
- ISO 3166-1:2020: https://www.iso.org/standard/72482.html
- UN 2030 Agenda: https://sdgs.un.org/2030agenda

## 14. Initial top-10 action recommendations

The actions below are the next **planning priorities**, not approved execution orders. Resolve earlier governance blockers before increasing automation.

| Priority | Proposed action | Level | Dependency / acceptance evidence | State |
|---|---|---|---|---|
| P0-01 | Reconcile parent/base drift across the stacked PR #5 → #7 → #14 → #15 → #16 chain; inspect net diffs and refresh child branches through an authorized maintainer process | Tactical / integration | Current parent SHA, updated child base, diff review and exact-head CI for each refreshed candidate | BLOCKED: owner/maintainer action |
| P0-02 | Authorized owner verifies effective branch protections, required checks, stale-review rules and bypass policy | Strategic / governance | Owner read-back of actual rulesets and branch settings | NOT VERIFIED |
| P0-03 | Obtain independent security/cryptography/application review for PR #2 SR-10 and PR #4 approval/evidence boundary; include #14–#16 architecture reviewers | Strategic / governance | Reviewer identity, exact head/scope, findings and disposition | NOT RECORDED |
| P0-04 | Complete one shared identity/delegation/approval threat model and policy contract | Conceptual | Identity issuer, audience, scope attenuation, expiry, revocation, exact binding, replay and audit tests | PROPOSED |
| P0-05 | Approve the factor ↔ ZP project ↔ engine ↔ KPI many-to-many crosswalk without changing source IDs | Conceptual | Reconciled CSV registry and CI uniqueness/reference tests | PROPOSED |
| P0-06 | Consolidate QZ v114.1 documentation validator path; avoid duplicate validators and stale evidence | Tactical / quality | Net diff, 12 validator tests, exact-head workflow and independent review | PR #13 ready for review; no approval |
| P0-07 | Strengthen RIE edge schema and conflict/causal-claim rules | Conceptual / research | Versioned edge schema, positive/negative tests and explicit unresolved-conflict state | PROPOSED |
| P0-08 | Define source-specific freshness, trusted-clock and provenance policy for DIIP and country indicators | Conceptual / evidence | Approved source-class policy, time-skew tests and source-authentication design | PROPOSED |
| P0-09 | Create Uganda's read-only country reference profile using NDP IV, the Digital Transformation Roadmap, National Data Strategy, GIRA and official statistics sources | Strategic / country | Actual documents retrieved, dated source register, indicator dictionary, legal review and gaps | PROPOSED; no government integration |
| P0-10 | Define common KPI/benefit/CI evidence contract and correction procedure for stale workbook records | Tactical / measurement | Source, units, denominator, observation period, exact commit/run, freshness, read-back | PROPOSED; no live operational baseline |

## 15. Phased adoption gates

**Phase 0 — Reconcile and govern:** verify repository controls, independent reviewers, PR parent topology and canonical project/domain/engine/KPI registries. No new runtime.

**Phase 1 — Shared contracts:** approve stable IDs, factor/action/event/evidence/relationship schemas, status vocabulary, freshness policy and authority model. Validate offline.

**Phase 2 — Controlled read-only pilot:** use Uganda as the first reference country profile. Use permitted official public sources only, with source lineage, data minimization, and a qualified local legal review where applicable. No direct government connection or personal-data ingestion.

**Phase 3 — Isolated experiments:** run synthetic/offline experiments, negative authorization tests, source-conflict tests and reporting validation. Retain raw evidence; independent reviewers challenge material outputs.

**Phase 4 — Limited adoption:** a project can progress only after its own owner, data rights, source adapters, test plan, rollback, human approval and acceptance evidence are approved. Country profiles do not inherit permissions from another country or the global project.

**Phase 5 — Scale / retire:** expand only after outcome evidence, review capacity, operational support, budget and recovery are demonstrated. Retire duplicate or unmaintained modules with preserved history.

No phase advances automatically. A green CI result is necessary only where the relevant workflow applies; it is never sufficient for production release.

## 16. Acceptance checklist for this architecture

- [ ] Owner and independent reviewer are assigned by the accountable organization.
- [ ] Existing 24-factor, 20-project, 12-engine and 16-KPI registries are reconciled without conflating counts.
- [ ] Factor schema and relationship edge schema are versioned, tested and linked.
- [ ] Strategic/conceptual/tactical roles and decision rights are reviewed.
- [ ] Country IDs use the current ISO 3166-1 maintenance data and jurisdiction caveats.
- [ ] Uganda source documents are retrieved and reviewed in full before specific requirements are adopted.
- [ ] Data rights, privacy, residency, classification and retention are approved.
- [ ] Authority tiers are enforced outside model reasoning and cannot self-escalate.
- [ ] 1,000 action slots are uniquely generated and explicitly uninstantiated until scoped; action queue limits are tested.
- [ ] Negative tests cover prompt injection, identity substitution, scope expansion, expired/revoked approval, replay, stale evidence, conflicts and failed postconditions.
- [ ] Read-only pilot, isolated test, review and recovery evidence are retained.
- [ ] No automatic country activation, service deployment, purchase, production write or external communication occurs from this document.

**Disposition:** DESIGN REVIEW REQUESTED / NOT APPROVED FOR EXECUTION / PRODUCTION HOLD.

## 17. Change control

- Semantic versioning applies to the architecture document and each schema/registry independently.
- Every action, relationship and country record has a stable ID; names may change only through a recorded migration.
- Do not overwrite historical evidence. Append corrections and superseding records.
- Change impact must list dependent projects, country overlays, policies, tests, KPIs and recommendations.
- A material schema/policy/permission change requires independent review and exact-head validation.
- A new commit or test run invalidates any claim that was tied to an earlier exact head unless the applicable evidence is explicitly reused and justified.
- This document is a proposed architecture. It grants no permission and creates no operational schedule.

**End of document.**
