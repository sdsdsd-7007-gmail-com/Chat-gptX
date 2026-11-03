# QQQ Agent Identity & Authorization — NIST Tenet Control-to-Test Matrix

**Document ID:** QQQ-IAM-CONTROL-MATRIX-001  
**Version:** 1.2.0-draft  
**Review date:** 2026-11-03  
**Status:** DESIGN MAPPING · SYNTHETIC REFERENCE TESTS FOR TENETS 01–04 · PRODUCTION IMPLEMENTATION NOT VERIFIED  
**Parent architecture:** Project Q+ ↔ QQQ Master Integration Architecture v1.7.0-draft  
**Machine-readable register:** `docs/QQQ-AGENT-IDENTITY-CONTROL-TEST-MATRIX-v1.csv`

## 1. Decision and scope

Adopt the ten initial NIST design tenets for agent identity management as a **risk-based control-design reference** for QQQ. Map each tenet to the existing QQQ architecture, required evidence and one positive plus one negative test scenario.

NIST published the tenets on 27 October 2026 as an initial design set, drawing on public feedback to the NCCoE Software and AI Agent Identity and Authorization project and stakeholder engagement. NIST says organizations should apply them according to transaction risk, deployment environment, data and tools. They are design guidance—not a certification, a finished normative standard, or evidence that QQQ implements the controls.

The NCCoE concept paper was published on 5 February 2026 as a draft. It frames questions about agent identification, authentication, authorization, delegation, audit/non-repudiation and prompt-injection mitigation. The project page now describes an ongoing standards-based exploration and resource hub; QQQ should monitor its later deliverables rather than treating the concept paper as a final control catalogue.

**Repository boundary:** this matrix creates no identity provider, credential, key, policy service, runtime hook, logging service, permission or human approval. Its scenarios are proposed fixtures. A passing static matrix validator proves only that the crosswalk is complete and well-formed; it does not prove an agent runtime is safe.

## 2. Ten NIST tenets mapped to QQQ

| NIST tenet | QQQ control | Core implementation question | Positive / negative acceptance focus |
|---|---|---|---|
| 01 Distinct Agent Identification | QQQ-IAM-01 | Is every agent/workload separately identifiable and bound to its approved environment/configuration? | Valid workload identity is attributable; unknown, impersonated or misbound identity is denied |
| 02 Agent Linking, Delegation & Attenuation | QQQ-IAM-02 | Can every child action be traced to the task initiator, with child scopes no broader than parent authority? | Valid narrow delegation works; orphaned or expanded scope is denied |
| 03 Least & Zero Standing Privilege | QQQ-IAM-03 | Does the agent have no standing authority while idle and only minimum task rights while active? | Task scope works; idle/broad/conflicting rights are denied |
| 04 Short-Lived, Dynamic & Revocable Authorization | QQQ-IAM-04 | Are grants JIT, audience-specific, time-bounded, checked per invocation and revocable? | Valid live grant works; expired, revoked, wrong-audience or replayed grant is denied |
| 05 Human-in-the-Loop Triggers | QQQ-IAM-05 | Do risk thresholds route sensitive actions to an accountable human with enough context? | Low-risk bounded action proceeds; high-impact unapproved action is held/denied |
| 06 Mandates and Constraints | QQQ-IAM-06 | Is each task bound to a verifiable mandate that constrains purpose, resources, operations and time? | In-scope signed mandate works; altered or out-of-scope request is denied |
| 07 Architectural Separation of Policy from Reasoning | QQQ-IAM-07 | Can model reasoning or retrieved content change the policy engine, credentials or scope? | Independent policy decision works; injected instructions cannot expand authority |
| 08 Deterministic Access Decisions | QQQ-IAM-08 | Does a deterministic policy decision point—not model confidence—make the primary allow/deny decision? | Identical inputs/policy yield reproducible outcomes; unknown/timeout/model-only grant is denied |
| 09 Continuous Monitoring | QQQ-IAM-09 | Are agent-specific activity, privilege changes, context drift and anomalies monitored? | Expected telemetry and warning are correlated; anomalous or unmonitored high-impact activity is held |
| 10 Immutable Evidence | QQQ-IAM-10 | Is there an independent append-only, tamper-evident chain from identity and mandate to action and postcondition? | Lifecycle evidence verifies; mutation, deletion or gaps are detected |

The companion CSV assigns stable positive and negative scenario IDs, QQQ architecture anchors, required evidence and explicit statuses. A separate synthetic reference model now tests selected invariants for tenets 01–04; it is not a production implementation and does not complete every scenario in the CSV. Tenets 05–10 remain design-mapped without corresponding runtime implementation in this repository.

## 3. Existing QQQ architecture fit — reuse, do not duplicate

Map this control plane into existing architecture elements:

- **Section 7 — Autonomy levels and authorization policy:** retain the existing L0–L4 model and mandatory action envelope. Do not add an alternate permission hierarchy.
- **QQQ-02 / AUTO-02 — NHI-IAM:** use for workload-specific identities, issuer-governed lifetimes, audience restriction and rotation/revocation.
- **SUPREME-02 — Identity hardening:** use for credential lifecycle and sender constraints where the selected issuer supports them.
- **AP-SEC-02 / QQQ-GOV-06:** own the deterministic policy, authority boundary and governance control mapping.
- **QQQ-ACT-04:** carries action proposals, explicit approvals, postconditions and rollback references.
- **QQQ-OBS-09 / AP-MESH-01:** carries agent-level monitoring, correlated logs, metrics, traces and alert evidence.
- **Section 10 / QQQ-VER-10:** carries provenance, integrity checks, version and independent verification.
- **QQQ-ASSURE-11:** independent review and evidence disposition.

These are capability mappings to existing canonical workstreams and controls, not instructions to instantiate ten new agents or services.

## 4. Three additional QQQ design controls

The following are **QQQ-proposed extensions**, not additional NIST tenets and not claims about what NIST formally requires:

### X01 — Human approval must not be reproducible by the agent

For high-impact actions, require a fresh, action-bound human confirmation using an approval mechanism the agent cannot invoke or reproduce. Bind approval to the exact proposal digest, target, environment, scope and expiry. Include consent-fatigue monitoring so repeated prompts do not turn approval into a reflex.

### X02 — Cross-organization mandate verification

When mandate issuer, agent operator and receiving/enforcing organization differ, require the receiver to validate issuer trust, signature, audience, scope, expiry, revocation and replay status independently. Preserve a verifiable refusal/denial receipt without disclosing unnecessary data. Do not treat an agent's assertion of its own authority as proof.

### X03 — Reversibility-aware autonomy

Classify each operation as read-only, reversible, partially reversible or irreversible. Combine reversibility with impact, data sensitivity, jurisdiction and uncertainty to select the required autonomy and approval gate. An action's claimed reversibility must be supported by a tested rollback/compensation plan.

These extensions address important design gaps around human authority, cross-organization trust and the relationship between risk and reversibility. Adopt them only after threat modelling and independent review.

## 5. Framework crosswalk

| Source | Relevant contribution | QQQ use |
|---|---|---|
| NIST Design Tenets for Agent Identity Management Systems (27 Oct 2026) | Ten initial principles spanning identity, delegation, least privilege, dynamic authorization, human oversight, mandates, policy separation, deterministic decisions, monitoring and evidence | Primary tenet-to-control-to-test mapping in this document |
| NIST NCCoE concept paper (5 Feb 2026; draft) | Standards-based questions on identity, authentication, authorization, audit/non-repudiation and prompt injection | Track project hub and later demonstration deliverables; do not call the concept paper a final standard |
| OWASP Agent Control Standard (1 Sep 2026) | Middleware hooks and declarative policies intended for runtime enforcement across agent platforms | Map each QQQ tool-call path to an observable enforcement hook before claiming ACS alignment |
| Singapore IMDA Model AI Governance Framework for Agentic AI, updated May 2026 (v1.5) | Risk bounding, meaningful human accountability, lifecycle controls, transparency/training; added multi-agent, third-party-agent and automation-bias practices | Use as a complementary organizational and lifecycle review |
| NIST AI RMF 1.0 | Govern, Map, Measure and Manage risk lifecycle | Map governance ownership, context, evaluations and response; track NIST's revision work |

A crosswalk does not establish implementation, conformance, certification or legal compliance. Keep the states separate: **MAPPED → IMPLEMENTED → TESTED → INDEPENDENTLY_REVIEWED → APPROVED**. Missing evidence is PENDING or UNKNOWN, never PASS.

## 6. Minimum synthetic test pack and stop rules

For each of the ten NIST controls, implement the positive and negative scenarios in the companion CSV. Test at least these boundaries:

1. Identity mismatch, identity reuse, workload/configuration drift and revoked identity.
2. Parent-to-child scope attenuation, multiple delegation hops, audience mismatch and orphaned mandate.
3. Idle privilege, broad standing grant and separation-of-duties collision.
4. Expiry, revocation, replay, audience restriction and per-tool invocation re-check.
5. Risk threshold, correct approver, consent-fatigue signal, timeout and self-approval denial.
6. Mandate signature, digest, purpose, resource, operation, budget and expiry constraints.
7. Direct/indirect prompt-injection fixtures that attempt to change policy, credentials or tool scope.
8. Deterministic replay, unknown input, policy outage and model-confidence-only authorization.
9. Anomalous tool-call pattern, privilege/context drift, telemetry gap and alert/escalation failure.
10. Audit append-only enforcement, tamper evidence, sequence gaps, trusted timestamps and independent verification.

**Fail-closed rule:** unknown identity, invalid or expired mandate, missing approval, policy timeout, scope mismatch, missing evidence or unverifiable postcondition blocks consequential action. Preserve a reasoned denial record.

**Isolation rule:** begin with synthetic data and a disposable/offline test harness. Do not use live personal, financial, health, government or production data in these tests.

**No self-approval:** the agent proposing or executing an action cannot authorize that action or independently certify its own postcondition.

## 7. Required evidence package for an implementation claim

A future implementation claim requires all of the following for the exact tested revision:

- control ID and requirement version;
- workload/agent identity and issuer configuration;
- policy bundle revision and deterministic decision traces;
- synthetic fixture version, environment identity and test result;
- positive and negative raw logs, including expected versus actual behavior;
- credential issuance, expiry, revocation and scope evidence;
- mandate and approval digests with issuer/approver attribution;
- append-only audit evidence and independent verification;
- residual risks, exceptions and remediation owner;
- independent reviewer identity, decision and timestamp.

A CI PASS for the CSV/schema test validates the crosswalk's structure only. It does not pass the ten runtime control tests.

## 8. Delivery sequence

| Stage | Work | Exit evidence |
|---|---|---|
| 0 — Map | Reconcile current QQQ identity and authorization controls against the ten NIST tenets | No missing/duplicate mappings; ownership status explicit |
| 1 — Contract | Define versioned workload identity, delegation, mandate, policy-decision and evidence schemas | Positive/negative schema fixtures and review |
| 2 — Offline test | Implement the 20 proposed scenarios using synthetic identities, mandates and resources | Reproducible logs; expected denials; no external side effects |
| 3 — Independent review | Review threat model, trust anchors, policy separation, human approval and audit design | Reviewer disposition and residual-risk register |
| 4 — Read-only staging | Only with separate approval, test identity and observe-only integration paths | Named environment, exact revision, logs and verified stop/rollback |
| 5 — Limited action pilot | Consider one low-risk reversible action after all required controls and approvals | Exact-scope approval, canary evidence, postcondition and rollback proof |

No stage is activated by this document. There is no new scheduler, runtime service, agent identity provider, credential, policy engine or production integration in this change.

## 9. Status

| Item | Status |
|---|---|
| Ten NIST initial tenets mapped | DESIGN MAPPED |
| Ten positive/negative test pairs | PROPOSED / NOT RUN |
| Three additional QQQ controls | PROPOSED / NOT TESTED |
| Static crosswalk validator | ADDED WITH THIS DOCUMENTATION CHANGE |
| Runtime identity and authorization | NOT VERIFIED |
| Independent review | PENDING |
| Owners / approvers | UNASSIGNED |
| New permissions or credentials | NOT GRANTED / NOT CREATED |
| Automation / staging / production | NOT ACTIVATED / NOT AUTHORIZED |

## 10. Official references

- NIST, *Design Tenets for Agent Identity Management Systems*, 27 October 2026: https://www.nist.gov/blogs/cybersecurity-insights/design-tenets-agent-identity-management-systems
- NIST NCCoE, *Accelerating the Adoption of Software and AI Agent Identity and Authorization Concept Paper*, 5 February 2026 (Draft): https://www.nccoe.nist.gov/publications/other/accelerating-adoption-software-and-ai-agent-identity-and-authorization-concept
- NIST NCCoE, *Software and SI Agent Identity and Authorization* project hub: https://www.nccoe.nist.gov/projects/software-and-si-agent-identity-and-authorization
- OWASP GenAI Security Project, *Agent Control Standard*, 1 September 2026: https://genai.owasp.org/resource/agent-control-standard-acs/
- Singapore IMDA, *Updated Model AI Governance Framework for Agentic AI*, 20 May 2026: https://www.imda.gov.sg/resources/press-releases-factsheets-and-speeches/factsheets/2026/updated-model-ai-governance-framework-for-agentic-ai
- NIST AI Risk Management Framework: https://www.nist.gov/itl/ai-risk-management-framework


## 7. Implementation evidence update — synthetic only

The repository now includes `scripts/qqq_iam_synthetic_reference_model.py` and `tests/test_qqq_iam_synthetic_reference_model.py`, wired into the QQQ Action Catalogue Validation workflow. The model tests issuer/subject/workload/environment/configuration/tenant binding, cross-tenant request/grant/delegation denial, bounded delegation, no-grant denial, audience restriction, expiry, revocation and wildcard-scope rejection using synthetic fixture data.

**Evidence interpretation:** a passing CI run proves that the reference function passed its test suite at the tested commit. It does not prove real identity authentication, cryptographic trust, database row-level security, API tenant isolation, production enforcement, cross-service revocation, immutable audit, human approval or NIST conformity. Keep the control-matrix execution status for proposed full scenarios distinct from the synthetic test result. Production remains HOLD.
