# QQQ Free Test Lab v1.0

**Status: scaffolded; execution is gated until the real QQQ source and tests are committed.**

## Purpose

Run QQQ database tests in a disposable Supabase stack on a GitHub-hosted runner. This is designed to avoid local Docker installation and avoid creating another hosted Supabase project.

## Safety boundaries

- CI starts a **local, ephemeral** Supabase stack only.
- The workflow does not link to the hosted QQQ project.
- No production JWT, service-role key, database password, or Supabase access token is needed.
- No production data is copied into CI.
- No deployment, migration push, hosted database write, or hosted function replacement is performed.
- Pull-request permissions are read-only; third-party action references are pinned to full commit SHAs.
- The test job only runs when the required project source and at least one pgTAP SQL test exist.

## Required repository source before execution

Recover and review the authentic QQQ project source into these paths:

- `supabase/config.toml`
- `supabase/migrations/*.sql` — complete, ordered migration history, including the actual QQQ schema and security migrations.
- `supabase/functions/qqq-read-api/index.ts` — the deployed function's reviewed source, not a guessed reconstruction.
- `supabase/tests/*.sql` — pgTAP tests that assert the intended schema, grants, RLS, tenant boundaries, and RPC behavior.

Do not copy secrets, production user records, JWTs, or service-role keys into this repository. Use synthetic test identities and data only.

## What the workflow does

1. Checks whether the authentic project source and pgTAP tests are present.
2. If any required source is missing, marks the run **NOT READY** and deliberately skips test execution. A skipped test is not a passing test.
3. Once ready, installs Supabase CLI **3.0.0**, starts a fresh local stack, and runs `supabase test db`.
4. Stops the local stack even when a test fails.

The CLI is pinned to a stable version because Supabase CLI v3 changes command targeting and removes or changes some v2 flags. This workflow deliberately uses local-only commands and never invokes `--remote`.

## Required test coverage before calling QQQ validated

- Migration replay from an empty local database.
- Protected schema inventory: RLS enabled and FORCE RLS where intended.
- No unintended direct API grants to `anon` or `authenticated`.
- Security-definer function ownership, fixed search paths, and EXECUTE ACLs.
- Tenant isolation: cross-tenant reads and writes denied.
- System allowlist: QQQ access allowed only where expected; Q, Z, and QZ denied for a QQQ-only principal.
- Resource allowlist and invalid-resource rejection.
- Verified Auth identity and rejection of unknown or unprovisioned users.
- Read-only behavior and maximum result-row enforcement.
- CORS allowlist behavior, including preflight and rejected origins.
- Negative tests for missing, malformed, and invalid credentials.

These tests must be written against the recovered source and expected authorization model. Do not create permissive policies just to make tests pass.

## How to run

1. Open the repository's **Actions** tab.
2. Select **QQQ Free Test Lab**.
3. Select **Run workflow**.

Until the source files above are committed, the run will report **NOT READY** and skip database tests. This is intentional.

## Version control

- Lab version: `1.0.0`
- Branch: `qqq-free-test-lab-v1`
- Initial scope: CI scaffold and readiness gate only.
- No production database or deployed Edge Function was changed.
