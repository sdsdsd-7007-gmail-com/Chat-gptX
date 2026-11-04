# QQQ OMEGA X — Tenant Identity Binding and Audit Controls

**Version:** 1.0.0-draft  
**Date:** 2026-11-03  
**Status:** proposed hardening; exact-head CI required; independent database/security review required  
**Environment:** synthetic PostgreSQL 18.6 CI only  
**Production / staging:** NOT APPROVED

## 1. Problem statement

The original 0001_omega_core.sql migration used current_setting('app.tenant_id', true) in row-level security (RLS) policies. A custom two-part PostgreSQL setting can be assigned by a session. Therefore, a role that can execute arbitrary SQL must not be allowed to choose its own tenant identity by setting that value.

The previous smoke test selected Tenant A in app.tenant_id and checked a cross-tenant insert. It did not test whether the same application role could change the setting to Tenant B and then read or mutate Tenant B data. The previous test was incomplete as an assurance test.

## 2. New migration sequence

Apply in order in a fresh isolated database on a **disposable PostgreSQL cluster**. Do not run this smoke suite on a shared PostgreSQL cluster: it creates, drops and recreates cluster-wide roles such as `omega_login_a`, which can affect other databases on the same cluster:

1. db/migrations/0001_omega_core.sql — original normalized schema and initial RLS baseline.
2. db/tests/0001_omega_core_smoke.sql — baseline relational and metric smoke tests.
3. db/migrations/0002_authenticated_tenant_binding.sql — replaces the initial tenant policies with authenticated-login binding and adds append-only audit triggers.
4. db/tests/0002_authenticated_tenant_binding_smoke.sql — negative tenant-substitution, isolation and audit mutation tests.

**Operational rule:** run migration 0002 as a PostgreSQL superuser. It creates a dedicated policy-owner role and transfers protected object ownership; ordinary CREATEROLE is insufficient for this operation. Fail early rather than allowing a partially privileged migration attempt. The isolated `NOLOGIN` `omega_app_ci` role created by the baseline smoke test is a test-only fixture and is permitted before step 3. Do not provision or connect real application login roles until migration 0002 and its configuration are installed and reviewed. Run all role-creation/drop/recreation smoke tests only on the disposable PostgreSQL cluster described above. The 0001 GUC policy is a transitional baseline, not an approved runtime authorization boundary. Do not expose the database until 0002 and its configuration are reviewed and installed.

## 3. Identity model

The new omega.current_tenant_id() function resolves a tenant using PostgreSQL session_user, not current_user, app.tenant_id, request text or model output.

- A trusted database login identity is mapped to exactly one tenant in omega.tenant_database_role. The mapping stores both the role name and its PostgreSQL catalog OID; both must match the current session login.
- The application can use SET ROLE to assume a shared least-privilege group role; session_user remains the authenticated login identity.
- An unmapped login resolves to NULL; tenant RLS policies then expose no tenant rows and reject tenant writes.
- The identity map is not readable or writable by the application group.
- The map is owned by omega_policy_owner, a non-login, non-superuser, non-BYPASSRLS role.
- The SECURITY DEFINER function uses a fixed search path, schema-qualified table reference and restricted EXECUTE permission.
- The application must not receive membership in omega_policy_owner or any schema-owner role.

This pattern requires a distinct authenticated database login identity for each tenant (or an equivalent trusted broker that preserves that tenant-specific database session identity). A shared database login for multiple tenants cannot safely identify different tenants using this mapping. If the selected pooler or gateway makes all backend sessions appear as one shared login, this approach is not applicable until a separately reviewed, cryptographically authenticated identity bridge is designed and tested.

## 4. Runtime provisioning requirements

A database administrator must provision the actual login roles and mapping through a separately controlled process:

- Create tenant login roles with LOGIN, NOSUPERUSER, NOBYPASSRLS, NOCREATEDB, and NOCREATEROLE; manage credentials through an approved identity/secret system.
- Create or select a common NOLOGIN application privilege role and grant it to each tenant login with explicit membership options. The application privilege role must not own protected tables.
- Grant USAGE on the omega schema and EXECUTE on omega.current_tenant_id() to the approved application role.
- Grant only the table operations needed by each service. The synthetic CI role's CRUD grants are test fixtures, not production permission recommendations.
- Insert or update the login-to-tenant mapping only as a trusted database administrator / policy owner. Never expose mapping-table DML or SELECT to ordinary application roles.
- Ensure no runtime role is superuser, has BYPASSRLS, owns protected tables, can assume the policy-owner role, or can modify policies/functions.
- Keep one tenant identity per authenticated database login. Never reuse a login identity for a different tenant without revoking the old mapping and closing its sessions.

Connection-pool behavior must be verified in the actual selected deployment. Pooling must not make a connection authenticated as one tenant appear as another tenant. Do not assume that transaction-pooling mode, a gateway header or a client-set custom GUC provides a trusted database identity.

## 5. Audit immutability

0002_authenticated_tenant_binding.sql adds triggers that reject UPDATE, DELETE and TRUNCATE on omega.audit_event. The existing runtime grant contract remains SELECT/INSERT only.

This is a database-level guard against accidental mutation by ordinary runtime roles; it is not tamper-proof against a superuser, table owner, migration owner or operator who can disable/drop triggers. Production audit retention still needs separately controlled export/storage, administrative separation, monitoring, backup and independent restore verification.

## 6. CI test coverage

The new smoke suite checks:

- Tenant A and Tenant B logins map to different tenants even while both use the same application privilege group.
- A deliberately changed app.tenant_id value cannot alter the authenticated tenant.
- Cross-tenant SELECT returns no rows.
- Cross-tenant UPDATE and DELETE affect zero rows.
- Cross-tenant INSERT is rejected.
- An unmapped login sees no tenant rows and cannot insert.
- The application role cannot read the tenant identity map or assume the policy-owner role.
- Runtime audit UPDATE/DELETE/TRUNCATE privileges are absent.
- Audit mutation triggers reject UPDATE, DELETE and TRUNCATE and preserve the original row.

The CI test uses SET SESSION AUTHORIZATION under the disposable CI database owner to simulate two authenticated database login identities. This is synthetic test evidence, not a test of a real identity provider, production pooler, network gateway, credential rotation, or connection broker.

## 7. Remaining independent release gates

Before any staging or production consideration:

1. Qualified independent PostgreSQL/security review of 0002 and its SECURITY DEFINER owner/search-path/privilege boundaries.
2. Review and test the real application login and role-membership model; prove no tenant identity is shared or client-selectable.
3. Test the actual database pooler and gateway under tenant switching, connection reuse and rollback.
4. Review mapping-table provisioning, role lifecycle, revocation and session termination.
5. Review per-table runtime grants; reduce the synthetic CRUD permissions to least privilege for each service.
6. Add negative tests for role inheritance, BYPASSRLS, ownership, policy-owner membership, transaction reset and deployment-specific pooler behavior.
7. Independently review the audit export, retention, backup/restore and administrative tamper boundary.
8. Run QZ-AT-007 and QZ-AT-015 in separately authorized staging, with named owners and independent QA.

**Disposition:** candidate hardening implementation only. CI passing is necessary evidence, not independent assurance or release approval. Production remains **HOLD / NOT APPROVED**.

## 8. References

- PostgreSQL 18 — customized options: https://www.postgresql.org/docs/18/runtime-config-custom.html
- PostgreSQL 18 — setting parameters and user/session SET behavior: https://www.postgresql.org/docs/18/config-setting.html
- PostgreSQL 18 — SET command: https://www.postgresql.org/docs/18/sql-set.html
- PostgreSQL 18 — current_setting and set_config: https://www.postgresql.org/docs/18/functions-admin.html
- PostgreSQL 18 — row security policies: https://www.postgresql.org/docs/18/ddl-rowsecurity.html


## 9. Historical RLS catalogue coverage at `bfffe3c` (superseded) — 2026-11-03

The smoke suite now includes a catalog-level assertion over all 18 tenant-scoped tables. At the exact PR #15 head `bfffe3ce7589e788e6896d14423fd7258987e697`, it verifies RLS and FORCE RLS are enabled, exactly one policy exists per table, the policy is named `tenant_isolation`, its command covers all operations, and both USING and WITH CHECK expressions reference `omega.current_tenant_id()`. This also detects extra permissive policies that could widen access through PostgreSQL's policy-combination behavior.

Exact-head GitHub Actions evidence:
- Workflow: QQQ OMEGA X Engineering Validation
- Run: [41712731775](https://github.com/sdsdsd7007-uxx/Chat-gptX/actions/runs/41712731775)
- Job: `validate` (126185032564)
- Result: **SUCCESS**
- Completed steps include Kubernetes/SQL invariants, migration to disposable PostgreSQL 18.6, baseline smoke tests, authenticated tenant-binding migration and tenant/audit smoke tests.

The CI result is scoped to this disposable PostgreSQL 18.6 workflow and this exact commit. It does not test a real identity provider, production pooler, runtime role graph in the target deployment, network gateway, staging environment or production. The catalog assertion is automated structural coverage, not an independent security review.

**Disposition at `bfffe3c` (superseded):** synthetic CI controls PASS at that historical exact head; independent PostgreSQL/security review NOT OBTAINED; deployment NOT APPROVED; production HOLD.


## 10. Historical exact-head CI status at `4089772` — 2026-11-04

At current PR #15 head `4089772ce69aca747048ff3c37c50f2fdeccca5b`, the connected GitHub check-run records show:

- QQQ OMEGA X Engineering Validation: [run 41803776051](https://github.com/sdsdsd7007-uxx/Chat-gptX/actions/runs/41803776051), job `validate` (126485680554): **SUCCESS**.
- Telemetry contract tests: [run 41803782999](https://github.com/sdsdsd7007-uxx/Chat-gptX/actions/runs/41803782999), Ubuntu 24.04 and Ubuntu 26.04 jobs: **SUCCESS**.
- Node contract tests: [run 41803783024](https://github.com/sdsdsd7007-uxx/Chat-gptX/actions/runs/41803783024), job `node-contract-tests` (126485703941): **SUCCESS**.
- CodeRabbit check at this head: **IN PROGRESS** when this record was written; it is automated review, not independent human approval.

These results apply only to the stated commit and reported workflow jobs. They do not establish independent PostgreSQL/security review, production identity-provider or pooler acceptance, staging acceptance, or deployment approval.

**Disposition at `4089772` (historical):** exact-head automated CI PASS for the listed jobs; CodeRabbit review IN PROGRESS; independent PostgreSQL/security review NOT OBTAINED; deployment NOT APPROVED; production HOLD.


## 11. Stacked-PR synchronization note — 2026-11-04

PR #15 depends on PR #14. PR #14 now contains the RFC 4180-compatible CSV parser and regression tests at head `999f08d3e7bf9483fc856a35648a94dc7230aec3`. PR #15's recorded base SHA remains `6f40a35601184c2797c0f3152aa08bbc76524c2d`, so its branch has not yet incorporated that parent update. CI runs at PR #15 head `2e1decebf580dcdc6eb0ae41df8461b7f5b3131e` included failures in the stacked Node/telemetry jobs; those runs must not be represented as PASS. A maintainer must refresh PR #15 from its current PR #14 base, then exact-head CI must be rerun and inspected.

No PR merge, staging change or production action is authorized by this note. Production remains HOLD.
