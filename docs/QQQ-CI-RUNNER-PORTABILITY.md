# QQQ CI Runner Portability and Failover Design

**Version:** 1.2.0  
**PR:** #67 — draft, not merged  
**Current head at this revision:** `e2baf99693ebad2f4e355b70271c460b782d7714`  
**Disposition:** runner fallbacks committed; current-head execution not yet confirmed; tests NOT VERIFIED; release HOLD.

## 1. Objective and architecture

Keep one provider-neutral exact-head verifier and execute it through independent CI control planes:

- GitHub Actions: GitHub-hosted Ubuntu 22.04 fallback while the previous Ubuntu 24.04 jobs fail before recording steps.
- CircleCI: Linux VM executor on Ubuntu 24.04, running the pinned Node 24.11.0 container inside the VM. This separates the executor type from the previous CircleCI Docker executor.
- Shared verifier: `scripts/verify-qqq-autopilot-factory.sh`.
- Evidence: JSON result and full test log retained as CI artifacts.
- Dropbox: optional evidence archive only; it is not a runner, scheduler or compute platform.

The CircleCI machine image is pinned to `ubuntu-2404:2026.05.1`; the Node container is pinned to `cimg/node:24.11.0`. CircleCI documents Ubuntu 24.04 machine images and machine executor configuration. The VM image includes Docker; the Node container provides the pinned runtime.

## 2. What is implemented

- Exact commit comparison between checked-out HEAD and provider-supplied SHA.
- Node.js major-version enforcement (24).
- Specialist factory tests and full `node --test` suite.
- JSON evidence fields: commit, expected commit, Node version, platform, architecture, provider, UTC start time, focused-suite exit code, full-suite exit code and overall exit code.
- Non-zero final process status if either suite fails.
- GitHub Actions pinned action revisions, least-privilege `contents: read`, no persisted checkout credentials, exact-head verification and artifact upload.
- GitHub runner-image fallback changed to `ubuntu-22.04`.
- CircleCI executor fallback changed from Docker executor to Ubuntu 24.04 machine executor; tests run inside the pinned Node 24.11.0 container.
- Direct CircleCI `store_artifacts` step. CircleCI documents that this step runs after ordinary prior-step failures.

## 3. Incident history and evidence

Previous exact-head `d504b7fc289f4300c930b3ce1a1e210144a4b229`:
- GitHub Actions run `44965019183` failed. Its job and retry had no recorded steps; the log download returned `BlobNotFound`; no artifacts were returned.
- A CircleCI status named `ci/circleci: qqq-autopilot-node24` reported failure for that commit. The job details were not accessible through the connected tools, so the failing phase and whether tests ran are unknown.
- The GitHub retry also failed before steps. Repeating the same retry did not resolve the issue.

Current head `e2baf99693ebad2f4e355b70271c460b782d7714`:
- The GitHub Actions runner fallback and CircleCI machine-executor fallback have been committed.
- At the time of the last status query, no new GitHub Actions run or CircleCI commit status had yet been returned for this head.
- Therefore no current-head execution, test pass, artifact, or provider recovery is claimed.

A job failure with no recorded steps is not proof of a test failure. It is also not proof of a runner defect; exact provider-side diagnostics are still needed.

## 4. Diagnostics and recovery policy

For every new provider run:
1. Confirm the checked-out SHA exactly equals the PR head.
2. Identify whether the job reached executor provisioning, checkout, Node setup, verifier, tests, or artifact retention.
3. Capture the exact provider error, run URL, job URL, branch, commit SHA and timestamp.
4. Confirm Node major version 24.
5. Confirm both focused and full test suites actually executed.
6. Confirm the JSON result and complete log are present and refer to the same SHA.
7. Record the result in the evidence ledger.

Failure classification:

| Evidence | Classification | Response |
|---|---|---|
| Job starts; focused/full suite fails | Test/code failure | Preserve evidence, fix on a new commit, rerun exact head |
| Job fails before steps or has no logs | Pre-job/infrastructure/config unknown | Inspect provider diagnostics; do not claim tests ran |
| SHA mismatch | Integrity failure | Reject result |
| Node major is not 24 | Environment failure | Reject result |
| Artifacts missing | Evidence incomplete | Reject verification |
| One provider passes, another fails | Partial independent evidence | Record separately; no blanket green status |
| Both pass on same exact SHA | Corroborated CI evidence | Proceed to independent review, not automatic release |

Do not repeatedly rerun an identical failure without changing the diagnosed cause or execution path.

## 5. Security and permissions

- No production credentials, deployment keys or release permissions are used.
- Do not add tokens or secrets to workflow files, logs, artifacts or chat.
- Do not use a persistent self-hosted runner as a shortcut. If one is ever required, it must be ephemeral, isolated, restricted to the repository and contain no production secrets.
- The CircleCI machine executor is an ephemeral provider-managed VM, not a persistent personal runner.
- Dropbox evidence upload remains manual/approved and must be checked for secrets before archiving.

## 6. Acceptance gates

- [x] Shared provider-neutral verifier and evidence schema.
- [x] GitHub Actions Ubuntu 22.04 fallback committed.
- [x] CircleCI Ubuntu 24.04 machine-executor fallback committed.
- [x] Pinned Node 24.11.0 test container configured for CircleCI.
- [ ] Current-head GitHub Actions job starts and records steps.
- [ ] Current-head CircleCI job starts and records steps.
- [ ] Exact SHA and Node 24 independently verified.
- [ ] Focused and full test suites pass.
- [ ] JSON and full logs retained for each provider.
- [ ] Independent reviewer examines exact commit and evidence.
- [ ] Staging acceptance and operational-owner decision recorded.
- [ ] Release-owner approval recorded separately.

**Final disposition:** fallback configuration committed; provider execution on current head pending; no test pass verified; PR remains draft; production and release HOLD.
