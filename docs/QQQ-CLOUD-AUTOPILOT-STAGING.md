# QQQ Cloud Autopilot — Supabase Staging

**Architecture ID:** QQQ-CLOUD-AUTO-001  
**Project:** `QQQ OMEGA X - STAGING`  
**Project ref:** `zwtgjmlfojeapihwkkvt`  
**Region:** `ap-south-1`  
**Database:** PostgreSQL 17.11  
**Status:** STAGING PROPOSAL INTAKE + DAILY ASSURANCE DEPLOYED; agent profile PROPOSED and inactive; production HOLD.

## 1. Deployed components

This first cloud control-plane component reuses the existing QQQ `omega` database model. It does not create a parallel public queue or general-purpose execution agent.

- `omega.ai_agent_proposal_intake`: stores versioned Action Card proposals, tenant, agent, linked recommendation, submitter and exact target version. Every record is fixed to `PROPOSED`.
- `public.qqq_submit_action_proposal`: validates caller-to-principal mapping, active tenant membership, QQQ system access, agent ownership, policy and proposal content; records a recommendation and proposal only.
- `public.qqq_list_action_proposals`: returns only proposals submitted by the authenticated principal in a tenant for which they have active QQQ access.
- Edge Function `qqq-autopilot-proposals`: deployed ACTIVE, version 3, platform JWT verification enabled.
- Agent `QQQ-AUTOALL-PROPOSAL-INTAKE-V1`: status `PROPOSED`, autonomy `RECOMMEND_ONLY`.
- Agent policy `1.0.0`: inactive; high-impact approval required; external-data and personal-data access disabled; maximum tool calls per run = 0.
- Existing QQQ read API `qqq-read-api` remains ACTIVE version 7 and unchanged.

## 2. API contract

Base URL: `https://zwtgjmlfojeapihwkkvt.supabase.co/functions/v1/qqq-autopilot-proposals`

- `POST`: authenticated submission of tenant, system, agent, subject-entity and Action Card v1.
- `GET`: authenticated listing of up to 50 proposals for a tenant.
- `OPTIONS`: browser preflight; browser origins are denied unless the exact UI origin is configured in `QQQ_ALLOWED_ORIGINS`.
- Supabase gateway JWT verification is enabled; the function additionally verifies the caller with Supabase Auth.
- The service-role key is used only server-side after caller authentication; it is never sent to clients.
- SQL RPCs independently verify user/principal mapping, tenant membership, system grant, agent ownership and policy.
- Invalid user → 401; invalid/oversized card → 400/413/422; unauthorized tenant/agent → 403; duplicate action ID → 409; database schema/constraint violation → 422.
- No approve, execute, publish, payment, permission-grant or deploy endpoint exists.

## 3. Database schema validation

Supabase extension `pg_jsonschema 0.3.3` is enabled in the `extensions` schema.

The database validation runs were performed against the exact versioned schemas and examples from this repository:

| Contract | Draft 2020-12 schema meta-validation | Valid example | Invalid negative fixture |
|---|---|---|---|
| Standards registry | PASS | PASS | REJECTED as expected |
| Knowledge DNA | PASS | PASS | REJECTED as expected |
| Action Card | PASS | PASS | REJECTED as expected |

The proposal ledger now has a database CHECK constraint validating every Action Card against `schemas/qqq-action-card.v1.schema.json`, plus constraints binding `action_id` and `target_version`, candidate-only state, no pre-approved cards, and pending human approval for high/critical/A4 proposals.

Additional database smoke tests:
- Complete example Action Card accepted as a proposal and returned by the owner-scoped list RPC.
- An otherwise valid card with required `traceability` omitted was rejected by the database JSON Schema CHECK.
- Test proposal and linked recommendation were deleted after the checks.

These are direct database/RPC tests; they do not replace authenticated HTTP tests or the CI pipeline test.

## 4. Database migrations

Latest applied staging migration chain:

1. `20261124101223 / qqq_cloud_autopilot_proposal_intake_v1`: proposal ledger, scoped RPCs, grants, RLS and proposed zero-tool agent.
2. `20261124102133 / qqq_proposal_intake_service_role_only_v2`: removes broad PUBLIC table policy and revokes client table grants.
3. `20261124102202 / qqq_proposal_intake_authenticated_owner_read_policy_v3`: records intermediate owner-read policy experiment; direct client grants remained revoked.
4. `20261124102220 / qqq_proposal_intake_service_policy_v4`: final table policy is service_role-only; anon/authenticated have no direct table grants or policies.
5. `20261124103433 / qqq_autopilot_daily_assurance_v1`: creates the daily assurance ledger, function and Cron job.
6. `20261124103839 / qqq_enable_pg_jsonschema_contract_validation_v1`: enables pg_jsonschema.
7. `20261124103914 / qqq_action_card_database_schema_guard_v1`: installs the Action Card schema and proposal-policy CHECK constraints.

Migration source files are stored under `infra/supabase/`.

## 5. Daily cloud assurance autopilot

Supabase `pg_cron` version 1.6.4 is enabled. One active database-only job is scheduled:

- Name: `qqq-autopilot-daily-health-check`
- Schedule: `0 5 * * *` UTC, equivalent to 08:00 Kampala time.
- Command: `select omega.record_qqq_autopilot_health_check();`
- Function: reads active tenant, proposal-table RLS, service-role policy, proposed agent, inactive zero-tool policy, tool grants and run counts; records a PASS/HOLD/FAIL snapshot.
- It does not call a model, contact external services, execute tools, change approvals or deploy code.

Manual invocation at 2026-11-24 10:44:43 UTC returned `PASS` with all seven checks true (record `f8567f1d-bcc0-4ee4-8180-4479adef2ac8`). One record was written to `omega.qqq_autopilot_health_check`. The Cron job is registered and active. At the time of verification, the Cron run-history table had no scheduled-run row yet; the first scheduled execution still needs confirmation.

## 6. Verified staging state

- Supabase project status: `ACTIVE_HEALTHY`.
- Proposal table and daily assurance table exist with RLS enabled.
- The proposal intake and daily assurance tables are absent from current anonymous-access Security Advisor findings.
- Edge Function `qqq-autopilot-proposals`: ACTIVE version 3, `verify_jwt=true`.
- SQL positive and negative proposal/schema tests passed.
- Final ledger counts after cleanup: 0 proposals, 0 recommendation records, 0 tool grants, 0 agent runs, 0 human approvals.
- One proposed agent and one inactive zero-tool policy remain.
- Health Advisor: zero health lints at latest check.
- Performance Advisor: informational findings include 194 unindexed foreign keys and 54 unused indexes; no automatic index changes were made.

Authenticated HTTP positive/negative request tests remain pending because an authorized caller session/token was not available to this session. Do not share access tokens in chat.

## 7. Existing security findings

The broader existing database still has Security Advisor warnings on legacy `omega.*` tables with policies that include PUBLIC, and leaked-password protection is disabled. Those pre-existing findings are not represented as resolved by the new proposal table changes. They need separate review and an agreed Auth-setting change.

## 8. Autonomy and approvals

Current verified counts:
- active tool grants: 0;
- agent runs: 0;
- human approval records: 0;
- active agent policies: 0.

The agent remains PROPOSED and policy 1.0.0 is inactive. The deployed services are a protected proposal-intake API plus a daily database-only posture check—not a continuously running research, reasoning or execution autopilot. No model provider, worker, scheduler-triggered model call, or general cloud tool grant is installed.

## 9. Remaining gates

1. Set `QQQ_ALLOWED_ORIGINS` to exact approved UI origins before browser integration.
2. Run authenticated HTTP positive/negative tests, including cross-tenant denial, with an authorized app session.
3. Confirm the first scheduled Cron run appears in `cron.job_run_details`.
4. Obtain independent review of existing legacy RLS and Auth warnings.
5. Enable leaked-password protection only after reviewing the impact on the account's authentication method.
6. Assign an independent reviewer and record formal approval before activating any agent policy.
7. Keep tool grants empty until every tool, operation, resource scope, expiry and approval rule is reviewed.
8. Any future model worker requires separate credentials, budgets/timeouts, isolation, prompt-injection tests, observability, retries, cancellation, rollback and exact-version human approvals.
9. **Exact-head CI refresh — 2026-11-24:** PR #70 HEAD `44c3182f330fbc16b124be90a08350bdcc8fbcea` has GitHub Actions run #1968 (`45377979140`) failed; job `138389218592` returned no step summaries and log retrieval returned Azure `BlobNotFound` (404). No application test failure or root cause is established. CircleCI status `ci/circleci: qqq-contracts` is now `FAILURE` (not PENDING); the available connection did not provide job logs.
10. **Related PR evidence:** exact-head GitHub Actions runs for PR #42 (#843) and PR #43 (#47 QGS assurance; #864 QZ contracts) passed their listed jobs. PR #51 (#52 workflow) and PR #55 (#10 evidence validation; #1385 QZ contracts) have failed runs with no step summaries returned. PR #44, #46 and #67 also have failed jobs without step summaries. These results apply only to their exact heads and do not establish application test failures where steps/logs are absent.
11. **PR #54 trigger gap:** current head `cb14535bb57664ca4d5fdb506ccf885a4b6ac661` has no PR-associated workflow run returned. Its base branch is `feature/qqq-secure-gateway-v1.2.2`, while that base's QZ workflow limits `pull_request.branches` to `main`; its push filter covers `feature/**`, not the PR head's `fix/**` branch. Thus the current workflow filters do not cover this PR's base/head combination. PR #54 is also reported non-mergeable; resolve the base/branch relationship and enable an explicit validation route before considering acceptance.
12. **Vercel:** project access still returns 403 for the connected team scope. Team authorization is required before project inspection or a Preview deployment. No Preview or Production deployment was created.
13. **Scheduled Cron:** job `qqq-autopilot-daily-health-check` is active at 08:00 Kampala. Manual checks passed at 10:44:43 UTC and 11:56:29 UTC; scheduled run history remains empty, so the first scheduled run is NOT YET VERIFIED.
14. **Security snapshot:** Health Advisor has zero lints. Security Advisor currently reports 14 informational RLS-enabled/no-policy findings, PUBLIC-role policy warnings on legacy `omega.*` and `cron.*` objects, and disabled leaked-password protection. Performance Advisor reports 194 unindexed foreign keys and 54 unused indexes. These findings require impact review; no legacy RLS/Auth/index settings were changed.

**Disposition:** Supabase staging proposal intake, database Action Card schema guards, and a daily database-only assurance Cron job are deployed. Database schema positives/negatives passed and the manual assurance invocation passed. The agent remains PROPOSED and inactive. Production and autonomous execution remain HOLD.
