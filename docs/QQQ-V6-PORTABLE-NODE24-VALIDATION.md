# QQQ V6 — portable Node.js 24 validation fallback

## Purpose

Use this when GitHub-hosted jobs fail before their first step. It runs the same
three QQQ V6 test files on an owner-authorized machine or an approved external
CI runner. It does not bypass repository controls or grant release authority.

## Exact-head validation

1. Use an isolated, trusted Linux/macOS environment with Node.js 24.x and Git.
2. Clone the repository through the organization's approved access method.
3. Check out the exact candidate commit SHA under review.
4. Run:

```bash
EXPECTED_SHA=<40-character-candidate-sha> bash scripts/verify-qqq-v6-node24.sh
```

The script fails closed unless the checked-out HEAD equals EXPECTED_SHA and the
Node major version is exactly 24. It records environment metadata and test
output under `artifacts/`.

## Container option

If Docker is already approved and available, use the official Node 24 image:

```bash
docker run --rm \
  -e EXPECTED_SHA=<40-character-candidate-sha> \
  -v "$PWD:/workspace" -w /workspace \
  node:24-bookworm-slim \
  bash scripts/verify-qqq-v6-node24.sh
```

The host must have the exact commit checked out before mounting the repository.
Do not mount Docker socket, cloud credentials, SSH agent sockets or other
privileged host resources into this container.

## Evidence to retain

- Exact candidate SHA and checked-out SHA
- Node/npm versions and runner identity
- Full test log and exit code
- Timestamp and identity of the operator
- Independent reviewer decision linked to the exact same SHA

A passing local/container test is validation evidence only. It does not replace
independent review, staging acceptance, recovery/rollback evidence, or
authorized production approval.

## Current GitHub runner incident

The PR-specific validation workflow, the base-branch slim fallback and the
minimal runner diagnostic all failed before any job step. The connector could
not retrieve job logs (Azure BlobNotFound). This supports a runner
dispatch/provisioning failure before workflow execution; it does not identify
the server-side root cause. Repository/org Actions policy, billing/usage,
runner-group restrictions and GitHub-side service failure still require
administrator/support investigation.
