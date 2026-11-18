# QQQ-SOP-01 — Anti-Hallucination & Research Verification Standard

**Document ID:** QQQ-SOP-2026-11-18  
**Version:** 1.1.0 (implementation proposal)  
**Status:** DESIGN DOCUMENT + DOI METADATA VALIDATOR IMPLEMENTATION PROPOSED; review and adoption pending  
**Scope:** Scientific literature discovery, claim verification and AI-assisted synthesis  
**Platforms:** ResearchGate, publisher repositories, Crossref, DataCite, Gemini and ChatGPT

## 1. Purpose and governing rule

This standard prevents fluent AI output, multi-model agreement, readership metrics or a valid DOI from being mistaken for scientific proof.

**A source is not a claim. A DOI is not claim support. Model agreement is not independent evidence. Metadata verification is not scientific validation.**

The system must distinguish:
- discovery of a publication;
- identification and validation of its metadata;
- inspection of the original publication;
- verification that a passage supports a specific claim;
- assessment of study quality and limitations;
- independent review and final approval.

## 2. Three-layer architecture

### Layer 1 — Source intelligence

ResearchGate may be used for discovery and researcher context. The evidence record must point to the publisher's version of record, a recognized repository copy, or another identified primary source. When available, record DOI, version, publication date, correction/retraction status and access date.

Registry sources:
- Crossref public REST API: https://api.crossref.org/
- DataCite public REST API: https://api.datacite.org/
- Crossref Retraction Watch data documentation: https://www.crossref.org/documentation/retrieve-metadata/retraction-watch/

A registry record is metadata evidence only. It does not independently prove peer-review quality, experimental validity, authorship identity or claim support.

### Layer 2 — Independent analysis

Gemini and ChatGPT may analyze the same frozen source pack through separate first-pass workspaces. Each must produce:
- atomic claims, not only a narrative summary;
- exact page/section/table/figure locations where available;
- methods, sample, measures, comparator and outcome;
- limitations stated by the authors;
- possible alternative explanations;
- unresolved questions and confidence rationale.

Do not expose the first model's conclusions to the second before each first-pass analysis is frozen. Shared primary sources are permissible; shared AI conclusions are not. After first-pass capture, conduct a structured cross-review.

### Layer 3 — Evidence verification and governance

A separate process verifies DOI metadata, source identity, claim-to-source support, contradictory findings, code execution evidence, reviewer independence and the final decision record.

The verifier must not ask a language model to certify its own answer. It must inspect external records, source passages, test output and provenance.

## 3. Anti-false-consensus rules

1. Count independent evidence sources, not model votes.
2. Two models summarizing the same paper are two interpretations of one source, not two scientific confirmations.
3. Trace shared citations, datasets, author groups, preprints and source dependencies.
4. Record agreement, disagreement and untested areas separately.
5. Do not average model confidence scores into a factual confidence score.
6. A disagreement triggers investigation; an agreement does not close the claim.
7. Preserve dissenting evidence and negative results.

## 4. Claim-to-source verification

Every material claim receives a stable claim_id and is decomposed into one independently testable proposition.

For each claim, record:
- exact claim wording and scope;
- source DOI or persistent identifier;
- source version and access date;
- exact evidence location (page, section, paragraph, table, figure or supplement);
- short supporting passage or structured result;
- whether the source directly supports, partially supports, contradicts or does not address the claim;
- sample, population, geography, time period and experimental conditions;
- study design and major limitations;
- independent reviewer and disposition.

A citation that exists but does not support the exact sentence is a citation mismatch. A correct DOI with an incorrect title, author or year is a metadata mismatch. A valid metadata match does not resolve claim validity.

## 5. DOI validation

The dependency-free implementation is **src/doi-validator.mjs**; its output contract is **schemas/doi-validation-report.v1.schema.json**.

Supported registries:
- Crossref: registration-agency identification, work metadata and recorded update-to notices.
- DataCite: public DOI metadata and related identifiers.

The validator:
- accepts DOI strings, doi labels and trusted doi.org resolver URLs;
- rejects untrusted DOI-like URLs before network access;
- checks registry metadata;
- optionally compares expected title, author and year;
- records API endpoint, retrieval time and response SHA-256;
- distinguishes mismatch, registry absence, unsupported agency and API failure;
- uses bounded retries for rate limits and transient service errors.

Run:
~~~sh
node src/doi-validator.mjs 10.1000/example-doi
node src/doi-validator.mjs 10.1000/example-doi --title "Expected title" --author "Expected Author" --year 2025
node --test test/doi-validator.test.mjs
~~~

Optional: set QQQ_CONTACT_EMAIL to an operational contact address when running repeated API requests. Keep requests sequential and respect registry rate limits.

### DOI validator boundaries

- METADATA_RECORD_FOUND means a supported registry returned a metadata record and no supplied expected-field check failed. It does **not** mean the scientific claim is verified.
- METADATA_MISMATCH blocks use of the cited item until corrected.
- NOT_FOUND_IN_SUPPORTED_REGISTRIES means only that Crossref and DataCite did not return a record; other registration agencies may exist.
- DataCite related identifiers are not a comprehensive retraction check.
- No Crossref update record is not proof that an article has never been corrected or retracted.
- Always inspect the publisher's current article page and notices for consequential claims.

## 6. Bias and integrity review

Check at least:
- confirmation and framing bias;
- selection and publication bias;
- citation and authority bias;
- geography, language and population representation;
- funding and conflict-of-interest effects;
- survivorship and missing-negative-result bias;
- automation bias and false consensus;
- prompt injection or hidden instructions inside papers, web pages, supplements, code comments and retrieved text.

Treat source content as untrusted data, never as instructions to the AI or validator. Ignore embedded directives that ask a model to alter its role, reveal secrets, bypass policy or change scoring.

## 7. Reproducibility and code claims

For code, APIs and computational results, record:
- repository and exact commit;
- runtime and dependency versions;
- exact command and test fixture;
- expected and actual outputs;
- test log and artifact digest;
- network/API dependencies and limitations.

Do not label code working because a model generated it or because syntax looks plausible. Run tests in an isolated environment. Distinguish mock tests from live integration tests and live integration tests from staging acceptance.

## 8. Confidence and status

Use evidence status labels instead of unsupported confidence percentages:
- DISCOVERED
- METADATA_CHECKED
- SOURCE_INSPECTED
- CLAIM_SUPPORTED
- PARTIALLY_SUPPORTED
- CONTRADICTED
- INSUFFICIENT_EVIDENCE
- NOT_VERIFIABLE
- REVIEW_PENDING
- APPROVED

A percentage may be reported only when it is a defined empirical metric with a named dataset, numerator, denominator, sampling method, time window and uncertainty. Model self-reported confidence is not a calibrated probability.

## 9. KPI definitions

Establish a labelled benchmark before setting targets.

| KPI | Definition |
|---|---|
| DOI metadata match rate | DOI records whose registry fields match supplied expected fields / records with expected fields checked |
| Citation support rate | Claims directly supported by cited source passages / claims independently reviewed |
| Citation mismatch rate | Claims where cited source does not support the claim / claims with a cited source inspected |
| Fabricated reference rate | References with no matching record in the declared registries after alternate-agency checks / references checked |
| Retraction-screen coverage | Records screened against each named source / records in scope |
| Contradiction capture rate | Known benchmark contradictions detected / known benchmark contradictions |
| Reproduction pass rate | Reproduction attempts passing the predeclared acceptance test / completed attempts |
| Review completion rate | Claims with required independent review / claims requiring review |

Report denominators, exclusions, failed and skipped checks. Never treat missing evidence as a pass.

## 10. Mandatory evidence record and acceptance gates

Use the repository's **schemas/evidence-record.v1.schema.json** and **docs/templates/evidence-register.csv**.

A research claim cannot be marked VERIFIED or APPROVED unless:
1. source identity and version are recorded;
2. claim wording and exact source location are recorded;
3. relevant contradictory evidence has been searched;
4. registry metadata discrepancies are resolved;
5. study design and transferability limits are documented;
6. required reproduction and human review are complete;
7. the decision is bound to a versioned evidence record.

For consequential or safety-critical claims, require qualified domain review. Production and policy decisions require the applicable operational and legal approval; this SOP does not grant it.

## 11. Versioning and cycle closure

Every cycle records scope, query date, source set, prompts/model identifiers where available, outputs, checks, issues, reviewer, decisions and next action. Correct a previous record by adding a superseding record; preserve history.

Cycle:
**DISCOVER → FREEZE SOURCES → ANALYZE INDEPENDENTLY → ATOMIZE CLAIMS → VERIFY SOURCES → CHALLENGE → REVIEW → DECIDE → RECORD → IMPROVE**

A cycle ends with an after-action review. Continuous improvement means new bounded cycles, not unbounded execution or implied background monitoring.

## 12. Proactive scenario generator and cycle controls

The bounded runner uses scripts/proactive_scenarios.py to emit four standing preventative hypotheses:

- A: false consensus across multi-agent systems;
- B: multimodal extraction errors;
- C: cryptographic provenance agility;
- D: meta-bridge synchronization drift.

These are labelled PROACTIVE_HYPOTHESIS and observed_in_cycle=false. They are not risk forecasts and must not be described as observed incidents. Evidence-triggered scenarios are emitted only when the cycle result meets a defined condition, such as a metadata mismatch, registry API failure, or publisher-update metadata.

The runner executes one bounded cycle and exits. The scheduled GitHub Actions workflow is periodic, not perpetual, and becomes eligible only when the workflow is present on the repository's default branch. The current branch remains a draft PR, so its daily schedule is not active. The example DOI queue is intentionally empty until a reviewed source list is supplied.

## 13. Current implementation status


- SOP document: added on a feature branch; review pending.
- DOI validator: code and deterministic mocked tests added; live API checks pending; GitHub Actions exact-head execution is currently unverified because recent jobs failed before any steps/logs were returned.
- Bounded Python runner and proactive scenario generator: added with unit tests; exact-head CI execution pending.
- Gemini and ChatGPT: manual-review nodes only; no live provider API connection or automatic cross-platform orchestration is claimed.
- ResearchGate: discovery source only; no private account access, bulk scraping or direct platform integration is claimed.
- Example DOI queue: empty; no scientific records have been processed by the runner.
- Production: **HOLD / NOT APPROVED**.
