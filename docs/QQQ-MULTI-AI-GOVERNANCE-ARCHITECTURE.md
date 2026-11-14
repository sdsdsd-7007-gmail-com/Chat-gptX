# QQQ Multi-AI Governance Architecture
**Version:** 0.1.0-draft  
**Status:** architecture and contract baseline; provider connectivity NOT IMPLEMENTED  
**Target branch:** feature/qqq-multi-ai-governance-v0.1

## 1. Objective
Create one governed orchestration layer for OpenAI and Google models without coupling QQQ business logic to provider-specific request formats. The system must preserve provider identity, exact model ID, data classification, permissions, evidence, cost/latency metadata and version provenance for every task.

## 2. Provider surfaces
- OpenAI API adapter: Responses API. ChatGPT product capabilities are tracked separately and are not assumed to be available through the API.
- Google adapter: Gemini Interactions API. The adapter must explicitly set the intended storage/state behavior and record the exact model ID.
- A provider adapter is a transport/format translation boundary, not an authorization boundary. QQQ policy and approval checks remain outside the model.

Official references:
- https://developers.openai.com/api/reference/overview
- https://developers.openai.com/api/reference/resources/responses/methods/create
- https://ai.google.dev/gemini-api/docs/interactions-overview
- https://ai.google.dev/gemini-api/docs/structured-output

## 3. Request lifecycle
1. Receive a QQQ task with a stable task ID and correlation ID.
2. Classify data and validate the request against provider-contract.v1.
3. Resolve an allowed provider/model using a versioned routing policy.
4. Apply least-privilege tool allowlist, timeouts, retry budget and cost budget.
5. Translate the normalized request into the provider-specific API request.
6. Receive the provider response; preserve provider request/interaction ID and usage metadata.
7. Normalize output and validate it against the task's output schema.
8. Record evidence, validation results, latency, usage and failure details.
9. Return a result or HOLD. Never execute external side effects solely because a model requested them.

## 4. Cross-provider comparison
Run the same synthetic task set with comparable permissions, inputs, output schema and time budget. Record differences that cannot be normalized. Do not infer that ChatGPT product and OpenAI API are identical, or that Gemini app and Gemini API are identical. Do not publish a winner until sample size, evaluation rubric, failures and independent review are recorded.

## 5. Security and privacy
- No API keys, tokens or credentials in source control, fixtures, logs or prompts.
- Credentials are server-side only, supplied by a secret manager/environment.
- Default provider integrations are disabled until credentials, data policy and endpoint/model catalog are reviewed.
- Start with public or synthetic data only.
- Restricted/confidential data requires a separate approval and retention assessment.
- External side effects require an independently verified, proposal-bound, expiring, single-use human approval.
- Treat model outputs, retrieved content and tool arguments as untrusted data.
- Apply timeouts, bounded retries, rate/cost limits, redaction and request correlation.
- Provider failure or schema failure is fail-closed; no silent fallback across data classifications.

## 6. Storage and retention
The sample config sets store=false as a privacy-preserving default. Verify exact provider endpoint behavior and account terms before deployment. Retention settings are not a substitute for data minimization, access controls or contractual review.

## 7. Release gates
- G0: schemas parse and fixtures validate.
- G1: contract tests pass with mocked providers.
- G2: provider adapters pass sandbox tests using synthetic data.
- G3: privacy, security, prompt-injection, timeout, retry and cost tests pass.
- G4: independent reviewer approves the evidence pack.
- G5: operational owner approves staging and rollback evidence.
Production remains HOLD until all required gates are evidenced.

## 8. Not implemented by this document
This document does not create API credentials, connect live services, select a permanent model ID, deploy a server, enable background agents, or authorize production actions.


## 9. Gateway attestation and independent verification

The reference verifier is documented in [QQQ AI Output Attestation Contract](QQQ-AI-OUTPUT-ATTESTATION.md). Provider output is hashed from captured bytes and attested by a trusted gateway; the provider/model is not trusted with the gateway signing key. A valid Ed25519 attestation establishes gateway provenance and content binding only. It does not establish semantic correctness, so the verifier always leaves the output at `NOT_VERIFIED` pending an independent content/evidence review. The current replay and key-resolver interfaces require durable production adapters before operational use.
