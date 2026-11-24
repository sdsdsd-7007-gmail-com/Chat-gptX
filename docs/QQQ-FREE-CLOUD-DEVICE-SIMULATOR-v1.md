# QQQ Free-First Cloud Device Simulator & Assurance Supervisor

**State:** implementation scaffold tested locally; cloud deployment NOT performed.

## Purpose

A no-cost, bounded proving ground for a smart-autopilot architecture using a Cloudflare Worker, SQLite-backed Durable Object and a virtual ESP32. This is separate from production QQQ services.

## Components

- Cloud edge supervisor: one Cloudflare Worker with one daily Cron Trigger, 0 5 * * * UTC (08:00 Kampala).
- Durable evidence store: one SQLite-backed Durable Object, synthetic-only readings, event-ID deduplication, seven-day retention and a 20-event/minute demo-device limit.
- Virtual device: generic ESP32 sketch sends synthetic temperature, humidity and illuminance values through Wokwi Virtual Wi-Fi.
- Guardrails: one allowlisted device ID, SIMULATION environment only, three bounded measurement fields, strict timestamp window and 2 KiB request limit.
- Read-only routes: /healthz and /simulator/events. Demo ingest route: /simulator/ingest.
- Cron heartbeat proves only that this Worker's scheduled handler ran; it does not prove Supabase or QQQ health.

## Local verification

Node.js test run: 12 passed, 0 failed. Tests cover schema validation, device allowlist, timestamp and range rejection, production-environment rejection, route behavior and scheduled heartbeat handling.

These tests do not emulate a deployed Cloudflare runtime or prove cloud storage, QQQ staging acceptance or production readiness.

## Free-tier deployment approach

Cloudflare Workers Free is the proposed edge host. Current documented quotas include 100,000 requests/day, 10 ms CPU per request, up to five Cron Triggers per account and limited SQLite-backed Durable Objects. This design uses one Worker, one Cron Trigger and one Durable Object.

Wokwi Community is listed at EUR 0/month for open-source projects, unlimited simulations and public projects. Do not upload private QQQ source, confidential architecture, production records or secrets to a public Wokwi project. Only the generic synthetic device sketch belongs there.

The existing Supabase staging project remains the authoritative QQQ staging system and is not changed by this simulator. Supabase Free projects can pause after a week of low activity. GitHub Actions hosted-runner usage for private repositories depends on account plan quotas; excess may be billed.

## Deployment status and required action

No Cloudflare account connector or deployment authorization is currently available in this session. A user must authorize their Cloudflare account and deploy manually. No API token or secret has been requested or stored.

After deployment, verify: health endpoint reports SIMULATION_ONLY; an actual scheduled heartbeat is stored; a synthetic device event is accepted and read back; replaying the same event ID is deduplicated; production-like IDs, unexpected fields, stale timestamps and PRODUCTION environment are rejected.

## Non-goals and release gates

This starter does not connect to Supabase proposal RPCs, grant permissions, create approvals, call LLM APIs, control real hardware or deploy production services. Do not extend it to actual devices or QQQ data until authentication, authorization, privacy, abuse controls, independent security review, recovery testing and staging acceptance are complete.

## Official references

- https://developers.cloudflare.com/workers/platform/limits/
- https://developers.cloudflare.com/workers/platform/pricing/
- https://developers.cloudflare.com/workers/runtime-apis/handlers/scheduled/
- https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/
- https://developers.cloudflare.com/workers/wrangler/configuration/
- https://wokwi.com/pricing
- https://supabase.com/docs/guides/platform/free-project-pausing
- https://docs.github.com/en/actions/concepts/billing-and-usage