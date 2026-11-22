# QQQ CI Runner Portability and Failover Design

**Version:** 1.3.1  
**PR:** #67 — draft, not merged  
**Latest configuration revision:** `141ff9ed9ee8cee828dbd8a33e34d66e69ae9441` (runner-label diagnostic committed; test execution not verified)  
**Disposition:** CI configuration and verifier hardened; both CI providers previously failed before recorded steps; latest GitHub runner-label diagnostic awaiting a fresh provider result; test execution not evidenced; production HOLD.

## 1. Architecture and implemented changes

One provider-neutral exact-head verifier is shared across independent CI providers:

- GitHub Actions: GitHub-hosted `ubuntu-latest` runner label; changed from `ubuntu-22.04` as a controlled runner-provisioning diagnostic after the prior job failed before recording steps.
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

### Latest observed failure on head `12bc8374e5661336a5f224075cff7317f95b0f3f`
- GitHub Actions run `44967237718` and its accepted retry both failed with no recorded steps, no downloadable logs and no artifacts.
- CircleCI context `ci/circleci: qqq-autopilot-node24` returned failure.
- Neither provider produced evidence that Node setup or the test command ran.

### Runner-label diagnostic commit `141ff9ed9ee8cee828dbd8a33e34d66e69ae9441`
- Changed GitHub Actions from `ubuntu-22.04` to the maintained `ubuntu-latest` label as a controlled provisioning diagnostic.
- This is a new configuration revision, not a test bypass. Its provider result must be checked before attributing any cause.

### Current PR head `4cf1a42c2196a0c2da198cab480a612318174034` — 2026-11-22
- GitHub Actions run `44968482802` failed. Job `137042776803` returned failure with an empty steps list; job logs returned 404 and the run had no artifacts.
- CircleCI context `ci/circleci: qqq-autopilot-node24` remains pending for the same exact head. Authenticated job details remain unavailable.
- The GitHub Actions runner-label diagnostic to `ubuntu-latest` therefore did not produce an executable step trace. The cause is still UNKNOWN; do not repeat identical retries without provider-side diagnosis.

A failure before recorded steps is not proof of a test failure, and is not enough to identify the root cause. Do not guess whether the cause is account policy, billing, workflow configuration, provider provisioning or another infrastructure issue without provider diagnostics.

## 3. What can and cannot be automated here

Repository files, branch commits, PR comments, verifier and CI configuration can be changed through the connected GitHub integration. The integration does not expose a CircleCI job-log/API action or a GitHub workflow-dispatch action. The CircleCI authenticated job page is inaccessible to the available connection. On current exact head `4cf1a42c2196a0c2da198cab480a612318174034`, GitHub Actions has failed before recording steps and CircleCI is pending; neither provider has produced test evidence. No provider-side settings, billing controls, account contexts, secrets or runner pools were changed.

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
- [x] GitHub Actions `ubuntu-latest` runner-label diagnostic committed.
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

**Final disposition:** configuration hardening and runner-label diagnostic committed; latest GitHub Actions run failed before steps and CircleCI remains pending; provider-level cause remains unknown; test/doctor results not verified; PR remains draft; production and release HOLD.
