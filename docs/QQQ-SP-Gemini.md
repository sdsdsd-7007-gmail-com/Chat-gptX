# QQQ-SP-Gemini — Gemini Platform Intelligence
**Parent:** QQQ-SP-Google (Google platform sub-project); cross-linked to QQQ-SP Next-Generation AI Ecosystem  
**Status:** research / adapter design; no live API integration implied  
**Version:** 1.1.0  
**Last source review:** 2026-11-13

## Mission

Maintain a dated, evidence-backed register of Gemini model/API capabilities and product changes; test appropriate use cases without assuming every Gemini app feature is available through every API endpoint.

## Workstreams

1. **Official capability tracker:** exact model ID, release/deprecation dates, input/output modalities, context/output limits, function calling, grounding, URL context, computer-use support, region/plan/endpoint restrictions, authentication and pricing.
2. **Integration contract:** narrow adapter interface, structured inputs/outputs, schema validation, timeout and retry budgets, idempotency for external side effects, usage/cost limits, redacted logs and version pinning.
3. **Quality testing:** long-context retrieval, grounded research, multimodal extraction, Arabic/English communication, code tasks, structured output and refusal/prompt-injection behavior.
4. **Change management:** detect release notes and deprecations, open a change proposal, run regression tests, and require review before updating a default model.
5. **Data governance:** record retention/storage settings, allowed data classes, source provenance and deletion/retention decisions before sending sensitive data.

## Current official model snapshot

Checked 2026-11-13 against Google's Gemini API model catalogue:
- `gemini-3.8-flash` is listed as a stable Gemini API model.
- The catalogue distinguishes stable, preview, latest and experimental model identifiers. A moving `latest` alias is not a reproducible benchmark pin.
- Initial contract smoke tests may use `gemini-3.8-flash` as a candidate only after account/region availability and current endpoint support are confirmed.
- Do not describe this candidate as universally best or as independently benchmarked by QQQ.

The earlier claim in this document that `gemini-4-argon` was the latest API model is withdrawn because it was not supported by the official model catalogue checked for this revision.

## Authentication and secrets

Google's current API-key guidance states that new AI Studio keys are authorization keys by default from 2026-05-28 and that standard keys are rejected from September 2026. Re-check the live documentation before implementation and use the approved authorization-key / service-identity model appropriate to the chosen environment.

- Never commit API keys, OAuth secrets, refresh tokens or service-account keys.
- Never expose credentials in browser/mobile code or logs.
- Prefer approved secret storage, narrow scopes, rotation, expiry monitoring and revocation.
- Use only synthetic or explicitly approved data in evaluation.
- Authentication success is not authorization for every resource or action.

## Platform distinction

The Gemini API is a model/API integration surface. Gemini Enterprise Agent Platform is a separate managed platform for building and operating agents; its documented components include Agent Development Kit, Agent Registry, Agent Identity, Agent Gateway, evaluation and observability. QQQ should choose the simplest architecture that meets requirements; do not add managed platform dependencies without a cost, region, ownership and threat-model review.

## First deliverables

- Versioned model catalogue with fetched-at date and official source links.
- Use-case mapping: candidate model, evidence, known limitations and why it was selected for testing.
- Adapter contract and synthetic fixtures; no production credentials.
- Results for the common QQQ-AI-EvalLab pack, with multiple trials and failure examples.
- Migration and rollback note for any model change.

## KPIs (not yet measured)

- task success rate per category;
- structured-output/schema pass rate;
- citation correctness and source freshness;
- p50/p95/p99 latency under declared load;
- cost per accepted task including retries and verification;
- retention and security control coverage;
- regression rate across model/version updates.

## Guardrails

Do not record “best,” “100% accurate,” “zero latency,” or any cross-provider superiority without comparable evidence. Do not upload personal, confidential or production information without approval. Do not promote a model or perform a consequential action based solely on its own output.

## Acceptance criteria

A reviewer can reproduce the model catalogue from official sources; the adapter passes contract and negative tests; evaluation results name exact model IDs, date, settings, dataset and sample size; and remaining risks are explicit. Production status remains HOLD until separate approval.

## Official sources

- https://ai.google.dev/gemini-api/docs/models
- https://ai.google.dev/gemini-api/docs/deprecations
- https://ai.google.dev/gemini-api/docs/api-key
- https://docs.cloud.google.com/gemini-enterprise-agent-platform/overview
- https://docs.cloud.google.com/gemini-enterprise-agent-platform/govern/agent-identity-overview
