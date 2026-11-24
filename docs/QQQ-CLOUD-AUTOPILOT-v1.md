# QQQ Cloud Improvement Autopilot v1

## Purpose

A scheduled, read-only, proposal-only improvement cycle for QQQ / I-QQQ.
It runs weekly on the GitHub-hosted runner, executes the repository's current
Node test suite, optionally sends a bounded evidence summary to Gemini, and
publishes a seven-day audit artifact.

## Execution model

1. Scheduler starts the workflow on the trusted default branch only.
2. Checkout runs with persisted Git credentials disabled.
3. Existing `node --test` suite runs; the exit code and test log are captured.
4. The Python client collects commit metadata and the bounded test-log tail.
5. If `GEMINI_API_KEY` exists, a single evidence-bounded Gemini review is made,
   with at most three attempts and a 90-second timeout per attempt.
6. Review, raw response, metadata, and test log are uploaded even on failure.

## Security boundaries

- Workflow permissions: `contents: read` only.
- No write token, repository mutation, PR creation, issue creation, deployment,
  cloud provisioning, IAM change, secret management, or production action.
- No pull-request event is used; secrets are never exposed to untrusted PR code.
- The workflow runs only when `github.ref == refs/heads/main`.
- Gemini output is treated as untrusted recommendations and is never executed.
- The prompt includes commit metadata and test output, not a repository archive.
- Do not send confidential, personal, or credential-bearing test output to an
  external model. Review test logs before enabling the Gemini secret.
- Artifacts are retained for seven days. This is not an immutable audit ledger.

## Setup

1. Add repository Actions secret `GEMINI_API_KEY`.
2. Optionally add repository Actions variable `GEMINI_MODEL`; default is
   `gemini-3.8-flash`.
3. Merge this workflow through normal review before scheduled runs begin.
4. Run manually from `main` once, then inspect the artifact.

## Operating policy

This is not a self-modifying agent. It can observe, test, analyze, and propose.
It cannot apply its own patches, alter cloud resources, change secrets, or
approve its own work. Any future write-capable stage must be a separate workflow
with a narrowly scoped permission, protected environment, independent review,
and explicit human approval.

## Current status

- Workflow and client are proposed on an isolated feature branch.
- Gemini secret: not inspected and not configured by this change.
- Live Gemini request: not performed.
- Cloud deployment: not performed.
- Production: HOLD.
