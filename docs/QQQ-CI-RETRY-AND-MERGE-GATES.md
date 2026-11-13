# CI retry and merge-quality policy

## What CI enforces

- The validation workflow runs on pull requests to `main`, pushes to `main` and feature branches, and manual dispatch.
- The runner uses the maintained GitHub-hosted `ubuntu-latest` label. The previous matrix used `ubuntu-24.04` and `ubuntu-26.04`; the recorded jobs failed before starting any steps (runner ID 0, no step records), so those failures did not establish a test assertion failure.
- Node tests and Draft 2020-12 JSON Schema validation each require **two consecutive successful runs**, with at most three attempts. A persistent failure or a flaky result that cannot meet the stability threshold keeps the CI check red.
- CI permissions are read-only for repository contents. The workflow does not deploy, merge, or bypass reviews.

## What CI does not prove

A passing test workflow does not prove staging health, gradual rollout, production monitoring, rollback execution, signed approval, or immutable audit storage. Those require separately authenticated integrations and evidence bound to the exact candidate commit and rollout.

## Required repository merge controls

Configure repository rules for `main` outside this workflow:
1. Require the `telemetry-contract-tests` check from this workflow.
2. Require pull requests and at least one independent approving review; dismiss stale approvals on new commits.
3. Require approval of the latest push by someone other than the author where supported.
4. Require all conversations resolved and prohibit force pushes/deletion.
5. Keep direct write-capable deployment credentials unavailable to ordinary CI jobs.

Until the rules and external staging/release evidence are verified, PR #52 remains **HOLD**. A green CI check alone is not release approval.
