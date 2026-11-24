# QQQ Cloud Autopilot Foundation — Staging
**Architecture ID:** QQQ-CLOUD-AUTO-001  
**Environment:** Existing Supabase project `QQQ OMEGA X - STAGING`  
**Baseline:** 2026-11-24  
**Status:** VERSIONED IMPLEMENTATION PREPARED; cloud migration and function deployment pending project readiness verification. Production remains HOLD.

## 1. Purpose

Provide a first hosted QQQ cloud control-plane component for capturing, validating and retrieving action proposals. The service is a controlled proposal queue, not an autonomous execution agent.

## 2. Components

- `infra/supabase/qqq_action_queue.sql`: repeatable SQL definition for the proposal table, constraints, grants and row-level security.
- `supabase/functions/qqq-autopilot-queue/index.ts`: authenticated Edge Function supporting proposal submission and per-user retrieval.
- `schemas/qqq-action-card.v1.schema.json`: versioned Action Card JSON Schema.
- `scripts/validate_qqq_contracts.py`: Draft 2020-12 schema and policy validation.
- `examples/qqq-action-card.example.json`: illustrative proposal only.

## 3. Security model

- Edge Function JWT verification remains enabled.
- The function verifies the caller through Supabase Auth.
- The function uses the caller's user-scoped client; no service-role or secret key is used by the function.
- Postgres RLS restricts reads and inserts to the authenticated owner.
- The table grants no update or delete access to authenticated users.
- Every row is fixed to `queue_state = proposed`; high/critical risk and A4 proposals must carry pending approval.
- Duplicate submissions by the same user/action ID are rejected by a unique constraint.
- The function limits request size and result count, and returns no provider error details.
- Proposals are untrusted input; no stored proposal is executed by this service.

## 4. API contract

Endpoint: `/functions/v1/qqq-autopilot-queue`

- `POST` with `{ "action_card": <QQQ Action Card> }` creates a proposal.
- `GET` returns at most 50 proposals owned by the current authenticated user.
- `OPTIONS` handles browser preflight.
- Requests without a valid user JWT are rejected.
- Duplicate action IDs return HTTP 409.
- Invalid proposal content returns HTTP 422.
- No approve, execute, deploy, payment, permission-grant, or external communication route exists.

## 5. Operational boundaries

The first service is an authenticated proposal intake and retrieval component. It does not call an LLM provider, crawl public websites, run arbitrary code, modify cloud infrastructure, dispatch other agents, or execute a task queue. Those require separate integrations, source contracts, budgets, independent security review and explicitly authorized credentials.

The Supabase project is a staging resource. Verify its status, migration state, function deployment, RLS advisors and authenticated positive/negative tests before marking this component STAGING-VERIFIED. Do not use production data or secrets for tests.

## 6. Required cloud acceptance tests

1. Unauthenticated function request returns 401 at the gateway or function.
2. Authenticated valid low-risk proposal is stored as `proposed`.
3. A user can list only their own records.
4. A request from a different user cannot read the original user's records.
5. Duplicate action ID for the same user returns 409.
6. Invalid action IDs, missing evidence, invalid status and oversized bodies are rejected.
7. High/critical or A4 proposals without pending approval are rejected.
8. High/critical or A4 proposals are never promoted or executed by this function.
9. Authenticated users cannot update or delete queue rows.
10. Security Advisor reports no unresolved critical finding in the scope of this change.

## 7. Deployment record

- Supabase project `zwtgjmlfojeapihwkkvt`: restoration requested successfully on 2026-11-24; last observed status was `COMING_UP`.
- Organization plan reported as Free.
- Database migration: pending until the project reports `ACTIVE_HEALTHY`.
- Edge Function deployment: pending until database schema and function tests are ready.
- Vercel team scope authorization: requires a user-approved one-time access grant; project inspection could not continue before that approval.
- No production deployment is approved or claimed.
