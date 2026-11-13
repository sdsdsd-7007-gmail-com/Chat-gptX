# QQQ OMEGA X — Supabase Staging Readiness Review v1.0

**Date:** 2026-11-13  
**Environment:** `QQQ OMEGA X - STAGING`  
**Project ref:** `zwtgjmlfojeapihwkkvt`  
**Region:** `ap-south-1`  
**Postgres metadata:** 17.11.0.011  
**Disposition:** READ-ONLY INSPECTION / RESTORE NOT PERFORMED / PRODUCTION HOLD

## 1. Observed connector state

| Observation | Result | Evidence boundary |
|---|---|---|
| Project metadata | Project exists; status INACTIVE | Control-plane metadata, not database availability |
| Edge Function | `qqq-read-api`, metadata ACTIVE, version 6, `verify_jwt=true` | Registered function status does not prove active database/runtime health |
| Function source | Retrieved and inspected | Exact deployed function source from Supabase connector |
| Database table listing | Failed: database possibly not accessible | No schema/RLS conclusion can be drawn |
| Migration listing | Failed: connection terminated due timeout | Migration state UNKNOWN |
| Security advisor | Returned no lint rows | Not a complete audit while DB unavailable |
| Project URL | Available from metadata | Does not prove service health |

The project organization reports the **Free** plan. No project restore was attempted. Restore could change project availability and may have billing/operational implications; confirm owner intent and the staging recovery procedure before doing so.

## 2. Edge Function source review

The inspected v6 function:
- Allows POST and OPTIONS; rejects other methods.
- Enforces the configured CORS origin allowlist when an Origin header is supplied.
- Requires a bearer token and caps the request body at 8 KiB.
- Validates a tenant UUID, system code in Q/Z/QZ/QQQ and resource in entities/projects/kpi_observations.
- Uses `auth.getUser(token)` with a server-side service-role client and rejects absent/anonymous identities.
- Calls `qqq_read_resource` with the authenticated user ID, tenant ID, system code and resource.
- Returns generic errors for common authorization/validation failures and emits structured request IDs/log events.

### Critical review question — service-role RPC trust boundary

The function uses a service-role client for the database RPC. Supabase service-role credentials bypass ordinary RLS enforcement. Therefore, do not assume the RPC is protected by the original caller's row-level policies. The RPC must independently verify the authenticated user's active identity and membership/permission for the requested tenant, system and resource, or the implementation must be changed to preserve the end-user authorization context safely.

The user ID passed as `p_auth_user_id` originates from `auth.getUser(token)` in the inspected function, but the RPC definition, grants and membership logic were unavailable. This is a **high-priority verification requirement**, not a confirmed exploit or confirmed vulnerability.

## 3. Required database review after authorized restoration

Retrieve and inspect:
1. `qqq_read_resource` definition, owner, language, security mode, configuration and search_path.
2. All grants for the function, including PUBLIC, anon, authenticated and service_role.
3. Membership/tenant authorization tables, constraints, uniqueness and revocation semantics.
4. RLS policies and table grants for every table/view reached by the RPC.
5. Views and functions that may bypass or alter RLS; verify SECURITY INVOKER/DEFINER choices.
6. Migration history, schema versions, extensions and database role grants.
7. Audit tables, retention, append-only semantics and access to logs.

Do not add SECURITY DEFINER as a quick fix. If it is genuinely required, keep the function in a non-exposed schema, set a safe search_path, use fully qualified references, explicitly authenticate and authorize the actor, and narrow EXECUTE grants. Prefer SECURITY INVOKER where feasible.

## 4. Minimum negative and positive test matrix

| Test | Expected result |
|---|---|
| Valid active user, permitted tenant/system/resource | Only permitted rows returned |
| Valid user, tenant not owned/member | Deny; zero data |
| Supplied tenant changed to another tenant | Deny; zero data |
| Anonymous or missing bearer token | Deny |
| Inactive/revoked identity | Deny according to token/session policy |
| Unsupported system/resource | Reject before query |
| Malformed or oversized payload | Reject |
| Direct RPC invocation by anon/authenticated | Deny unless explicitly approved |
| Cross-tenant row identifiers | Deny; no IDOR/BOLA |
| Database timeout/unavailable | Fail closed; no partial success |
| Audit/logging failure | Behavior defined; do not silently report verified completion |
| Origin not allowlisted | Deny browser request |
| Repeated/high-rate requests | Apply bounded rate/quota controls |

## 5. Queue and background-task architecture (proposed, not enabled)

For future staging workflows:
- Use a durable Postgres queue such as Supabase Queues/pgmq for bounded jobs.
- Use Cron as a scheduler/trigger, not as the only record of work.
- Use an Edge Function worker with a scoped service identity and a fixed allowlist of job types.
- Record execution_id, idempotency_key, input version, attempt count, deadline, lease/visibility timeout, result, error class, evidence refs and final disposition.
- Bound concurrent workers, retries, request size, execution duration and spend.
- Move poison/repeated-failure items to a dead-letter/quarantine path.
- Provide cancellation, retry, replay protection, reconciliation and operator recovery.
- Do not expose pgmq internal tables directly. If queue APIs are exposed, explicitly configure granular role grants and RLS on exposed queue tables.

Do not create queues, cron jobs, secrets, new tables or functions until the DB is accessible, architecture is reviewed, migration is versioned, and the staging owner explicitly approves the change.

## 6. Release gates

- [ ] Project owner confirms restore intent, Free-plan limits and recovery procedure.
- [ ] Project is restored and database health is verified.
- [ ] Migration history and schema are captured at an exact timestamp/version.
- [ ] RPC source, grants, security mode and tenant checks are independently reviewed.
- [ ] RLS/grant matrix is documented and cross-tenant negative tests pass.
- [ ] Security and performance advisors run successfully against a reachable DB.
- [ ] Backup/restore and rollback drill passes.
- [ ] Queue/cron/worker pilot runs only in staging with bounded test data.
- [ ] Independent reviewer signs the exact commit/migration and staging evidence.
- [ ] Signed production approval from an approver independent of both requester and executor is bound to the exact artifact digest, version and production scope before any production promotion.

## 7. Current decision

**NO RESTORE, NO MIGRATION, NO WRITE, NO PERMISSION CHANGE, NO PRODUCTION ACTION.**

The current verified facts support project metadata visibility and an inspectable Edge Function source only. Database availability, schema, RLS, grants, RPC trust boundary and live queue/cron operation remain UNKNOWN or NOT VERIFIED.
