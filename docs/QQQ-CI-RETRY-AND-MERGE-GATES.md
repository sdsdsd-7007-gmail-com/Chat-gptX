# CI retry and merge-quality policy

## What CI enforces

- The validation workflow runs on pull requests to `main`, pushes to `main` and feature branches, and manual dispatch.
- The workflow now uses the maintained GitHub-hosted `ubuntu-latest` label. The previous matrix jobs and the latest `ubuntu-latest` job all failed before starting any step (latest job runner ID 0, no step records). This indicates runner allocation/service availability, not a reported test assertion failure. The workflow-level retry wrapper cannot retry a job that never receives a runner; that requires GitHub Actions service/plan or runner availability to be restored, followed by a manual workflow rerun if GitHub does not automatically retry provisioning.
- Node tests and Draft 2020-12 JSON Schema validation each require **two consecutive successful runs**, with at most three attempts. A persistent failure or a flaky result that cannot meet the stability threshold keeps the CI check red.
- CI permissions are read-only for repository contents. The workflow does not deploy, merge, or bypass reviews.
- JSON Schema format checking installs the `format-nongpl` extra so `date-time` formats are actively validated rather than silently accepted.

## What CI does not prove

A passing test workflow does not prove staging health, gradual rollout, production monitoring, rollback execution, signed approval, or immutable audit storage. Those require separately authenticated integrations and evidence bound to the exact candidate commit and rollout.

## Required repository merge controls

Configure repository rules for `main` outside this workflow:
1. Require the `telemetry-contract-tests` check from this workflow.
2. Require pull requests and at least one independent approving review; dismiss stale approvals on new commits.
3. Require approval of the latest push by someone other than the author where supported.
4. Require all conversations resolved and prohibit force pushes/deletion.
5. Keep direct write-capable deployment credentials unavailable to ordinary CI jobs.

Current API checks could not verify repository rules: the rulesets endpoint returned a plan restriction (403), and branch-protection reads were denied to the connected integration (403). This does not prove that rules are absent. A repository administrator must verify/configure the required rules in GitHub settings. Until runner execution, rules, and external staging/release evidence are verified, PR #52 remains **HOLD**. A green CI check alone is not release approval.
