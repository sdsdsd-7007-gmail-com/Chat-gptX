# SIN v1.3.005 — Implementation Specification

**Status:** Draft implementation specification  
**Scope:** Evidence-led strategic awareness, humanitarian protection, resilience and decision support  
**Authority:** Non-authorizing. This document does not grant permissions, execute actions, or approve production.

## 1. Purpose and operating boundary

SIN provides a traceable workflow for collecting public/authorized information, verifying claims, analyzing uncertainty, identifying humanitarian and resilience risks, and preparing recommendations for authorized human decision-makers.

Permitted focus:
- Civilian protection and humanitarian needs.
- Public policy, diplomacy, economic resilience, food security, climate and public-health preparedness.
- Public-source media integrity and defensive cyber governance.
- Service continuity, early warning and recovery planning.

Out of scope:
- Tactical targeting, force-deployment or attack planning.
- Covert action, weaponization, operational evasion or intrusion.
- Doxxing, private-person profiling, surveillance or manipulation.
- Autonomous execution of consequential actions.
- Any production write or external action without a separately verified authorization process.

## 2. Canonical workflow

`SCAN → REGISTER → VERIFY → TRIANGULATE → ANALYZE → FORECAST → RECOMMEND → HUMAN REVIEW → AUTHORIZE → EXECUTE (SCOPED) → VERIFY OUTCOME → IMPROVE`

A stage may not be skipped because a prior stage is marked complete. Missing evidence, invalid provenance, unresolved high-impact conflicts, expired authorization or failed controls cause `HOLD`.

## 3. Evidence record contract

Each record must contain:

| Field | Type | Required | Rule |
|---|---|---:|---|
| evidence_id | string | yes | Unique, immutable identifier |
| project_id | string | yes | Registered project identifier |
| country_or_region | string | yes | Controlled geographic label |
| claim | string | yes | Atomic, testable statement |
| epistemic_class | enum | yes | OBSERVED, REPORTED, ESTIMATE, INFERENCE, FORECAST |
| source_url | URI | yes | Direct source URL |
| source_name | string | yes | Publisher / issuing body |
| source_type | enum | yes | PRIMARY, UN, NGO, ACADEMIC, MEDIA, OTHER |
| published_at | datetime | yes | ISO-8601 with timezone where available |
| observed_at | datetime/null | no | Event time; never substitute publication time |
| retrieved_at | datetime | yes | Collection time |
| confidence | enum | yes | A, B, C, D, U |
| dependency_group | string | yes | Shared-origin group for source independence |
| corroborating_evidence_ids | string[] | no | Existing evidence IDs only |
| limitations | string[] | yes | Explicitly record known gaps |
| owner_role | string | yes | Role, not invented person |
| reviewer_role | string/null | no | Must differ from owner for independent review |
| version | string | yes | Immutable record version |
| status | enum | yes | NEW, VERIFYING, VERIFIED, DISPUTED, REJECTED, EXPIRED |
| correction_of | string/null | no | Prior evidence ID if corrected |

### Confidence rubric
- **A:** Strong primary evidence with independent corroboration.
- **B:** Credible primary or institutional source with partial corroboration.
- **C:** Single-source report or unverified claim.
- **D:** Material conflict or unreliable provenance.
- **U:** Insufficient information.

Repeated republication of one originating statement is one dependency group, not independent corroboration. Confidence describes evidence quality, not certainty that an event will occur.

## 4. Data quality rules

1. Preserve source wording separately from analyst paraphrase. Store the exact source wording or a stable excerpt reference, collection method, and every transformation in the evidence record or a linked, versioned provenance record.
2. Keep observed facts, reported claims, estimates, inferences and forecasts distinct.
3. Never silently overwrite corrections; append a correction event and retain the prior version.
4. Store timestamps in ISO-8601 UTC where possible; preserve source-local time and timezone if material.
5. Unknown values remain null with a reason; never invent a baseline.
6. Reject dangling evidence references, duplicate IDs, malformed URLs and invalid enumerations.
7. Mark data stale according to a field-specific freshness policy; do not apply one global TTL to every source.
8. Record collection method and any transformation applied.
9. Do not collect personal or sensitive data unless necessary, lawful, authorized and minimized.
10. Use only public or explicitly authorized sources.

## 5. Indicator dictionary

| Indicator key | Definition | Unit | Suggested cadence |
|---|---|---|---|
| displacement_total | Latest sourced estimate of displaced people | persons | weekly / source release |
| funding_ratio | Received funding divided by stated requirement | percent | monthly |
| aid_access_status | Access status based on cited operational reporting | categorical | daily when available |
| food_security_phase | Published IPC or equivalent classification | categorical | source release |
| shelter_damage_households | Households reported affected by shelter damage | households | assessment release |
| health_service_continuity | Functioning assessed facilities / facilities assessed | percent | weekly |
| rainfall_anomaly | Observed or forecast rainfall relative to stated climatology | mm or percent | daily / weekly |
| evidence_verification_rate | Verified records / records reviewed | percent | weekly |
| decision_closure_rate | Decisions closed with outcome evidence / decisions due | percent | weekly |

Every metric instance must carry source, geographic coverage, reference period, retrieval time, denominator (where applicable), method and limitations. Comparisons require compatible definitions and periods.

## 6. Roles and separation of duties

| Work | Responsible role | Accountable role | Consulted roles |
|---|---|---|---|
| Source collection | Source analyst | SIN lead | Country analyst |
| Evidence verification | Verification analyst | QA lead | Domain specialist |
| Analysis and scenarios | Country/domain analyst | Analysis lead | Humanitarian / resilience specialist |
| Recommendation drafting | Planning analyst | Decision owner | Legal / protection / technical advisers |
| Publication | Report editor | Publication owner | Independent reviewer |
| Decision closure | Action owner | Authorizing authority | Evidence custodian |

The author of a high-impact decision must not be its sole independent reviewer or approver. Names and appointments must come from the organization; this specification does not assign real people.

## 7. Quality gates

- **G1 Source validity:** direct URL, source identity, timestamp and provenance present.
- **G2 Claim validity:** atomic claim, epistemic class and limitations recorded.
- **G3 Triangulation:** source dependency groups checked; conflicts explicitly represented.
- **G4 Analytical integrity:** assumptions, uncertainty, scenario conditions and confidence recorded.
- **G5 Human review:** independent review for high-impact or high-uncertainty decisions.
- **G6 Authorization:** scope, target, requester, approver, expiry and evidence digest bound to the decision.
- **G7 Execution control:** only a separately implemented, least-privilege, approved adapter may act; default is disabled.
- **G8 Outcome verification:** result evidence, deviations and closure decision recorded.

Any failed gate yields `HOLD` or `REWORK`. `READY_FOR_REVIEW` is not approval. A successful unit test is not integration, and integration is not operational acceptance.

## 8. Early-warning framework

The framework is civilian-protection and service-resilience oriented. It must not produce tactical targeting or military operational advice.

| Domain | Indicators | Escalation basis |
|---|---|---|
| Climate / flood | Official forecasts, rainfall anomaly, river/flood warnings, road/service disruption | Official warning or verified local impact |
| Food security | IPC phase, staple prices, market availability, displacement | Published deterioration or corroborated market/service shock |
| Displacement | New arrivals, returns, shelter capacity, access to services | Verified increase or capacity threshold set by competent authority |
| Health | Facility functionality, essential supply continuity, disease surveillance notices | Official alert or verified service interruption |
| Shelter / WASH | Shelter damage, safe water availability, sanitation service continuity | Assessment showing material loss of access |
| Humanitarian access | Mission approvals, delivery interruptions, access constraints | Credible report of sustained or expanding constraints |
| Economic resilience | Inflation, exchange rates, trade and energy continuity | Material deviation from sourced baseline |

Thresholds must be calibrated by competent authorities and local datasets. This document does not invent numeric alert thresholds.

## 9. Decision register

Required fields:
`decision_id, project_id, decision_title, evidence_ids, impact_level, options_considered, recommendation, assumptions, confidence, owner_role, author_identity_ref, independent_reviewer_role, reviewer_identity_ref, approver_role, approver_identity_ref, authorization_scope, authorization_expiry, status, outcome_evidence_ids, created_at, updated_at`.\n\nIdentity references must resolve to organization-maintained identity/appointment records (for example, directory subject IDs plus role and appointment validity). Do not store passwords, tokens or unnecessary personal data in this register. The references must allow an auditor to verify that author, reviewer and approver are distinct where separation of duties is required.

Decision statuses:
`DRAFT → EVIDENCE_REVIEW → INDEPENDENT_REVIEW → AWAITING_AUTHORIZATION → AUTHORIZED → EXECUTION_PENDING → OUTCOME_REVIEW → CLOSED`.\n\n`AWAITING_AUTHORIZATION → REJECTED` (terminal for this decision version; any reconsideration creates a new, linked decision version).

An authorization is scoped, time-limited and non-transferable. No authorization may be inferred from conversational language alone for external high-impact operations.

## 10. SIN module map

1. Master Intelligence
2. Actor / public-entity Intelligence
3. Political Intelligence
4. Diplomatic Intelligence
5. Civilian Protection
6. Economic Intelligence
7. Humanitarian Logistics
8. Energy & Resources
9. Defensive Cyber Governance
10. Media & Information Integrity
11. Humanitarian Geospatial
12. Humanitarian Intelligence
13. Early Warning
14. Scenario Engine
15. Evidence & Governance

All modules use the same evidence, data-quality, review and authorization contracts.

## 11. QQQ integration

- **Strategic:** priorities, objectives, risk appetite and policy boundaries.
- **Conceptual:** evidence model, indicators, scenarios, decision logic and architecture.
- **Tactical:** bounded analyst tasks, approved data handling, tests and outcome verification.

Integration sequence:
`SIN evidence → SIN analysis → QQQ strategic decision brief → human authorization → separately controlled execution → evidence-backed outcome`.

No module may grant itself permissions, bypass review, or convert a recommendation into an action.

## 12. Acceptance criteria

A documentation or software milestone is complete only when:
- Its artifact exists at a recorded repository path and commit.
- Required schema and examples validate.
- Positive and negative tests are recorded against the exact commit.
- Review findings are dispositioned.
- Dependencies and limitations are documented.
- Human approval and operational acceptance are separately recorded where required.

### Release disposition
Default: **DRAFT / NON-AUTHORIZING / PRODUCTION HOLD**.

Promotion requires exact-head CI, independent review, authorized staging acceptance, recovery evidence, owner approval and a separately recorded release decision. No claim of live monitoring, integration, approval or production readiness is made by this specification.
