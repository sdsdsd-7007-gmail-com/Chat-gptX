# QQQ CI Runner Portability and Verification

**Version:** 2.0.0  
**Provider:** GitHub Actions only  
**Scope:** exact-head Node.js 24 verification and retained evidence  
**Release posture:** Production HOLD until independent review, staging acceptance, rollback readiness and formal release approval.

## 1. Active verification path

- GitHub Actions runs the exact-head Node.js 24 verifier.
- The workflow checks out the pull-request source SHA, validates the checked-out SHA, and runs focused and full repository tests.
- Workflow permissions are limited to read access where possible; checkout credentials are not persisted.
- JSON results and logs are uploaded as workflow artifacts.
- The verifier can also run locally in a Node.js 24 environment.

## 2. Provider boundary

CircleCI was removed from this repository branch. There is no CircleCI workflow configuration or CircleCI-specific test-suite invocation in the active verification path. The external CircleCI project was removed by the repository owner; that provider-side action is user-reported and is not independently observable through the GitHub connection.

No alternate CI provider is configured or implicitly connected.

## 3. Evidence protocol

For every run:
1. Record the exact source commit SHA and compare it with the checked-out SHA.
2. Confirm Node.js major version 24.
3. Execute the focused specialist tests and full repository suite.
4. Retain the JSON result and complete log against the same commit SHA.
5. Classify missing logs, skipped jobs, unstarted jobs or missing artifacts as NOT VERIFIED—not PASS.
6. Record reviewer, decision, known limitations and next owner.

## 4. Failure classification

| Evidence | Classification | Required response |
|---|---|---|
| Tests execute and fail | FAIL | Correct code on a new commit; rerun exact head |
| Job fails before steps or has no logs | BLOCKED / UNKNOWN | Obtain GitHub Actions diagnostics; do not claim tests ran |
| Checked-out SHA differs | Integrity failure | Reject the run |
| Node major is not 24 | Environment failure | Reject the run |
| Required artifacts are missing | Evidence incomplete | Verification NOT VERIFIED |
| Both suites pass on the exact SHA and artifacts are retained | Technical CI PASS | Continue independent review; not production approval |

## 5. Acceptance gates

- [x] GitHub Actions selected as the sole repository CI provider.
- [x] CircleCI configuration and provider-specific verifier path removed from this branch.
- [ ] Fresh GitHub Actions exact-head run passes after this cleanup commit.
- [ ] Focused and full test results and artifacts verified on the same SHA.
- [ ] Independent review of exact commit and evidence.
- [ ] Staging acceptance and operational-owner decision.
- [ ] Rollback readiness demonstrated.
- [ ] Separate authorized release-owner approval.

**Disposition:** CI configuration cleanup is implemented on the feature branch; fresh exact-head verification and independent release gates remain pending. Production remains HOLD.
