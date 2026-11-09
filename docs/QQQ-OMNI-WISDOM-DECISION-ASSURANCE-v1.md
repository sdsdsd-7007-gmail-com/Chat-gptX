# QQQ OMNI-WISDOM & Decision Assurance Contract v1.0

**Parent:** QQQ Super-Ultra Intelligence Ecosystem / QQQ-ACT-04  
**Integration:** cross-cutting capability; reuses the existing Intelligence, Recommendation, Evidence, QZ/ASSD and governance contracts  
**Status:** implemented offline contract prototype; no service or background agent implied  
**Release posture:** non-production; no execution authority granted

## 1. Purpose

Define a testable decision-assurance boundary between intelligence findings and human decision-making. The capability makes evidence, assumptions, stakeholders, alternatives, non-compensable constraints, uncertainty, review and recommendation disposition explicit.

The purpose is not to create a separate autonomous authority or a new collection of duplicative agents. OMNI-WISDOM is a shared contract and review capability mapped onto the existing QQQ workstreams and services.

## 2. Architecture fit and anti-duplication rule

| Existing QQQ capability | OMNI-WISDOM responsibility |
|---|---|
| SP01 Factor & Element Intelligence | Supply factor definitions, baselines, indicators and evidence references |
| SP02 Relationship Intelligence | Supply dependency, association and causal-hypothesis records with evidence labels |
| SP03/SP04 Research, Study & Testing | Supply verified sources, alternatives, counter-evidence and limitations |
| QQQ Intelligence Engine | Preserve facts, attributed claims, inferences, hypotheses and unknowns separately |
| QQQ Recommendation Engine / SP05 | Use the decision record to compare options and state a proposed disposition |
| Project Q evidence/governance | Preserve provenance, policy constraints, approval boundaries and audit references |
| Project Z / QZ assurance | Reuse telemetry, quality, risk, validation and review interfaces |
| SIN / ZX1 / Market X | Consume the same decision-assurance contract within their approved scopes |

Do not create one microservice or autonomous agent per wisdom principle. Implement as a single versioned contract, a pure validator and reusable review procedures until measured requirements justify a distinct service.

## 3. Five assurance dimensions

1. **Epistemic integrity:** evidence class, provenance, source reference, observation/retrieval time, assumptions and uncertainty.
2. **Human impact:** stakeholder groups, impact summaries, consultation status, dignity, fairness and rights/privacy gates.
3. **Consequence quality:** options, benefits, harms, dependencies and reversibility.
4. **Proportionality and stewardship:** legal, safety, sustainability and proportionality gates; baseline options include maintaining the current state or deferring.
5. **Accountability:** accountable owner role, independent review status and explicit recommendation disposition.

These dimensions are reviewable controls, not a numerical measure of moral worth. No universal Wisdom Score is defined.

## 4. Non-compensable gates

Every decision record must include all ten gate categories:

- LEGAL
- SAFETY
- HUMAN_DIGNITY
- RIGHTS_PRIVACY
- FAIRNESS
- AUTHORIZATION
- ACCOUNTABILITY
- SUSTAINABILITY
- PROPORTIONALITY
- REVERSIBILITY

A failed non-compensable gate blocks `READY_FOR_HUMAN_REVIEW`. An UNKNOWN gate on a HIGH or CRITICAL impact decision also blocks that disposition. For LOW or MEDIUM impact, an UNKNOWN gate by itself does not block `READY_FOR_HUMAN_REVIEW`; the UNKNOWN state must remain explicit and visible for the designated human decision-maker, and must never be represented as PASS. `READY_FOR_HUMAN_REVIEW` means eligible for human consideration, not approved or safe to execute. Gate categories are a closed set: extra or misspelled categories are rejected. A `NOT_APPLICABLE` result requires a written rationale. Weighted benefits or economic value cannot override a failed non-compensable gate.

## 5. Required decision record

`schemas/qqq-wisdom-decision-record.v1.schema.json` defines the static JSON shape. `src/qqq-wisdom-decision-contract.mjs` enforces additional structural and cross-reference rules:

- evidence IDs, assumption IDs, option IDs, gate IDs and gate categories must be unique;
- every evidence reference must resolve to an evidence record in the same decision record;
- at least two alternatives are required, including MAINTAIN_CURRENT_STATE or DEFER;
- all ten hard-gate categories must be present, and any additional or misspelled category is rejected;
- LOW/MEDIUM records may be presented for human review with UNKNOWN gates, but those states remain explicit; HIGH/CRITICAL records cannot be READY with any UNKNOWN gate;
- `READY_FOR_HUMAN_REVIEW` requires a selected option;
- HIGH/CRITICAL decisions require a PASS independent review with reviewer role and review reference before they can be marked READY_FOR_HUMAN_REVIEW;
- unknown impact is not silently treated as LOW;
- unrecognized fields are rejected rather than ignored.

The validator returns `canPresentForHumanReview`; it does not return `authorized`, `approved`, or `executed`.

## 6. Decision lifecycle

`DRAFT → EVIDENCE_REVIEW → WISDOM_REVIEW → NEEDS_EVIDENCE / REVISE / PAUSE / REJECT / READY_FOR_HUMAN_REVIEW`

A READY record is only eligible to be presented to the designated human decision-maker. Approval and execution remain separate processes governed by existing QQQ trusted-approval and execution controls. This validator is not an approval verifier, identity provider, cryptographic verifier, source-authenticity checker or action executor.

## 7. Separation of duties

- Analyst prepares and cites the record.
- Evidence reviewer checks provenance, independence and contradictions.
- Impact steward reviews affected parties and non-compensable gates.
- Independent reviewer examines HIGH/CRITICAL decisions.
- Human decision owner accepts or rejects the recommendation.
- Execution service, if separately implemented and authorized, verifies a signed approval bound to the exact action/version/target/environment and records outcomes.

The system must not approve its own recommendation, manufacture reviewer identities, grant permissions, bypass a gate or treat a chat instruction as a deployed external authorization.

## 8. Acceptance criteria for this offline prototype

- schema is valid JSON and declares JSON Schema Draft 2020-12;
- validator is dependency-free and deterministic for the same input;
- malformed records and unknown fields fail closed;
- duplicate IDs/categories and dangling evidence references are rejected;
- missing gate categories are rejected;
- failed non-compensable gates cannot be READY;
- HIGH/CRITICAL decisions require independent review and cannot be READY with UNKNOWN gates;
- MEDIUM decisions may be READY with UNKNOWN gates, which remain explicit for human consideration;
- no numeric Wisdom Score is used;
- tests use synthetic fixtures only;
- no network access, live data, credentials, external changes or execution occur.

## 9. Validation performed

Local Node.js test run: **12/12 passed** on the authorized files. This is local offline evidence only. Exact-head GitHub Actions must run after the proposed commit is pushed. No CI result, independent review, staging verification, production deployment or operational approval is claimed by this document.

## 10. Known limitations

The prototype validates record structure and internal references only. It cannot establish that a source is true, independent or authentic; that stakeholder consultation was meaningful; that an owner or reviewer is qualified; that a legal conclusion is correct; that an external approval is genuine; or that a proposed action is safe in a real environment. Those require separate evidence, qualified review and approved controls.

## 11. Change control

Changes to gate categories, lifecycle states, impact classes, evidence classes or permission boundaries require a versioned schema change, migration notes, regression tests, review and documented owner acceptance. Do not silently reinterpret an existing decision record under a new schema version.


## 12. Evidence and independent-review extensions

The v1.0 decision contract is extended by the following companion contracts:
- `docs/QQQ-EVIDENCE-LEDGER-v1.md` with `schemas/qqq-evidence-ledger.v1.schema.json` and `src/qqq-evidence-ledger.mjs`: provenance records, source dependency graph checks, source-origin-aware corroboration, append-only corrections/retractions and a SHA-256 hash-linked snapshot.
- `docs/QQQ-INDEPENDENT-REVIEW-v1.md` with `schemas/qqq-independent-review.v1.schema.json` and `src/qqq-independent-review.mjs`: exact-artifact review records, distinct author/reviewer identifiers, conflict declarations, scoped findings and review dispositions.
- `docs/QQQ-OMNI-WISDOM-TRUST-INTEGRATION-v1.md`: mapping into the existing QQQ trusted-execution proposal without creating a second cryptographic approval or WORM execution system.

These validators verify record structure and declared relationships only. They do not fetch or authenticate sources, verify human identities, prove reviewer competence/independence, provide trusted timestamps, sign records, write to immutable storage, authorize a decision or execute actions.

## 13. Updated end-to-end assurance boundary

`EVIDENCE SNAPSHOT → DECISION RECORD → INDEPENDENT HUMAN REVIEW → TRUSTED APPROVAL → CONTROLLED EXECUTION → OUTCOME RECONCILIATION`

The evidence ledger's hash chain requires a separately protected external head anchor for stronger tamper evidence. Before the PR #39 trust layer can consume an evidence manifest, each item must also have a verified content digest, canonical provenance digest, exact immutable object version, trusted observation time and expiry. Missing items block the adapter.

The PR #39 trusted-execution implementation remains a separate open proposal on a separate parent branch and is not inherited by this PR's base. No end-to-end integration or live approval runtime is claimed.
