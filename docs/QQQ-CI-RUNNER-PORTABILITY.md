# QQQ CI Runner Portability and Failover Design

**Version:** 1.0.0  
**Branch:** `feature/qqq-ci-portability-v1`  
**Status:** portability adapter implemented on a feature branch; external CI onboarding and first independent run pending; release remains HOLD.

## 1. Decision

Do not make a persistent self-hosted runner the default. Keep the test command provider-neutral, use GitHub-hosted runners as the first path when Actions is healthy, and add an independent CI control plane for incident recovery.

Dropbox is an evidence archive, not a compute host. It stores reviewed run reports, logs, test summaries, release evidence and recovery documentation. It does not run Node.js, schedule jobs or maintain a live runner.

## 2. What the current incident proves — and does not prove

The latest recorded four-image GitHub Actions run for PR #65 failed before any step was recorded. The four job step lists were empty and the corresponding log downloads returned `BlobNotFound`. No Node command or test executed in those jobs.

This is evidence of a runner/job-start failure in the observed run. It is **not** evidence that the repository tests passed or failed, and it does not establish the underlying platform root cause. The root cause remains UNKNOWN until GitHub-side diagnostics or a successful independent run resolves it.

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

- Fixed shell variable expansion in the exact-head verifier. The prior file escaped variable references, which would have prevented the intended environment-variable expansion.
- Added provider, UTC start time, OS, architecture, expected and actual commit, Node version, focused-suite exit code, full-suite exit code and overall exit code to the JSON evidence record.
- Added a CircleCI-native Linux job using Node 24. It invokes the same repository verifier and stores its evidence artifact even when the test step fails.
- Kept the test runner independent of CircleCI APIs and credentials. The verifier itself needs no deployment secrets or production permissions.

## 5. Activation requirements

The CircleCI configuration is inert until an authorized repository administrator connects the private GitHub repository to a CircleCI project and enables its GitHub checks/integration as appropriate.

Before enabling it:
1. Confirm the repository is the intended private project.
2. Review the provider's current plan, compute allowance, data handling and retention settings.
3. Grant only repository access required to check out code and report status.
4. Do not add production credentials, cloud keys, release tokens or personal secrets to this test project.
5. Enable the project and run the feature branch once.
6. Verify the run's commit SHA equals the PR head SHA, Node major version is 24, the full test command executed, and both log and JSON artifacts are present.
7. Record the provider run URL, artifact references, timestamps and final exit code in the evidence ledger.

The CircleCI setup and first run are **not** claimed complete by adding this configuration file. Account connection, project activation and actual execution require an authorized administrator's action.

## 6. Failover policy

| Observed condition | Classification | Action |
|---|---|---|
| Job starts and test command fails | Code/test failure | Preserve logs; repair code on a new commit; rerun exact head |
| Job has no steps and no runner log | Infrastructure/start failure | Do not classify as a code failure or pass; use the independent CI path |
| Provider configuration rejected | CI configuration failure | Validate config; keep release blocked |
| Commit SHA mismatch | Evidence integrity failure | Reject result; investigate checkout/ref selection |
| Node major is not 24 | Environment mismatch | Reject result |
| Artifact missing | Evidence incomplete | Reject verification even if the displayed job state is green |
| Independent CI succeeds but GitHub Actions remains unavailable | Independent test evidence only | Reviewer evaluates the evidence; do not claim GitHub Actions recovered |
| Both providers pass on the same exact head | Corroborated CI evidence | Continue to independent code/security review; this is not production approval |

Never translate a skipped, unstarted, timed-out, missing-log or missing-artifact job into a green test result.

## 7. Provider choice

- **Primary when healthy:** GitHub-hosted `ubuntu-24.04`. It is the lowest-friction path because source control and CI remain together.
- **Independent fallback:** CircleCI-native configuration in `.circleci/config.yml`. This moves orchestration and execution to another control plane. It requires project onboarding and must be validated against the repository's actual tests.
- **Optional later evaluation:** CircleCI's GitHub Actions YAML support is an open preview and Linux-only at the time of research. Do not make a preview feature the only release gate.
- **Not selected as first workaround:** third-party runner services that still depend on GitHub Actions orchestration. They can change compute capacity but cannot receive jobs if the GitHub Actions control plane does not dispatch them.
- **Not selected by default:** persistent self-hosted runner. If later required, use a dedicated, ephemeral, isolated machine with no production secrets, no shared personal workload, restricted repository access and automatic teardown.

## 8. Dropbox evidence policy

Recommended archive layout:

```text
Project QQQ/
  CI Evidence/
    PR-65/
      <commit-sha>/
        run-metadata.json
        test-log.txt
        provider-run-reference.md
        reviewer-decision.md
    Release/
    Runner-Operations/
```

Only upload evidence after reviewing it for credentials, tokens, personal data and unrelated environment details. Prefer immutable/versioned evidence records and keep the source run URL and commit SHA. Do not upload live secrets, runner registration tokens, environment dumps or raw credential-bearing logs.

## 9. Acceptance gates

- [ ] CircleCI project connected by an authorized administrator.
- [ ] First independent run completed.
- [ ] Exact PR head SHA verified.
- [ ] Node.js 24 verified.
- [ ] Focused and full test suites executed.
- [ ] JSON result and complete log retained.
- [ ] Independent reviewer examines the exact commit and evidence.
- [ ] Any material findings resolved on a new commit and re-tested.
- [ ] Release-owner decision recorded separately.

**Disposition:** portability implementation proposed on a feature branch; CircleCI activation pending; exact-head test pass pending; independent review pending; production and release HOLD.
