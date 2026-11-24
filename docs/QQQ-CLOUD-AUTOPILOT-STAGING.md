# QQQ Cloud Autopilot — Supabase Staging

**Architecture ID:** QQQ-CLOUD-AUTO-001  
**Project:** `QQQ OMEGA X - STAGING`  
**Project ref:** `zwtgjmlfojeapihwkkvt`  
**Region:** `ap-south-1`  
**Database:** PostgreSQL 17.11  
**Status:** STAGING PROPOSAL INTAKE + DAILY ASSURANCE DEPLOYED; agent profile PROPOSED and inactive; production HOLD.

## 1. Deployed components

This first cloud component reuses the existing QQQ `omega` database model. It does not create a parallel public queue or a general-purpose execution agent.

- `omega.ai_agent_proposal_intake`: stores versioned Action Card proposals, tenant, agent, linked recommendation, submitter and exact target version. The table enforces unique tenant/action IDs and fixes every record to `PROPOSED`.
- `public.qqq_submit_action_proposal`: validates caller-to-principal mapping, active tenant membership, QQQ system access, agent ownership, agent policy, evidence and Action Card fields; records a recommendation and proposal only.
- `public.qqq_list_action_proposals`: returns only proposals submitted by the authenticated principal in a tenant for which they have active QQQ access.
- Edge Function `qqq-autopilot-proposals`: deployed ACTIVE, version 1, platform JWT verification enabled.
- Seeded agent profile `QQQ-AUTOALL-PROPOSAL-INTAKE-V1`: status `PROPOSED`, autonomy `RECOMMEND_ONLY`.
- Policy `1.0.0`: inactive; high-impact approval required; external-data and personal-data access disabled; maximum tool calls per run = 0.
- Existing QQQ read API `qqq-read-api` was left unchanged.

## 2. API

Base URL: `https://zwtgjmlfojeapihwkkvt.supabase.co/functions/v1/qqq-autopilot-proposals`

- `POST`: authenticated submission of tenant, system, agent, subject-entity and Action Card v1.
- `GET`: authenticated list of up to 50 proposals for a tenant.
- `OPTIONS`: browser preflight; origin access is denied unless the exact UI origin is configured in `QQQ_ALLOWED_ORIGINS`.
- Supabase gateway JWT verification is enabled; the function also calls Supabase Auth to validate the user.
- The service-role key is used only on the server after caller authentication. It is never returned to the client.
- The database RPC independently enforces QQQ user, tenant, system, owner and policy checks.
- Invalid user → 401; invalid or oversized card → 400/413/422; unauthorized tenant/agent → 403; duplicate action ID → 409.
- No approve, execute, publish, payment, permission-grant or deploy endpoint exists.

## 3. Database migrations

The applied migration chain is versioned in the repository:

1. `20261124101223 / qqq_cloud_autopilot_proposal_intake_v1`: proposal ledger, scoped RPCs, grants, table RLS and proposed zero-tool agent profile.
2. `20261124102133 / qqq_proposal_intake_service_role_only_v2`: removes the broad PUBLIC table policy and revokes client table grants.
3. `20261124102202 / qqq_proposal_intake_authenticated_owner_read_policy_v3`: records the intermediate future-safe authenticated-owner policy; direct client table grants remained revoked.
4. `20261124102220 / qqq_proposal_intake_service_policy_v4`: final table policy is restricted to backend `service_role`; no `anon` or `authenticated` table grants or policies remain.
5. `qqq_autopilot_daily_assurance_v1`: enables `pg_cron`, creates the health-check ledger and security-definer health-check function, and schedules the daily assurance job.

The migration source files are stored under `infra/supabase/`.

## 4. Daily cloud assurance autopilot

Supabase `pg_cron` version 1.6.4 is enabled. An active database-only job is scheduled:

- Name: `qqq-autopilot-daily-health-check`
- Schedule: `0 5 * * *` UTC, equivalent to 08:00 in Kampala.
- Command: `select omega.record_qqq_autopilot_health_check();`
- Function: reads the active tenant, agent profile, inactive zero-tool policy, tool grants, run counts and RLS policy; records a PASS/HOLD/FAIL snapshot.
- It does not call a model, access external services, execute tools, alter approval state or deploy code.

The manual execution of the health-check function returned `PASS` with all seven control checks true. The scheduled job is active and the next scheduled execution has not yet occurred; no Cron run-history row existed at the verification time.

## 5. Verified staging checks

- Supabase project status: `ACTIVE_HEALTHY`.
- Proposal-intake migration and policy hardening migrations are applied.
- Proposal intake table exists with RLS enabled and only the backend `service_role` policy.
- One proposed agent and one inactive zero-tool policy exist.
- SQL positive test: a valid low-risk proposal was accepted, a recommendation and proposal were created, and the list RPC returned that proposal.
- SQL negative test: a CRITICAL/A4 card without pending human approval was rejected.
- Test proposal and linked recommendation were deleted after testing.
- Final intake counts: 0 proposals, 0 recommendations, 0 tool grants, 0 agent runs, 0 human approval records; 1 proposed agent and 1 inactive zero-tool policy.
- Edge Function deployment metadata: ACTIVE, version 1, `verify_jwt=true`.
- Security Advisor: the new proposal-intake and daily-assurance tables are absent from the anonymous-access warning set. Existing legacy `omega.*` anonymous-policy warnings remain.
- Health Advisor: zero health lints at the latest check.
- Performance Advisor: two informational findings (unindexed foreign keys and unused indexes); no automatic index changes were made.

Authenticated HTTP positive/negative request tests remain pending because an authorized caller session/token was not available. The database RPC tests are not a substitute for endpoint-level tests.

## 6. Existing security findings

The broader existing database still has Security Advisor warnings on legacy `omega.*` tables where policies target PUBLIC, and leaked-password protection is disabled. These are not silently represented as resolved. They need separate review and, for the Auth setting, an agreed account-level change.

## 7. Autonomy and approvals

Cloud seed counts show:
- tool grants: 0;
- agent runs: 0;
- human approval records: 0;
- active agent policy: 0.

The agent remains PROPOSED, and policy 1.0.0 is inactive. The deployed service is therefore a protected proposal-intake component plus daily database posture checker—not a continuously running research, reasoning or execution autopilot. No model provider is configured, no worker is installed, and no general cloud tools are granted.

## 8. Remaining gates

1. Set `QQQ_ALLOWED_ORIGINS` to exact approved web UI origins before browser integration.
2. Run authenticated HTTP positive/negative tests, including cross-tenant denial, using an authorized app session. Do not share access tokens in chat.
3. Obtain independent review of existing legacy RLS and Auth warnings.
4. Enable leaked-password protection only after reviewing impact on account authentication requirements.
5. Assign an independent reviewer and record formal approval before activating any agent policy.
6. Keep tool grants empty until every tool, operation, resource scope, expiry and approval rule is reviewed.
7. Any future model worker requires separate credentials, budget/time limits, isolation, prompt-injection tests, observability, retries, cancellation, rollback and exact-version human approval gates.
8. CircleCI Smarter Testing config is prepared in the repository, but CircleCI VCS authorization and pipeline verification are pending.
9. Vercel team access is still awaiting user-approved team authorization; preview deployment has not started.

**Disposition:** Supabase staging proposal intake and a database-only daily assurance cron job are deployed. The health-check function passed a manual execution. The agent remains PROPOSED and inactive. Production and autonomous execution remain HOLD.
