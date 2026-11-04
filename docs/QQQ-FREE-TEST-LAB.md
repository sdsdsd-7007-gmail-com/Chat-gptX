# QQQ Free Test Lab v1.0.1

**Status: private-repository scaffold; execution remains blocked until authentic source, a reviewed migration manifest, and QQQ-specific tests are committed.**

## Purpose

Run QQQ database tests in a disposable Supabase stack on a GitHub-hosted runner. This avoids linking to or writing to the hosted QQQ project.

## Safety boundaries

- CI starts a local, ephemeral Supabase stack only.
- The workflow does not link to the hosted QQQ project.
- No production JWT, service-role key, database password, or Supabase access token is needed.
- No production data is copied into CI.
- No deployment, migration push, hosted database write, or hosted function replacement is performed.
- Pull-request permissions are read-only; third-party action references are pinned to full commit SHAs.
- A missing or invalid source/manifest/test input fails the required preflight job. It is never reported as a test pass.

## Required repository source before execution

Commit only authentic, reviewed source:

- Before committing or pushing recovered source, re-verify that the repository is private.
- Complete a privacy review of recovered source before committing or pushing it.
- `supabase/config.toml`
- `supabase/migrations/*.sql` — complete, ordered migration history.
- `supabase/functions/qqq-read-api/index.ts` — reviewed deployed-function source.
- `supabase/tests/**/*.sql` — pgTAP tests for the intended authorization model.
- `supabase/qqq-migration-manifest.json` — reviewed source manifest.

Do not copy secrets, production user records, JWTs, or service-role keys into this repository. Use synthetic test identities and data only.

## Reviewed migration manifest contract

The workflow requires `supabase/qqq-migration-manifest.json` with:

- `schema_version: 1`
- `project: "QQQ"`
- `review_status: "approved"`
- nonempty `reviewed_by`, `review_reference`, and `reviewed_at`
- a nonempty `migrations` array; each entry has `version`, `file`, and lowercase SHA-256 `sha256`.

Every SQL migration under `supabase/migrations/` must appear exactly once in the manifest, and its bytes must match the recorded SHA-256. The manifest is provenance metadata, not a substitute for an independent security review or signed release approval. Do not mark it approved until a maintainer has compared the original source and documented the discrepancy disposition.

## QQQ-specific test discovery

The preflight searches recursively beneath `supabase/tests/` for SQL files. At least one QQQ-specific test must contain a comment marker:

```sql
-- QQQ_TEST_SUITE: qqq-read-api
```

The marker is only a discovery guard. The test itself must assert real QQQ behavior; an unrelated or empty test must not be used to satisfy readiness.

## What the workflow does

1. Requires the authentic project config and deployed function source.
2. Validates the reviewed manifest metadata and exact migration inventory/hashes.
3. Recursively discovers SQL tests and requires a QQQ-specific marker.
4. Fails the preflight check if any requirement is missing or inconsistent.
5. Only after preflight passes, installs Supabase CLI 3.0.0, starts a fresh local stack, and runs `supabase test db`.
6. Stops the local stack even when a test fails.

The workflow uses local-only commands and never invokes `--remote`.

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

Tests must be written against the recovered source and expected authorization model. Do not create permissive policies just to make tests pass.

## Version control

- Lab version: 1.0.1
- Branch: `qqq-free-test-lab-v1`
- Scope: hardened readiness gate and documentation; authentic database source is not yet included.
- No production database or deployed Edge Function was changed.
