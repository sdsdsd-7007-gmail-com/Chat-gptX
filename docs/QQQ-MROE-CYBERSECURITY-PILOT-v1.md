# QQQ–MROE Cybersecurity Learning Pilot
**Document ID:** QQQ-MROE-CYBER-PILOT-001  
**Version:** v1.0  
**Reviewed:** 2026-11-09  
**Owner:** Project owner to assign  
**Status:** DESIGNED — documentation and learning plan only  
**Environment:** Learning / architecture design; no production connection  
**Release posture:** HOLD for implementation and deployment

## 1. Executive decision

Establish the four supplied training modules as the first controlled QQQ–MROE cybersecurity learning pilot. Preserve the supplied lesson durations exactly: **82 minutes total**.

Use the four modules to build one defensive security model spanning:
1. Network boundaries and segmentation.
2. Information flows and operational controls.
3. Temporary assets and removable media.
4. Isolation and controlled information transfer.

Treat Zero Trust Network Access (ZTNA) as an applied architectural case across the modules, not as a replacement for segmentation. Treat DevSecOps as a separate, cross-cutting design track that will be evaluated after the foundational learning pilot.

**The immediate deliverable is a validated learning and architecture package—not a deployed security system.** No identity provider, endpoint agent, firewall, cloud account, runner, staging target, or OT/industrial system is changed by this proposal.

## 2. Strategic objective

Build the ability to explain, assess, design and verify defensive controls while keeping operational safety, privacy, availability and accountable approval central.

### Success outcomes
- Explain the difference between network segmentation, microsegmentation and Zero Trust.
- Map users, devices, applications, data flows, assets and trust boundaries.
- Identify control gaps affecting information confidentiality, integrity and availability.
- Define safe handling and lifecycle controls for temporary devices and removable media.
- Explain what an air gap does and does not protect.
- Evaluate a secure software delivery pipeline without confusing a scan result with security assurance.
- Produce source-backed recommendations with owners, evidence, acceptance criteria and stop conditions.

## 3. MROE operating model

**MROE = Multi-Relational Operational Excellence** is the working QQQ methodology used in this pilot. It is a project framework, not an external cybersecurity standard or certification.

| Pillar | Pilot responsibility | Required output |
|---|---|---|
| **M — Monitoring** | Observe assets, flows, identity, device state, exceptions and control health | Evidence and freshness register |
| **R — Research** | Study standards, official guidance, architecture patterns and limitations | Source-backed learning notes |
| **O — Optimization** | Compare control options, dependencies, cost/effort and residual risk | Prioritized improvements |
| **E — Evaluation** | Test understanding, design assumptions and acceptance criteria | Assessment and decision record |

### Fifteen supporting intelligence engines
1. Discovery — establish scope and identify assets.
2. Research — retrieve authoritative guidance and record versions.
3. Data Intelligence — check completeness, quality and freshness.
4. Relationship Intelligence — map identities, devices, applications, flows and dependencies.
5. Analytical Intelligence — distinguish source facts, interpretation and inference.
6. Systems Intelligence — model trust zones, interfaces and failure dependencies.
7. Risk Intelligence — identify threats, exposure, impact and existing controls.
8. Predictive Intelligence — consider plausible failure scenarios without presenting forecasts as facts.
9. Preventive Intelligence — propose proportionate defensive safeguards.
10. Decision Intelligence — compare options and make recommendations.
11. Operational Intelligence — define owners, procedures and service constraints.
12. Performance Intelligence — define observable metrics and baselines.
13. Validation Intelligence — verify claims against evidence and tests.
14. Optimization Intelligence — prioritize low-regret improvements.
15. Evolution Intelligence — revisit controls when technology, risks or standards change.

These are logical responsibilities, not fifteen deployed services. The engines can recommend; they cannot grant themselves permissions, approve consequential changes, or bypass release gates.

## 4. Three-level architecture

### Strategic level — why and what
- Protect mission outcomes, people, data, operational safety and service availability.
- Set risk appetite, scope, accountability, legal obligations and investment priorities.
- Establish that production changes require an accountable resource owner and explicit authorization.

### Conceptual level — how the system fits together
- Model identities, devices, applications, data classes, network zones and trust boundaries.
- Separate user-to-application access (ZTNA) from system-to-system east-west controls (segmentation / microsegmentation).
- Map temporary assets, maintenance paths, removable media, software supply-chain dependencies and offline transfer paths.
- Define logging, incident response, backup, recovery and exception handling.

### Tactical level — what is checked or performed
- Build asset and data-flow inventories.
- Review policy and access records.
- Validate device-compliance and media-handling evidence.
- Test approved designs in an isolated, non-production lab.
- Record test results, exceptions, residual risks and reviewer decisions.

## 5. The 82-minute learning sequence

| Elapsed time | Module | Duration | Learning focus | Required learner output |
|---|---|---:|---|---|
| 00:00–15:00 | 1. Network Segmentation | 15 min | Zones, trust boundaries, permitted flows, ZTNA vs. microsegmentation | One-page zone and flow map |
| 15:00–52:00 | 2. Information and Operation | 37 min | Information classification, identity, authorization, logging, availability and operational constraints | Information-flow and control map |
| 52:00–70:00 | 3. Transient Cyber Assets & Removable Media | 18 min | Temporary/portable assets, ownership, approval, inspection, custody, sanitization and return | Asset lifecycle checklist |
| 70:00–82:00 | 4. The Air-Gapped Network | 12 min | Isolation boundaries, controlled transfer, update/maintenance paths, recovery and residual risk | Isolation and transfer assurance map |

Do not shorten, extend or relabel the supplied video times. Additional reading and exercises are recorded separately from the 82-minute course duration.

### Module 1 — Network Segmentation
**Core questions:** Which assets belong together? Which communication is genuinely required? Who approves exceptions? How is a rule reviewed and retired?

Defensive learning points:
- Segment according to function, trust, sensitivity and operational impact.
- Deny unnecessary pathways; document required business/operational flows.
- Review rules and exceptions for owner, purpose, expiry and evidence.
- Use identity- and device-aware access for users reaching applications.
- Use network and workload segmentation for east-west communication.
- Monitor denied flows and policy drift without assuming that a diagram proves enforcement.

**Misconception to test:** A user being on an internal network does not automatically make the user or device trusted.

### Module 2 — Information and Operation
**Core questions:** What information is created, used, stored, transmitted and retired? Which identities and services can access it? What must remain available and safe?

Defensive learning points:
- Classify information and identify its owner and permitted use.
- Map people, service accounts, devices, applications, stores and external providers.
- Apply least privilege, strong authentication, lifecycle reviews and separation of duties.
- Record important access, configuration and operational events.
- Consider confidentiality, integrity, availability, safety and recoverability together.
- For operational technology (OT), prioritize process safety, reliability and vendor-supported change constraints.

**Misconception to test:** An IT control that is convenient for an office application may be unsafe or unsuitable for an OT system without impact and safety review.

### Module 3 — Transient Cyber Assets & Removable Media
**Core questions:** Which devices enter temporarily? Who owns them? What data can they hold? How is their state verified before and after authorized use?

Defensive learning points:
- Keep an inventory of temporary devices, purpose, owner, custodian and approved period.
- Require authorization and a documented business/maintenance purpose.
- Verify device identity, supported software, security status and data-handling requirements.
- Restrict removable media to approved, documented use; preserve custody and traceability.
- Scan/inspect through an approved process before permitted use; do not connect unknown media to sensitive systems.
- Define encryption, secure storage, return, sanitization and disposal.
- Treat CI/CD runners and build agents as transient cyber assets: isolate them, limit their lifetime and do not leave credentials or build secrets behind.

**Misconception to test:** A temporary device is not low risk merely because it is used briefly or by a contractor.

### Module 4 — The Air-Gapped Network
**Core questions:** What is isolated, from what, and by which verified controls? How do software, data, people and maintenance cross the boundary?

Defensive learning points:
- Document the exact isolation boundary and all approved interfaces.
- Treat maintenance, removable media, backups, updates and people as possible transfer paths.
- Use an approved, logged and independently checked transfer process.
- Verify source authorization, file integrity, scanning evidence, destination approval and custody records.
- Keep recovery material protected and periodically test restoration in a safe environment.
- Record exceptions and revalidate them; do not assume an air gap remains intact forever.

**Misconception to test:** Air-gapped does not mean invulnerable, malware-proof or automatically recoverable.

## 6. Applied ZTNA reference architecture

ZTNA is a resource-access model. It does not mean “trust the VPN” or “put a broker in front of everything.”

**Conceptual path**

`User + managed device → Identity provider / MFA → Policy decision → Policy enforcement / application connector → Explicitly authorized application`

Supporting evidence and controls:
- Identity: unique accounts, strong authentication, role/attribute policies, joiner-mover-leaver lifecycle, privileged access governance.
- Device: managed device identity, supported OS, patch state, endpoint protection status, encryption and compliance signals.
- Policy: resource-specific authorization, least privilege, session duration, context and documented exceptions.
- Enforcement: application-level access; no broad network access merely because a user authenticated.
- Monitoring: access decision, policy version, device context, session start/end, exception and revocation evidence.
- Resilience: documented broker/connector availability, service continuity and safe emergency-access process.

**Important distinctions**
- ZTNA: user/device-to-application access.
- Network segmentation: separation of network zones and communication pathways.
- Microsegmentation: finer-grained controls around workloads or resources, including east-west traffic.

The three capabilities can complement each other but are not synonyms. No production ZTNA rollout is proposed in this learning pilot. OT access requires system-owner, vendor, safety and change-management review before any trial.

## 7. Defensive risk register — initial design hypotheses

These are planning hypotheses, not findings about a specific live environment. Likelihood and residual risk remain **UNKNOWN** until an asset inventory and evidence review exist.

| ID | Risk scenario | Potential impact | Proposed treatment | Evidence needed |
|---|---|---|---|---|
| CY-R01 | Over-broad or stale network permissions | Unnecessary exposure and lateral reach | Flow inventory, owner, least privilege, expiry and periodic review | Approved flow matrix and rule-review record |
| CY-R02 | Stolen or misused identity | Unauthorized application access | MFA, lifecycle controls, role review, privileged access governance | Identity policy and access-review evidence |
| CY-R03 | Non-compliant or compromised temporary device | Malware introduction or data exposure | Asset registration, time-bounded approval, posture checks and secure return | Device record and inspection evidence |
| CY-R04 | Uncontrolled removable-media use | Unauthorized transfer or data loss | Restricted use, custody, inspection, encryption and sanitization | Media register and handling log |
| CY-R05 | Air-gap transfer path is not governed | Unverified software/data enters an isolated zone | Approved transfer procedure, independent integrity check and audit trail | Transfer record and verification result |
| CY-R06 | CI/CD action, dependency or runner compromise | Build integrity or credentials at risk | Locked dependencies, minimal permissions, isolated runners and artifact provenance | Workflow lockfile, run evidence and attestation |
| CY-R07 | Security scan is treated as complete assurance | Untested vulnerabilities or misconfiguration remain | Layered testing, explicit thresholds, risk-based triage and independent review | Scan scope, policy, findings and accepted exceptions |
| CY-R08 | Backups exist but cannot be restored | Extended outage or safety/mission impact | Regular protected backups, restore tests and recovery exercises | Dated restore report and recovery review |

## 8. Evidence and learning deliverables

Every module must produce:
1. Learning summary and glossary.
2. Conceptual architecture or flow map.
3. Relationship/dependency map.
4. Risk register update.
5. Defensive scenario assessment.
6. Authoritative source references with version/date.
7. Knowledge check and misconception review.
8. Prioritized improvement recommendations.

Each evidence item must record: `evidence_id`, module, claim supported, source/publisher, source version or date, retrieval date, evidence location, owner, reviewer, result, limitations and next-review date.

Use these labels consistently:
- **FACT:** directly supported by a cited source or recorded observation.
- **ANALYSIS:** reasoned interpretation based on identified facts.
- **HYPOTHESIS:** plausible but not verified.
- **RECOMMENDATION:** proposed next step.
- **UNKNOWN:** evidence is missing or inconclusive.
- **HOLD:** approval or a safety condition is missing.

## 9. Pilot assessment

Proposed assessment weighting:

| Dimension | Weight |
|---|---:|
| Conceptual understanding | 20% |
| Technical understanding | 15% |
| Relationship and dependency mapping | 15% |
| Risk understanding | 15% |
| Evidence quality and citation | 15% |
| Defensive scenario reasoning | 10% |
| Improvement recommendations | 10% |
| **Total** | **100%** |

Proposed pass threshold: **80%**.

Mandatory gates override the score:
- No critical misconception about trust, authorization, segmentation, OT safety or air-gap limitations.
- All four modules have their required outputs.
- Material claims have traceable sources.
- Risks and unknowns are explicit.
- Reviewer disposition and learner result are recorded.
- No production access or change is inferred from passing the learning assessment.

## 10. Delivery roadmap

| Phase | Work | Exit evidence | State |
|---|---|---|---|
| P0 | Complete the four-module 82-minute learning pilot | Four module packs, assessment and evidence register | DESIGNED; learner completion NOT YET RECORDED |
| P1 | Produce integrated ZTNA + segmentation architecture | Asset/flow model, policy model, OT impact review and design review | NOT STARTED |
| P2 | Produce DevSecOps hardening design | Pipeline controls, risk treatment, test plan and provenance design | NOT STARTED |
| P3 | Evaluate the combined model in an isolated lab | Test results, defects, recovery evidence and reviewer decision | NOT STARTED |
| P4 | Consider any real deployment | Resource-owner authorization, independent review, approved change plan and operational acceptance | HOLD |

## 11. Governance and release rules

Use the repository's existing state vocabulary: `UNKNOWN → DESIGNED → IMPLEMENTED → TEST-PASS → STAGING-VERIFIED → ONLINE-VERIFIED`, with `DEGRADED`, `FAILED` and `HOLD` available as applicable.

Required chain:

`DESIGN → DOCUMENT → REVIEW → AUTHORIZE → IMPLEMENT → TEST → VERIFY → OPERATIONAL ACCEPTANCE → MONITOR`

- Design is not implementation.
- A limited test is not integration.
- CI passing is not operational acceptance.
- Automated review is not independent human security approval.
- Every progress claim requires exact version/commit, evidence, owner, reviewer and documented decision.
- Missing evidence is not a pass.
- The MROE system cannot approve its own changes or expand its own permissions.
- No production deployment, account creation, external connection or configuration change is authorized by this document.

## 12. Authoritative reference register

1. NIST SP 800-207, *Zero Trust Architecture* (August 2020): https://csrc.nist.gov/pubs/sp/800/207/final
2. CISA, *Microsegmentation in Zero Trust, Part One* (July 2025): https://www.cisa.gov/sites/default/files/2025-07/ZT-Microsegmentation-Guidance-Part-One_508c.pdf
3. NIST SP 800-82 Rev. 3, *Guide to Operational Technology (OT) Security* (September 2023): https://csrc.nist.gov/pubs/sp/800/82/r3/final
4. NIST SP 800-82 Rev. 4, Initial Public Draft (September 21, 2026; public comments due November 30, 2026): https://csrc.nist.gov/pubs/sp/800/82/r4/ipd
5. NIST SP 1800-45, *Cybersecurity for the Water and Wastewater Sector: Operational Technology Remote Access* (final June 24, 2026): https://csrc.nist.gov/pubs/sp/1800/45/final
6. NIST SP 1339, *OT Backup Quick Start Guide* (final June 17, 2026): https://csrc.nist.gov/pubs/sp/1339/final
7. GitHub, *Secure use reference for GitHub Actions*: https://docs.github.com/en/actions/reference/security/secure-use
8. GitHub, *Security for GitHub Actions*: https://docs.github.com/en/actions/how-tos/secure-your-work
9. GitHub, *Artifact attestations*: https://docs.github.com/en/actions/concepts/security/artifact-attestations
10. OWASP ZAP, *Baseline Scan*: https://www.zaproxy.org/docs/docker/baseline-scan/

Re-check fast-changing guidance at the start of each new pilot cycle. Draft standards must be labelled draft and must not be represented as final requirements.
