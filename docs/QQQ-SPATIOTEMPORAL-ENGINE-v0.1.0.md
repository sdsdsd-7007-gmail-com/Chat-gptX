# QQQ Spatio-Temporal Intelligence Engine

Version: 0.1.0  
Status: Prototype / local-first foundation  
Branch: feature/qqq-spatiotemporal-engine-v0.1.0  
Production: HOLD

## Purpose

Provide a provider-neutral event contract linking time, optional geographic location, source provenance, version and evidence. Add a measurable learning loop. This release is a dependency-free Node.js core plus an optional local PostGIS development database.

## Modules and boundaries

| Module | v0.1.0 responsibility | Boundary |
|---|---|---|
| TIME | Validate ISO-8601 with explicit offsets; normalize to UTC; retain IANA zone | No clock synchronization service |
| GEO | Validate WGS-84 coordinates; approximate Haversine distance | No live geocoding or map feed |
| EVENT | Validate provenance, version, confidence and evidence reference | No ingestion daemon |
| DATA | JSON Schema and PostgreSQL/PostGIS table | No production migration |
| LEARNING | Calculate gain, retention, transfer and review adherence | No learner profiling |
| GOVERNANCE | Fail-closed input validation and evidence references | No authorization service |
| AUTOMATION | GitHub Actions test workflow | No always-on worker |
| RESILIENCE | Local database volume | No tested backup/restore yet |

## Event contract

- occurredAt must include Z or an explicit UTC offset.
- timeZone is an IANA identifier used for local interpretation.
- Store canonical event time as UTC timestamptz.
- Geographic data is optional; if supplied, latitude and longitude are both required and use SRID 4326.
- Confidence is optional and constrained to [0, 1].
- Source, version and evidence reference are preserved; missing evidence is never invented.

## Learning loop

1. Define one observable learning objective and rubric.
2. Run a comparable unaided baseline assessment.
3. Study trusted source material and record uncertainty.
4. Retrieve the concept without notes or AI assistance.
5. Apply it to a new but related case.
6. Receive feedback, correct misconceptions and record the correction.
7. Repeat a comparable post-test.
8. Re-test after a delay, initially 7 days.
9. Record sample size, task difficulty and assessment version.

AI output, time spent, number of prompts and amount of reading are not evidence of mastery. The learner must independently recall, explain and transfer the concept.

## KPI definitions

| KPI | Formula | Initial pilot target |
|---|---|---:|
| Learning gain | post score − baseline score | positive; baseline first |
| Relative gain | (post − baseline) / (100 − baseline) × 100 | report; no universal threshold |
| Retention | delayed recall / post score × 100 | ≥80% |
| Transfer | score on unfamiliar related task | ≥70% |
| Review adherence | completed reviews / reviews due × 100 | ≥85% |
| Confidence calibration gap | confidence − actual score | absolute gap trends downward |
| Source coverage | material claims with verified source / material claims | 100% |

Targets are pilot thresholds, not validated universal standards. Do not compare learners using one small test. Use comparable assessments and report sample size and uncertainty.

## Free-first local setup

Requires Docker and a local POSTGRES_PASSWORD environment variable. From infra/postgis:

    export POSTGRES_PASSWORD='choose-a-local-only-password'
    docker compose -f compose.yaml up -d

PostgreSQL binds to loopback at 127.0.0.1:55432. The password is not committed. The SQL migration runs only on first initialization of a fresh volume. Never expose this local database publicly or reuse its password elsewhere.

Stop the service:

    docker compose -f compose.yaml down

Removing the disposable local database volume permanently deletes development data:

    docker compose -f compose.yaml down -v

## Validation

    node --test test/qqq-spatiotemporal-core.test.mjs test/qqq-learning-kpis.test.mjs

CI runs these tests on the exact pushed commit. CI success is necessary but not sufficient for integration approval.

## Version and evidence policy

- SemVer: patch for compatible fixes, minor for backward-compatible features, major for breaking contracts.
- Pin runtime and container image versions; update only through reviewed changes.
- Each release record includes commit SHA, schema version, test run URL, test result, reviewer and decision.
- Preserve failing evidence; never rewrite a failed result as success.
- Do not store secrets, personal records or production tenant data in synthetic tests.
- Hash-linked evidence is tamper-evident, not immutable. Production-grade immutability requires separately administered retention-locked storage and independent verification.

## Known gaps / next gates

- No tenant identity, RLS or authorization policy is implemented in this prototype.
- No Supabase, Neon, Gemini, Maps or external API connection is made.
- No background schedule, cloud deployment, monitoring alert or automatic rollback is active.
- PostGIS migration, backup/restore, performance and security tests must be run before shared-environment use.
- Production remains HOLD pending tenant isolation, approval controls, independent review, backup/restore proof and accountable owner acceptance.

## Learning and development operating rule

Think → Attempt → Verify → Reflect → Apply → Re-test → Improve.

Reward evidence of independent reasoning, quality of questions, correction of misconceptions, source literacy and transfer—not speed, volume or confidence alone.
