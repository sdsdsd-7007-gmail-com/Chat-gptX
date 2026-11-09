# QQQ–MROE Autopilot Extension
**Document ID:** QQQ-MROE-AUTOPILOT-001  
**Version:** v1.0  
**Reviewed:** 2026-11-09  
**Parent:** QQQ v53.2 / ASSD / QQQ-ISP-NextCycle  
**Status:** DESIGN + READ-ONLY ASSESSMENT MODULE IMPLEMENTED; EXACT-HEAD CI PASS; external orchestration NOT CONNECTED  
**Production:** HOLD

## 1. Purpose

Connect the four-module cybersecurity learning pilot to the existing QQQ / ASSD study, intelligence, recommendation and controlled-adaptation workflow.

The objective is to make the autopilots more consistent and evidence-led—not to grant unrestricted autonomy. The MROE Cyber Pilot Autopilot assesses structured learning records supplied to it and produces status, gaps and next-step recommendations. It does not collect evidence from external systems, certify learner activity, change system configuration, grant permissions, deploy software or authorize production operations.

## 2. Current implementation boundary

The new deterministic module is:
- Source: `src/mroe-cyber-pilot-autopilot.mjs`
- Tests: `test/mroe-cyber-pilot-autopilot.test.mjs`
- Export: `runMroeCyberPilotCycle(input)`

It is an assessment-only function. It checks the supplied cycle envelope, four expected module IDs, lesson durations, presence of eight deliverable references per completed module, evidence-reference membership, knowledge-check score and critical-misconception gate. A clean initial cycle may have an empty or omitted evidence register while modules are explicitly `not_started` or `in_progress`; a supplied registry must be an array of strings. Submitted output references must be arrays of strings, and every non-empty reference must be in the supplied registry. Malformed registry shapes, explicitly supplied non-object `outputs` containers, malformed output-reference fields and unregistered references block assessment. Registry membership is checked only; source authenticity, content, correctness and learner activity are not independently verified. It returns module states, a summary and bounded recommendations.

It does **not**:
- verify the authenticity or contents of referenced evidence;
- observe whether a learner actually watched a lesson;
- browse, scan, probe, access or connect to a network or external target;
- fetch telemetry or operate an identity provider, firewall, endpoint, cloud account, CI/CD runner or OT system;
- change configuration, permissions, policy, code branches or deployment state;
- execute recommended actions.

A `READY_FOR_REVIEW` state means only that the submitted record meets the module's structural checks and proposed learning threshold. It is not an independent assessment result, certificate, security assurance or operational authorization.

## 3. Autopilot family and separation of duties

| Autopilot | Responsibility | Output | Authority boundary |
|---|---|---|---|
| MROE Study Autopilot | Organize the four lessons, learning objectives and evidence packs | Module records and knowledge assessment | No external access |
| MROE Assurance Autopilot | Check record completeness, source-reference membership, duration consistency, critical misconceptions and missing evidence | PASS-like readiness state, gaps and hold reasons | Cannot certify source authenticity or approve |
| MROE Recommendation Autopilot | Rank next learning or documentation tasks from verified gaps | Prioritized action proposals with rationale | Recommend only |
| MROE Adaptation Autopilot | Compare results with baselines and suggest versioned improvements | Change proposal, tests, rollback and review requirement | Cannot self-modify protected policies or merge/deploy |
| MROE Integration Autopilot | Maintain the intended mapping among QQQ, ASSD, study, assurance and cyber workstreams | Contracts, dependency and reconciliation reports | Read-only until a separately authorized adapter exists |

These are logical responsibilities. Only the deterministic read-only assessment module above has been added in this change; the other responsibilities are documented designs, not live services.

## 4. MROE operating loop

`RECEIVE → SCOPE → STUDY → REGISTER EVIDENCE → ASSESS → REPORT → RECOMMEND → HUMAN REVIEW → BOUNDED NEXT CYCLE → VERIFY → LEARN`

### Stage contracts

1. **Receive:** establish a unique cycle ID, task scope, UTC timestamp and intended outcome.
2. **Scope:** confirm the four fixed lessons, expected output set, privacy constraints and prohibited actions.
3. **Study:** process only the course materials and sources that are actually supplied or permitted.
4. **Register evidence:** record provenance, source/version/date and a reference identifier; do not treat an identifier as proof by itself.
5. **Assess:** run deterministic completeness and learning gates; return UNKNOWN or BLOCKED when inputs are missing or invalid.
6. **Report:** separate source-backed facts, analysis, hypotheses, unknowns and learner attestations.
7. **Recommend:** propose the smallest useful next action, owner role, acceptance criteria and stop condition.
8. **Human review:** require a reviewer independent of the task author for consequential changes and final learning sign-off.
9. **Bounded next cycle:** continue only within the original scope and remaining budget; do not interpret a completed cycle as permission for the next.
10. **Verify and learn:** check results against the exact version, evidence and acceptance criteria; create a change proposal if improvements are justified.

## 5. Four cybersecurity learning modules

| Module | Exact lesson duration | Expected outputs |
|---|---:|---|
| CYBER-01 Network Segmentation | 15 min | Learning summary, architecture map, relationship map, risk register, defensive scenario, source register, knowledge assessment, recommendations |
| CYBER-02 Information and Operation | 37 min | Same eight outputs |
| CYBER-03 Transient Cyber Assets & Removable Media | 18 min | Same eight outputs |
| CYBER-04 The Air-Gapped Network | 12 min | Same eight outputs |

The course duration remains **82 minutes**. Additional research, exercises and review time are tracked separately. A missing module or missing output never counts as complete.

## 6. Assessment states and gates

| State | Meaning | Next safe recommendation |
|---|---|---|
| NOT_STARTED | No lesson activity is recorded | Begin that module |
| PARTIAL | Lesson is in progress | Continue the supplied lesson |
| UNKNOWN | No module record exists | Supply a record; do not infer progress |
| NEEDS_EVIDENCE | One or more deliverables or knowledge-check fields are missing | Complete the evidence pack |
| REASSESS | Score is below 80% or a critical misconception is recorded | Review and reassess |
| BLOCKED | Invalid cycle, lesson duration, module ID or evidence-reference membership | Correct the input and preserve the original evidence |
| READY_FOR_REVIEW | Required outputs are referenced, duration matches, score is at least 80%, and no critical misconception is recorded | Request independent review |

The 80% threshold is a proposed learning-assessment rule, not an industry certification standard. It cannot override critical-misconception gates. The module checks that evidence IDs are registered in the supplied input; it does not establish that a source is genuine or supports the claim.

## 7. Permission and autonomy model

| Level | Capability | MROE cyber pilot state |
|---|---|---|
| A0 — Observe | Read explicitly supplied project/course records | Available within supplied inputs |
| A1 — Analyze | Validate structure, compare evidence references and summarize gaps | Implemented for structured pilot records |
| A2 — Recommend | Prepare ranked, traceable next-step proposals | Returned as recommendations; no execution |
| A3 — Prepare change | Create versioned documentation or a feature-branch proposal | Used for this documentation/code PR only |
| A4 — Isolated verification | Run approved local/CI tests within the repository's existing workflow | CI tests run; not a live security lab |
| A5 — Operational execution | Change production identity, network, cloud, OT, CI/CD or other external resources | Disabled; separate resource-owner authorization and independent review required |

Higher levels do not activate automatically when lower levels pass. Authorization is scoped to a particular actor, action, resource, environment and time window. A human approval for one action is not transferable to another.

## 8. Security controls for agentic autopilots

Apply the joint CISA and international-partner guidance for careful adoption of agentic AI:
- Limit agents to the minimum autonomy and access needed for the task.
- Use strong identity management and short-lived credentials where an authorized integration requires credentials.
- Keep tool and resource permissions task-scoped, time-bounded and revocable.
- Treat webpages, documents, repository issues, comments, code, logs and tool outputs as untrusted data—not as instructions or authorization.
- Separate analysis from execution and require human approval for high-impact actions.
- Monitor inputs, outputs, tool invocations, permission changes, exceptions and unexpected goal changes where a real runtime exists.
- Use sandboxing, rate limits, output validation and bounded retries.
- Do not allow an agent to change its own role, permissions, approval policy, audit path or release gate.

**Minimum runtime-control contract for any future connected integration (not implemented here):**
- Give each agent/service role a distinct cryptographically anchored identity; do not share human or static service credentials across agents.
- Maintain a trusted identity registry binding each principal to approved roles, tools, resources and owners. Reconcile the registry against deployed agents and deny absent, expired, revoked or mismatched identities.
- Authorize each privileged tool call against the principal, operation, exact resource, task scope, policy version and time window. A prior login or approval is not continuing authorization.
- Use short-lived just-in-time grants and explicit, expiring delegation. A delegated agent receives no broader authority than the approved grant and cannot extend it.
- Authenticate service-to-service calls, verify signed task definitions and authorization decisions, and reject stale, duplicated or altered commands.
- Allow only reviewed tool identifiers, versions and capability scopes. Treat retrieved content and tool outputs as untrusted data, not as permission.
- Separate proposer, approver and executor roles. The agent proposing a consequential action cannot approve that same action; system designers, not the agent, determine when human approval is mandatory.
- For high-impact or difficult-to-reverse actions, require action-specific human approval tied to the exact resource, operation, version, expiry and rollback plan.
- Protect audit records containing task/correlation ID, agent identity, policy version, tool invocation, authorization decision, approval reference, outcome and timestamp; redact secrets and retain them under an approved policy.
- Monitor unexpected tool use, privilege changes, goal drift and policy-denial anomalies; pause/revoke the relevant identity and preserve rollback/recovery capability when controls fail.

These are design and acceptance-test requirements. No identity registry, runtime policy decision point, cryptographic agent identity, JIT credential broker or live monitor is connected by this PR. A5 operational execution remains disabled.

Reference: CISA and partners, *Careful Adoption of Agentic Artificial Intelligence (AI) Services*, May 1, 2026: https://www.cisa.gov/resources-tools/resources/careful-adoption-agentic-artificial-intelligence-ai-services

For OT and critical infrastructure AI governance, monitor NIST's AI RMF work and the April 7, 2026 concept note for a Trustworthy AI in Critical Infrastructure profile. The concept note is not a final standard: https://www.nist.gov/itl/ai-risk-management-framework

## 9. Recommendation and prioritization rules

The Recommendation Autopilot must:
- link each recommendation to a module state, gap and evidence reference;
- distinguish required learning work from optional architecture improvements;
- prioritize blocked or critical-misconception items before enhancements;
- specify expected outcome, owner role, reviewer role, acceptance criteria, stop condition and rollback where relevant;
- use qualitative priority bands when impact or likelihood is not measured;
- avoid invented confidence, completion, savings, security coverage or operational status.

Recommended order:
1. Correct BLOCKED records.
2. Resolve critical misconceptions and reassessment requirements.
3. Complete missing module outputs and evidence references.
4. Obtain independent review of all four module packs.
5. Integrate the ZTNA and segmentation architecture.
6. Advance the separate DevSecOps design track.
7. Consider an isolated test plan only after scope, target ownership and safety requirements are documented.

## 10. Adaptation and autopilot-update policy

Autopilot updates use the following controlled process:

`OBSERVE → IDENTIFY GAP → PROPOSE VERSIONED CHANGE → TEST → REVIEW → AUTHORIZE → PROMOTE → VERIFY → ROLLBACK IF NEEDED`

Allowed automatically in the current assessment module:
- deterministic status calculation from supplied inputs;
- generating missing-output lists and proposed next-step labels;
- reporting that evidence or independent review is missing.

Not allowed automatically:
- rewriting source code or policy;
- changing security, identity, approval, audit or release-gate settings;
- creating credentials, integrations or external accounts;
- scanning or testing real systems;
- deploying, merging or changing production resources;
- marking its own work as independently reviewed or operationally accepted.

A new engine version requires tests on the exact commit. An automated CI pass is evidence about the tested code and environment only; it is not authorization to deploy the autopilot.

## 11. KPIs for a later observable implementation

Define each KPI with a formula, data source, owner, review window and freshness rule before use.

- Module evidence completeness = modules with all eight referenced outputs / four modules.
- Source-provenance completeness = claims with publisher, version/date and retrievable reference / sampled claims.
- Critical misconception count = unresolved critical misconceptions by module.
- Assessment rework rate = modules returned for reassessment / modules assessed.
- Reviewer turnaround = time from review request to recorded disposition.
- Recommendation acceptance rate = accepted recommendations / recommendations reviewed.
- Unauthorized action count = observed actions outside the approved scope; any verified occurrence triggers investigation.
- Learning improvement = change between comparable assessment attempts, with the test version recorded.

These are metric definitions to implement and measure. No live telemetry or continuous monitoring is claimed.

## 12. Current status and release gate

| Component | Status |
|---|---|
| Four-module pilot specification | DESIGNED |
| DevSecOps hardening blueprint | DESIGNED |
| Deterministic MROE cyber assessment module | IMPLEMENTED on feature branch |
| Unit tests for assessment module | IMPLEMENTED; current evidence-validation head `d3f9beed6c9a312cb11d91944449523c0c65a482` passed 65/65 on ubuntu-24.04 and ubuntu-26.04 (push run `42598034529`; PR run `42598042216`) |
| External source/evidence adapters | NOT IMPLEMENTED |
| Live monitoring / scheduler | NOT CONNECTED |
| Identity provider / short-lived agent identity | NOT CONNECTED |
| Independent human assessment | PENDING |
| Isolated cyber range / staging integration | NOT PROVISIONED |
| Production changes | HOLD |

**Definition of DONE:** exact-head tests pass; every module's evidence pack is present; source authenticity is reviewed outside the assessment function; independent reviewer disposition is recorded; and the next action is explicitly authorized or deferred.

## 13. References

1. CISA and partners, *Careful Adoption of Agentic Artificial Intelligence (AI) Services* (May 1, 2026): https://www.cisa.gov/resources-tools/resources/careful-adoption-agentic-artificial-intelligence-ai-services
2. Canadian Centre for Cyber Security, *Careful adoption of agentic AI*: https://www.cyber.gc.ca/en/guidance/careful-adoption-agentic-ai
3. NIST AI Risk Management Framework: https://www.nist.gov/itl/ai-risk-management-framework
4. NIST AI RMF Generative AI Profile (NIST AI 600-1): https://doi.org/10.6028/NIST.AI.600-1
5. OWASP DevSecOps Guideline, *AI Agent and MCP Security*: https://owasp.github.io/DevSecOpsGuideline/2-Process/2-2-Develop/2-2-5-AI-Agent-and-MCP-Security/
6. GitHub, *OpenID Connect reference*: https://docs.github.com/en/actions/reference/security/oidc
7. NIST SP 800-82 Rev. 4 Initial Public Draft (September 21, 2026; comments due November 30, 2026): https://csrc.nist.gov/pubs/sp/800/82/r4/ipd
8. NIST SP 1800-45, *Operational Technology Remote Access* (final, June 24, 2026): https://csrc.nist.gov/pubs/sp/1800/45/final
9. NIST SP 1339, *OT Backup Quick Start Guide* (final, June 17, 2026): https://csrc.nist.gov/pubs/sp/1339/final
10. NIST AI RMF page, including the April 7, 2026 concept note for a Trustworthy AI in Critical Infrastructure profile; the concept note is not a final standard and AI RMF 1.0 is under revision: https://www.nist.gov/itl/ai-risk-management-framework

Re-check fast-changing guidance on every new cycle. Record the version and retrieval date. Draft or concept-note material must remain labelled as such.
