# QQQ CI Runner Portability and Failover Design

**Version:** 1.3.0  
**PR:** #67 — draft, not merged  
**Latest configuration revision:** `7d159356c9c33975ff010c9ecb1c31b33aa4cfef` (static review only; test execution not verified)  
**Disposition:** CI configuration and verifier hardened; current CircleCI status pending; authenticated job logs unavailable; test execution not evidenced; production HOLD.

## 1. Architecture and implemented changes

One provider-neutral exact-head verifier is shared across independent CI providers:

- GitHub Actions: GitHub-hosted Ubuntu 22.04 runner-image fallback.
- CircleCI: Docker executor, `resource_class: small`, using the pinned `cimg/node:24.11.0` image. The current configuration is not a machine-executor job.
- Shared verifier: `scripts/verify-qqq-autopilot-factory.sh`.
- Evidence: JSON result and full test log, retained as provider artifacts.
- Dropbox: optional evidence archive only; it is not a compute runner or workflow scheduler.

The verifier checks the exact checked-out SHA, requires Node.js major version 24, runs `circleci testsuite doctor` for both named suites before executing them with `circleci testsuite run`, records doctor/test exit codes in JSON schema v2, writes a complete log and returns non-zero if a required check fails. Non-CircleCI providers use the Node test runner.

Other safeguards:
- Pinned GitHub Action revisions.
- GitHub workflow permission limited to `contents: read`.
- Checkout credentials are not persisted.
- No production credentials, deployment keys or release permissions.
- No persistent self-hosted runner was created.
- CircleCI uses a pinned Node image `cimg/node:24.11.0` on the small Docker resource class.
- CircleCI JUnit and artifact uploads are registered under the test run's `teardown`, using supported `store_test_results` and `store_artifacts` steps. This is designed to retain evidence on failure, cancellation and timeout.

## 2. Observed incident evidence

### Previous head `d504b7fc289f4300c930b3ce1a1e210144a4b229`
- GitHub Actions run `44965019183` and its retry failed before any steps were recorded.
- Job logs returned `BlobNotFound`; no artifacts were returned.
- CircleCI reported `ci/circleci: qqq-autopilot-node24` as failure. Its job details were not accessible through the connected tools.

### Executor-fallback code revision `01c307a9959b351e8e3d452a1c11e13d39743bfa`
- GitHub Actions run `44965213090` failed. Job `137032572552` completed with failure, `steps=[]`, no downloadable job log, and no artifacts.
- CircleCI reported `ci/circleci: qqq-autopilot-node24` as failure. Job target: https://app.circleci.com/workflow/e541a374-c824-4040-8cd2-31f0128d608a/job/ed38ae09-e807-4575-8419-2fa232bf450f. The job page is not accessible through the connected tools.
- Neither provider produced evidence that the test command ran. No test pass or test failure is claimed.
- Changing the GitHub runner image from Ubuntu 24.04 to 22.04 did not resolve the pre-step failure. The current CircleCI configuration now uses the small Docker resource class; its live execution result must be evaluated separately.

A failure before recorded steps is not proof of a test failure, and is not enough to identify the root cause. Do not guess whether the cause is account policy, billing, workflow configuration, provider provisioning or another infrastructure issue without provider diagnostics.

## 3. What can and cannot be automated here

Repository files, branch commits, PR comments, verifier and CI configuration can be changed through the connected GitHub integration. The integration does not expose a CircleCI job-log/API action or a GitHub workflow-dispatch action. The CircleCI authenticated job page is inaccessible to the available connection. On current head `7d159356c9c33975ff010c9ecb1c31b33aa4cfef`, GitHub reports the CircleCI status as pending. No provider-side settings, billing controls, account contexts, secrets or runner pools were changed.

Do not put credentials, tokens or personal secrets in chat. Provider-side diagnostics must be obtained through the authorized provider session. No secret or elevated permission should be required by the test verifier itself.

## 4. Recovery and evidence protocol

For each new provider run:
1. Confirm the checked-out SHA equals the exact PR head.
2. Identify the failing phase: workflow/config parsing, executor provisioning, checkout, Node setup, verifier, tests or artifact retention.
3. Record the provider error, run URL, job URL, branch, SHA and timestamp.
4. Confirm Node major version 24.
5. Confirm both focused and full test suites actually ran.
6. Confirm JSON result and complete log artifacts refer to the same SHA.
7. Record the result and reviewer decision in the evidence ledger.

| Evidence | Classification | Action |
|---|---|---|
| Job starts; tests fail | Test/code failure | Fix on a new commit and rerun exact head |
| Job fails before steps or has no logs | Pre-job failure; cause unknown | Obtain provider diagnostics; do not claim tests ran |
| SHA mismatch | Integrity failure | Reject result |
| Node major is not 24 | Environment failure | Reject result |
| Artifacts missing | Evidence incomplete | Reject verification |
| One provider passes and one fails | Partial evidence | Record separately |
| Both pass on same exact SHA | Corroborated CI evidence | Continue independent review; not production approval |

Do not repeatedly rerun an identical failure without changing the diagnosed cause or execution path.

## 5. Acceptance gates

- [x] Provider-neutral verifier and evidence schema.
- [x] GitHub Actions Ubuntu 22.04 fallback committed.
- [x] CircleCI small Docker executor with pinned Node 24 image committed.
- [x] Smarter Testing doctor checks and schema-v2 evidence fields committed.
- [x] JUnit/artifact retention configured through teardown.
- [x] Pinned Node 24.11.0 container configured for CircleCI.
- [x] Current fallback revision has been observed by both CI providers.
- [ ] GitHub Actions job starts and records steps.
- [ ] CircleCI job starts and records steps.
- [ ] Exact SHA and Node 24 independently verified.
- [ ] Focused and full test suites pass.
- [ ] JSON and full logs retained for both providers.
- [ ] Independent review of exact commit and evidence.
- [ ] Staging acceptance and operational-owner decision.
- [ ] Separate release-owner approval.

**Final disposition:** configuration hardening committed; current CircleCI status pending and job logs inaccessible; test/doctor results not verified; PR remains draft; production and release HOLD.
