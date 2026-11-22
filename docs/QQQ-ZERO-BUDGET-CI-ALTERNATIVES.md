# QQQ Zero-Budget CI Alternatives

Version: 1.1.0
Status: Prepared; external activation not authorized or performed.
Scope: private repository, no paid services, no secrets copied.

## Current blocker

GitHub Actions has explicitly reported that the job was not started because recent account payments failed or the spending limit needs to be increased. The latest observed GitHub Actions job had no runner assigned and no recorded steps. This is an account-level execution restriction, not a test result.

Earlier CircleCI jobs reported failure, but the latest observed status on head `7d159356c9c33975ff010c9ecb1c31b33aa4cfef` is pending. Authenticated job logs are unavailable through the connected integration, so execution and root cause are not established.

## Option A — CircleCI Free (existing integration)

- Keep the existing `.circleci/config.yml` and current GitHub repository.
- The vendor currently advertises a Free plan with 30,000 monthly credits, up to 5 active users, and up to 6,000 build minutes on the small Docker resource class. The current QQQ job uses `docker` with `resource_class: small`; actual usage still depends on the plan's credit rules and workload.
- Free-plan credits are finite and do not roll over. When credits are exhausted, personal jobs are blocked until refill.
- Next gate: inspect the failed job and the CircleCI organization's plan/credit state in its own dashboard. Do not upgrade or add payment details.

Official references:
- https://circleci.com/pricing/
- https://circleci.com/docs/guides/plans-pricing/credits/

## Option B — GitLab Free CI (prepared, not activated)

- `.gitlab-ci.yml` runs the same provider-neutral verifier using Node 24.11.0.
- It validates the exact commit SHA, runs the focused and full Node test suites, and retains JSON/log artifacts even when tests fail.
- GitLab.com Free currently lists 400 compute minutes per month. Shared-runner quotas and availability apply; this is not unlimited compute.
- GitLab CI will not run merely because this file exists in GitHub. A private GitLab project must be created and the repository must be imported/mirrored or otherwise connected. That would transfer or expose repository data to another provider. No such transfer or connection is performed or authorized by this change.

Official references:
- https://about.gitlab.com/pricing/
- https://docs.gitlab.com/ci/runners/

## Option C — Local exact-head verification

Use the existing `scripts/verify-qqq-autopilot-factory.sh` on a trusted computer with:
- the exact target commit checked out;
- Node.js major version 24;
- Git and Bash installed.

Set `EXPECTED_SHA` to the exact commit SHA, set `CI_PROVIDER=local`, then run the verifier. It writes:
- `artifacts/autopilot-factory/autopilot-factory-validation.log`
- `artifacts/autopilot-factory/autopilot-factory-validation.json`

Local execution is free of hosted CI charges but uses the computer's own resources. It is useful as an independent test, not as a substitute for a provider's required status check or independent review. Do not run untrusted pull-request code on a personal machine.

## Decision matrix

| Route | Additional service transfer | Hosted allowance | State |
|---|---|---:|---|
| CircleCI Free | No new transfer; existing integration | 30,000 credits/month; resource-dependent minutes | Latest head pending; authenticated diagnosis pending |
| GitLab Free | Yes, private import/mirror required | 400 compute minutes/month | Config prepared only; no transfer |
| Local verifier | No | No hosted allowance | Available when trusted Node 24 computer is available |
| GitHub-hosted Actions | No | Currently blocked by account billing/spending restriction | Do not retry until account owner resolves restriction |

## Security and release gates

- Keep GitHub repository private.
- Do not paste tokens, passwords, payment details, or runner registration tokens into chat or source files.
- Do not change billing, add payment methods, make the repository public, or transfer source code without explicit account-owner approval.
- Never treat a local pass or static YAML validation as hosted CI acceptance.
- Keep PR #67 draft and production HOLD until exact-head CI evidence, independent review, staging acceptance, and release-owner approval are recorded.
