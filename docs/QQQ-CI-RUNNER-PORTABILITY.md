# QQQ CI Runner Portability and Failover Design

**Version:** 1.1.0  
**Branch:** `feature/qqq-ci-portability-v1`  
**Status:** provider-neutral verifier and two CI configurations are present on this feature branch; current GitHub Actions and CircleCI checks are failing; no test pass is verified; release remains HOLD.

## 1. Decision

Keep the test command provider-neutral. Use GitHub-hosted runners as the primary path when healthy and CircleCI as an independent CI control plane. Do not make a persistent self-hosted runner the default.

Dropbox is an evidence archive, not a compute host. It stores reviewed run reports, logs, test summaries, release evidence and recovery documentation. It does not run Node.js, schedule jobs or maintain a live runner.

## 2. Current incident evidence

For PR #67, head SHA `3e03dac8daa4298dcf53111fb5afc2134dc332ef`:

- GitHub Actions run `44964771430` completed with failure. Its job record has no recorded steps, no downloadable job log, and no artifacts. The test command therefore has no verified execution result.
- GitHub's combined commit status reports `ci/circleci: qqq-autopilot-node24` as `failure`, with a CircleCI job target URL. This proves CircleCI is reporting a status for the commit; it does **not** prove that the test command ran or reveal the cause of failure.
- The CircleCI job page and detailed logs were not accessible through the available connected tools. Treat its failure cause and test execution state as UNKNOWN until the authorized project operator inspects the job.
- The prior CircleCI config wrapped `store_artifacts` in a conditional `when` block. This has been simplified: CircleCI documents that `store_artifacts` runs even after an earlier step fails, so it can be declared directly.

These observations do not prove the repository tests passed or failed. Do not infer a code defect, runner defect, or configuration defect without the provider's detailed error evidence.

## 3. Layered architecture

```text
GitHub repository and pull requests
          |
          +-------------------------------+
          |                               |
          v                               v
GitHub Actions                       CircleCI
primary CI path                      independent CI path
hosted Ubuntu runner                 CircleCI-managed Linux compute
          |                               |
          +---------------+---------------+
                          |
                          v
            Shared exact-head verifier
            scripts/verify-qqq-autopilot-factory.sh
                          |
              +-----------+-----------+
              |                       |
              v                       v
       machine-readable result     full test log
              |                       |
              +-----------+-----------+
                          |
                          v
                Reviewed evidence bundle
                          |
                          v
             Dropbox evidence archive
             (manual/approved upload)
                          |
                          v
          independent review + release gates
```

The same verifier checks the checked-out commit against the CI provider's commit SHA, requires Node.js 24, runs the specialist factory tests and the full Node test suite, and writes a JSON result plus a complete log. The provider is recorded in the result.

## 4. Implemented in this branch

- Fixed shell variable expansion in the exact-head verifier.
- Added provider, UTC start time, OS, architecture, expected and actual commit, Node version, focused-suite exit code, full-suite exit code and overall exit code to the JSON evidence record.
- The verifier propagates the combined test exit status after writing the log and JSON result.
- Added a CircleCI-native Linux job using Node 24. It invokes the same repository verifier.
- Simplified CircleCI artifact retention to a direct `store_artifacts` step, which CircleCI documents as running even after a previous step fails.
- Kept the test runner independent of CircleCI APIs and credentials. The verifier itself needs no deployment secrets or production permissions.

## 5. Provider diagnostics and activation

A CircleCI commit status is present for the current PR head, so CircleCI is at least reporting into GitHub. The failure details still require inspection in the CircleCI job UI by an authorized project operator.

The operator should:
1. Open the CircleCI job target linked from the GitHub commit status.
2. Identify whether the failure occurred during pipeline/config processing, executor provisioning, checkout, the verifier, or artifact storage.
3. Capture the exact failing step, error text, pipeline/job URL, branch and commit SHA.
4. Confirm the run's checked-out SHA equals the PR head SHA.
5. Confirm Node major version 24 and whether both focused and full test suites actually executed.
6. Confirm the JSON result and complete log artifacts exist and correspond to that exact SHA.
7. Record the provider run URL, artifact references, timestamps and final exit code in the evidence ledger.

Do not add production credentials, cloud keys, release tokens or personal secrets to this test project. Do not paste tokens or secrets into chat.

## 6. Failover policy

| Observed condition | Classification | Action |
|---|---|---|
| Job starts and test command fails | Code/test failure | Preserve logs; repair code on a new commit; rerun exact head |
| Job has no steps and no runner log | Infrastructure/start or pre-job failure; exact cause UNKNOWN | Do not classify as a code failure or pass; inspect provider diagnostics |
| Provider configuration rejected | CI configuration failure | Validate config; keep release blocked |
| Commit SHA mismatch | Evidence integrity failure | Reject result; investigate checkout/ref selection |
| Node major is not 24 | Environment mismatch | Reject result |
| Artifact missing | Evidence incomplete | Reject verification even if the displayed job state is green |
| One provider succeeds while the other remains unavailable | Independent test evidence only | Reviewer evaluates evidence; do not claim the other provider recovered |
| Both providers pass on the same exact head | Corroborated CI evidence | Continue to independent code/security review; this is not production approval |

Never translate a skipped, unstarted, timed-out, missing-log or missing-artifact job into a green test result.

## 7. Provider choice

- **Primary when healthy:** GitHub-hosted `ubuntu-24.04`, keeping source control and CI together.
- **Independent fallback:** CircleCI-native configuration in `.circleci/config.yml`, using a separate orchestration and compute control plane.
- **Not selected as first workaround:** third-party runner services that still depend on GitHub Actions orchestration. They can change compute capacity but cannot receive jobs if the GitHub Actions control plane does not dispatch them.
- **Not selected by default:** persistent self-hosted runner. If later required, use a dedicated, ephemeral, isolated machine with no production secrets, no shared personal workload, restricted repository access and automatic teardown.

## 8. Dropbox evidence policy

Recommended archive layout:

```text
Project QQQ/
  CI Evidence/
    PR-67/
      3e03dac8daa4298dcf53111fb5afc2134dc332ef/
        run-metadata.json
        test-log.txt
        provider-run-reference.md
        reviewer-decision.md
    Release/
    Runner-Operations/
```

Only upload evidence after reviewing it for credentials, tokens, personal data and unrelated environment details. Prefer immutable/versioned evidence records and keep the source run URL and commit SHA. Do not upload live secrets, runner registration tokens, environment dumps or raw credential-bearing logs.

## 9. Acceptance gates

- [x] GitHub Actions workflow and CircleCI configuration are present on the PR branch.
- [x] CircleCI status reporting is observed for the current head SHA.
- [ ] Diagnose the CircleCI failure from its detailed job logs.
- [ ] Obtain a GitHub Actions run that starts and records its steps.
- [ ] Exact PR head SHA verified independently in each provider.
- [ ] Node.js 24 verified in each successful run.
- [ ] Focused and full test suites executed successfully.
- [ ] JSON result and complete log retained for each provider.
- [ ] Independent reviewer examines the exact commit and evidence.
- [ ] Any material findings resolved on a new commit and re-tested.
- [ ] Release-owner decision recorded separately.

**Disposition:** CI portability configuration committed on a feature branch; both providers currently report failure; test pass not verified; provider-level root cause unresolved; independent review pending; production and release HOLD.
