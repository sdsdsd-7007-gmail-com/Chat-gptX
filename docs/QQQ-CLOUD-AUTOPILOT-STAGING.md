# QQQ Cloud Autopilot — Supabase Staging

**Architecture ID:** QQQ-CLOUD-AUTO-001  
**Project:** `QQQ OMEGA X - STAGING`  
**Project ref:** `zwtgjmlfojeapihwkkvt`  
**Region:** `ap-south-1`  
**Database:** PostgreSQL 17.11  
**Status:** STAGING PROPOSAL INTAKE DEPLOYED; agent profile PROPOSED and inactive; production HOLD.

## 1. What is deployed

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
2. `qqq_proposal_intake_service_role_only_v2`: removes the broad PUBLIC table policy and revokes client table grants.
3. `qqq_proposal_intake_authenticated_owner_read_policy_v3`: trialled a future-safe authenticated-owner read policy; direct client table grants remained revoked.
4. `qqq_proposal_intake_service_policy_v4`: final policy restricts the table policy to backend `service_role`; no `anon` or `authenticated` table grants or policies remain. User access remains through the authenticated scoped RPCs.

The initial SQL snapshot and follow-up migration files are in `infra/supabase/`.

## 4. Verified staging checks

- Supabase project status: `ACTIVE_HEALTHY`.
- Migration ledger includes the proposal-intake migration and policy hardening follow-ups.
- Proposal intake table exists with RLS enabled.
- One proposed agent and one inactive zero-tool policy exist.
- SQL positive test: a valid low-risk proposal was accepted, a recommendation and proposal were created, and the list RPC returned that proposal.
- SQL negative test: a CRITICAL/A4 proposal without pending human approval was rejected.
- The test proposal and linked recommendation were deleted after testing.
- Final SQL counts: 0 proposals, 0 recommendation records, 0 tool grants, 0 agent runs, 0 human approval records; 1 proposed agent and 1 inactive zero-tool policy.
- Edge Function deployment metadata: ACTIVE, version 1, `verify_jwt=true`.
- Security Advisor re-check: the new proposal-intake table no longer appears in the anonymous-access warning set after policy hardening. Existing legacy `omega.*` anonymous-policy warnings remain.
- Health Advisor: zero health lints at the latest check.
- Performance Advisor: two informational findings (unindexed foreign keys and unused indexes); no automatic index changes were made.

Authenticated HTTP positive/negative request tests remain pending because an authorized caller session/token was not available to this session. The database RPC tests are not a substitute for endpoint-level tests.

## 5. Existing security findings

The broader existing database still has Security Advisor warnings on legacy `omega.*` tables where policies target PUBLIC, and leaked-password protection is disabled. These are not silently represented as resolved. They need separate review and, for the Auth setting, an agreed account-level change.

## 6. Autonomy and approvals

Cloud seed counts show:
- tool grants: 0;
- agent runs: 0;
- human approval records: 0;
- active agent policy: 0.

The agent remains PROPOSED, and policy 1.0.0 is inactive. The deployed service is therefore a protected proposal-intake component—not a continuously running research, reasoning or execution autopilot. No model provider is configured, no scheduler/worker is installed, and no general cloud tools are granted.

## 7. Remaining gates

1. Configure exact approved UI origins in `QQQ_ALLOWED_ORIGINS`.
2. Run authenticated HTTP positive/negative tests, including cross-tenant denial, using an authorized app session (do not share access tokens in chat).
3. Obtain independent review of the existing legacy RLS and Auth warnings.
4. Enable leaked-password protection only after reviewing the impact on the account's authentication method.
5. Assign an independent reviewer and record a formal decision before activating any agent policy.
6. Keep tool grants empty until every tool, operation, resource scope, expiry and approval rule is reviewed.
7. Any future model worker requires its own model-provider credential, budget and time limits, isolation, prompt-injection tests, observability, retries, cancellation, rollback and exact-version approval gates.
8. Vercel preview deployment remains blocked until the team owner approves the one-time Vercel team access request.

**Disposition:** Supabase staging proposal intake is deployed and SQL-smoke-tested. Full autonomous operation, authenticated HTTP testing, Vercel deployment, and production readiness are not complete.


## 8. Final post-hardening verification — 24 November 2026

- Supabase Security Advisor no longer reports `omega.ai_agent_proposal_intake` in the anonymous-access warning set after the v4 service-role-only policy.
- Final proposal-intake RLS policy is `qqq_proposal_service_only`, applying only to `service_role`. Direct table grants exist only for `postgres` and `service_role`; `anon` and `authenticated` have no table privileges.
- A post-hardening SQL positive test created a valid low-risk proposal, and the list RPC returned the record for the submitting principal.
- A negative test confirmed the `authenticated` role cannot query the intake table directly.
- A CRITICAL/A4 proposal without pending human approval was rejected in an earlier negative SQL test.
- The post-test proposal and linked recommendation were removed. Final counts are 0 proposals, 0 recommendations, 0 tool grants, 0 agent runs and 0 human approvals; the one proposed agent and one inactive zero-tool policy remain.
- Security Advisor still reports legacy anonymous-policy warnings on other existing `omega.*` tables and the disabled leaked-password protection setting. The new intake table is not in that anonymous-policy warning set.
- No authenticated HTTP end-to-end test has been performed; SQL RPC tests do not prove the full Edge Function path.
