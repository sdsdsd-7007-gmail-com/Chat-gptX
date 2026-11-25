# QQQ Dual-Core Foundation v1

**Status:** isolated feature-branch implementation; not merged, deployed, or production-approved.

## Purpose
Provide a deterministic comparison gate between a proposal-producing engine and an independently identified verifier. This is a foundation, not a claim that two live AI providers are connected.

## Contract
- Builder and verifier identities must differ.
- Both must explicitly propose.
- Every finding must match by stable ID and status.
- Evidence references must be registered and independently repeated by the verifier.
- Missing, malformed, unregistered, or conflicting evidence fails closed.
- A verified PASS means **eligible for human review only**.
- FAIL and UNKNOWN always produce HOLD.
- The result always sets `executionAuthorized=false` and `selfClaimedOk=false`.

## Non-goals
This module does not call Gemini, GPT, cloud services, production hosts, or external APIs. It does not change model weights, permissions, secrets, PR states, or historical ledgers. It does not execute recommendations.

## Validation
Run `node --test`. CI results must be inspected on the exact commit before any acceptance claim.
