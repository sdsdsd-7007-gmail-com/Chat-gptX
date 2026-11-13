# QGS Ω∞ — Database & Governance Remediation v1.2

**Status:** draft remediation candidate; not deployed  
**Database target:** PostgreSQL 17  
**Branch:** `feature/qgs-db-governance-remediation-v1.2`  
**Release posture:** **PRODUCTION HOLD**

## 1. Executive result

QGS v1.1 is a design package, not a deployed assurance service or completed audit. The source package explicitly records that the reference SQL had not been executed against PostgreSQL, no real organizational role roster had been assessed, no controlled pilot had run, independent human validation was pending, and production release remained HOLD. The original companion SQL was not present in the accessible QGS Library materials inspected for this work. Accordingly, v1.2 is a new reference baseline; it does not claim to patch an unavailable file or an existing database.

This branch adds a PostgreSQL 17 reference migration, isolated database acceptance script, fail-closed governance policy functions, JSON contracts, and exact-branch CI. It is an implementation candidate for independent review, not production authorization.

## 2. Remediation register

The v1.1 workbook labels QGR-001–QGR-012 as provisional design risks, not assessed risks of a real organization. TST-001–TST-018 are reusable audit procedures, not completed fieldwork. The following are therefore assurance gaps requiring evidence, not asserted production incidents.

| ID | Priority | Assurance gap | v1.2 response | Remaining proof |
|---|---|---|---|---|
| DB-01 | High | Reference DDL and trigger/constraint logic lacked a PostgreSQL execution record. | New PG17 reference migration and disposable integration test. | Exact-head PostgreSQL CI must pass; independent migration review and environment rehearsal still needed. |
| DB-02 | Critical | Tenant isolation had no evidence of identity-to-tenant enforcement through a real API. | FORCE RLS on all tenant tables; fail-closed context; two-tenant isolation/write-denial tests. | Trusted JWT/OIDC gateway, membership lookup and end-to-end API tests remain mandatory. |
| DB-03 | High | Runtime least-privilege roles and privileged-admin separation were not instantiated. | No application grants; PUBLIC access revoked. | Real runtime role matrix, scoped grants, MFA/PAM and access recertification. |
| DB-04 | High | Database append-only controls alone cannot withstand privileged DBA/superuser rewriting. | Append-only audit/approval records and mutation-denial test. | Independently controlled WORM/Object Lock export, signed checkpoints, trusted time and writer fencing. |
| GOV-01 | Critical | Role separation was designed but no actual people/identity roster was assessed. | Scoped role assignment, conflict declarations, independent CAPA verifier and closure authority checks. | Named appointments, verified identities, actual conflicts and access review. |
| GOV-02 | Critical | Approval was not cryptographically/action-bound in an operating service. | Approval request bound to digest/scope/expiry; active role check; self-approval rejected; 1–2 approvers. | Trusted identity provider, signer/key verification, secure executor and external audit evidence. |
| GOV-03 | High | Conflict declaration and recusal were design-only. | Unresolved conflicts block approval, CAPA verification and CAPA closure. | Real conflict declarations and independent clearance evidence. |
| GOV-04 | High | CAPA closure could be mistaken for implementation completion. | Latest PASS required for all four checks; closure actor must be separate, authorized and conflict-free. | Actual root-cause evidence, implementation evidence and later independent effectiveness test. |

## 3. Implemented candidate

### Database — `db/qgs/001_qgs_core.sql`

Relational tenant-keyed records: organizations, principals, engagements, role assignments, conflicts, versioned controls, evidence, findings, evidence links, CAPAs, CAPA verifications, approval requests/records and audit events.

Controls added:
- Composite tenant-aware keys and foreign keys; lifecycle enums and data checks.
- FORCE RLS for every tenant-scoped relation.
- No application grants; PUBLIC schema/table/sequence/function access revoked.
- Actor context required for audited writes; declared actor fields must match the transaction actor.
- Append-only audit and approval records; resolved conflict data cannot be silently altered.
- CAPA verification requires an active, scoped independent reviewer, distinct from CAPA/finding/control ownership, with no unresolved conflict.
- CAPA closure requires latest evidence-backed PASS for root cause, action implementation, evidence verification and effectiveness; closure itself requires a separate active governance/independent-review role and no conflict.
- Approval records require an active scoped role, exact request/action digest/scope, non-self approval, no unresolved conflict and valid non-backdated time. A two-approver request requires two distinct principals.
- `qgs.assert_approved_action(...)` verifies approval status, expiry, digest and exact scope immediately before a trusted executor performs the action.

**Trust boundary:** `qgs.organization_id` and `qgs.actor_id` are custom transaction context values, not identity proof. A trusted server gateway must verify identity and organization membership and set them using transaction-scoped context. Never accept them from browser input or expose direct database sessions. No application role is granted by this migration.

**Immutability boundary:** database triggers deter ordinary SQL mutation but do not protect against a privileged database owner/superuser. Independent WORM retention, signed checkpoints, trusted timestamps, writer fencing and privileged-session monitoring remain production requirements.

**Migration boundary:** this is a fresh-schema reference baseline using `CREATE TABLE IF NOT EXISTS`, not a tested in-place upgrade migration for an existing QGS database. Review and rehearse an environment-specific migration before any target use.

### Governance policy — `src/qgs/policy.mjs`

Fail-closed checks for auditor/reviewer role separation, conflict handling, exact action-bound approval, CAPA four-condition closure and release readiness. The module evaluates supplied records; it is not an identity provider, cryptographic signature verifier, authorization gateway or audit store. A release result can only be eligible for an authorized GO decision after every required evidence reference exists and open High/Critical findings equal zero.

### Contracts and automated tests

- `schemas/qgs-evidence.v1.schema.json`
- `schemas/qgs-approval.v1.schema.json`
- `test/qgs-policy.test.mjs` — **21/21 local Node tests passed**.
- `db/qgs/acceptance.sql` — synthetic PostgreSQL tests for two-tenant RLS/read/write separation, audit append-only behavior, approval threshold/self-approval, conflict blocking, independent CAPA closure and four-condition closure.
- `.github/workflows/qgs-assurance.yml` — Node policy tests plus an isolated PostgreSQL 17 migration/acceptance job.

Local verification performed: Node syntax check; Node test suite 21/21; both JSON schema files parse successfully. The authoring environment had no PostgreSQL server/client or Docker binary, so PostgreSQL execution is **not claimed locally**. The exact-head GitHub workflow result remains required evidence.

## 4. Twelve-milestone register

A milestone is not marked complete merely because its design or code exists. Status distinguishes prepared artifacts, executable candidate, runtime proof and real-world acceptance.

| Milestone | Scope | Status | Evidence / blocker |
|---|---|---|---|
| QGS-M01 | QGS-2000 control library | DESIGN COMPLETE | 60 records; source-defined vs proposed extensions distinguished. Organization-specific criteria approval remains open. |
| QGS-M02 | QGS-3000 audit procedures | DESIGN COMPLETE | Seven phases and reusable test procedures documented; no audit fieldwork claimed. |
| QGS-M03 | Evidence register/verification design | DESIGN COMPLETE | Provenance/custody design documented; actual immutable storage and retention are not connected. |
| QGS-M04 | Risk intelligence design | DESIGN COMPLETE | Twelve provisional design risk seeds; not assessed enterprise risks. |
| QGS-M05 | CAPA management | DESIGN + POLICY CANDIDATE | Four-condition and independent-verifier/closure controls implemented in candidate code/SQL; no real CAPA closed. |
| QGS-M06 | Auditor independence/governance | DESIGN + POLICY CANDIDATE | Role, conflict, approval and decision-separation logic; actual roster and delegated authority remain unverified. |
| QGS-M07 | Executive KPI dictionary | DESIGN COMPLETE | Sixteen definitions; baselines and targets require pilot data and approval. |
| QGS-M08 | Data dictionary/ERD | DESIGN COMPLETE + SQL CANDIDATE | New relational schema added; original SQL unavailable for patching. |
| QGS-M09 | Technical control plane | IMPLEMENTATION CANDIDATE | 21/21 local policy tests; schemas parse; PostgreSQL exact-head CI pending. Identity gateway, external WORM, keys, monitoring and recovery remain external work. |
| QGS-M10 | Controlled pilot audit | NOT EXECUTED | No approved organization, real population, accountable pilot sponsor, lawful evidence corpus or target environment was supplied. Synthetic CI is not an organizational pilot. |
| QGS-M11 | Independent validation | PENDING | Requires qualified independent technical/security/privacy reviewer and actual target-environment evidence. Automated tests are not independent review. |
| QGS-M12 | Operational release | **HOLD** | Requires operational owner approval, recovery exercise, privacy/legal review, pilot acceptance, findings closure and recorded authorized GO/NO-GO. |

## 5. Next acceptance sequence

1. Inspect exact-head GitHub Actions results; repair and rerun any database or policy test failure.
2. Obtain independent schema, SQL security, RLS and governance review.
3. Build and independently test the trusted identity-to-tenant gateway; test all four data operations across tenants using real API paths.
4. Define real non-owner runtime roles and least-privilege grants; test every exposed view and function as those roles.
5. Deploy external immutable evidence retention, signed checkpoints, trusted time, clock-drift alerts and writer fencing.
6. Rehearse backup/restore, rollback, incident response and workload performance against approved RTO/RPO/SLO.
7. Appoint governing authority, operational owner, auditors, custodians and CAPA owners; verify actual conflicts and approval delegation.
8. Run a scoped, lawfully handled pilot; retest findings and close CAPAs only after all four independent conditions pass.
9. Complete independent validation and record formal GO/NO-GO.

## 6. Explicit non-actions

No live database, Supabase project, identity provider, cloud account, evidence store, customer dataset or production workload was connected or changed. No credentials, grants, deployment, autonomous write service, organizational audit, real finding closure or certification decision was created. The branch does not authorize applying the SQL to production.

## 7. Decision

**Submit this branch as a draft remediation candidate for independent review only.** A CI pass is necessary but not sufficient. Merge is not permission to apply this migration to production. The database runtime, trusted identity gateway, independent external evidence protection, actual governance appointments, pilot, recovery testing and formal operational decision remain release blockers.

**Production remains HOLD.**
