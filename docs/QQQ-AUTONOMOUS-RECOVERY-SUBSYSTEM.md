# QQQ Autonomous Recovery Subsystem — v0.1

**State:** proposed in PR #67; not active until this workflow is present on the PR base/default branch and GitHub schedules or dispatches it.
**Mode:** read-only diagnostics. No release authority.

## Purpose

Keep the project moving when one CI provider fails before test steps or cannot provide logs. The subsystem collects exact-SHA evidence and classifies the next action; it does not declare success from missing logs.

## Engines

1. **Signal Intake** — reads the triggering event and exact head SHA.
2. **Run Resolver** — locates the Node 24 verification workflow for that SHA.
3. **Evidence Collector** — retrieves run/job/step metadata through GitHub's read-only API.
4. **Failure Classifier** — distinguishes missing run, pre-step/provider failure, failed step, and incomplete execution.
5. **Safe Next-Action Router** — recommends diagnostics or log review; never blindly reruns.
6. **Evidence Packager** — writes schema-versioned JSON and uploads it for 14 days.
7. **Learning/KPI Ledger** — the report schema is the initial evidence record; measured KPI history must be retained separately before trends are claimed.
8. **Governance Gate** — reports release authorization as false and leaves independent review, CircleCI, staging, and owner approval separate.

## State and routing

- `TARGET_RUN_NOT_FOUND` → wait for exact-SHA run; no pass/fail claim.
- `PRE_STEP_PROVIDER_FAILURE_DIAGNOSTICS_REQUIRED` → inspect runner/workflow initialization in provider UI; no blind retry or code change based only on missing steps.
- `STEP_FAILURE_REQUIRES_LOG_REVIEW` → inspect failed-step logs and fix on a branch.
- `GITHUB_ACTIONS_PASS_CIRCLECI_NOT_VERIFIED_HERE` → verify CircleCI and all other release gates independently.
- `EVIDENCE_COLLECTION_ERROR` → repair read-only API permission or provider availability; do not alter production.

The collector records step names and conclusions only, not raw logs or secrets. It never changes source, reruns workflows, creates issues, merges PRs, or approves release.

## Trigger and activation

The workflow includes PR-change, manual-dispatch, and six-hour schedule triggers. GitHub requires the workflow to be available on the applicable base/default branch for those triggers. Because PR #67 is stacked on a feature branch, this workflow is **not guaranteed to execute from this PR head alone**. It must first be reviewed and placed on the appropriate base/default branch through the repository's normal PR process.

## KPI definitions (targets, not measured results)

- Exact-SHA evidence coverage = runs with SHA + run ID + job status + retained report / eligible runs.
- Diagnostic completeness = failed runs with actionable provider/step classification / failed runs.
- Blind retry rate = retries issued without new diagnostic evidence / all retries. Target: 0.
- False-pass rate = failed or unverified runs labeled PASS / all reported runs. Target: 0.
- Recovery lead time = timestamp of first failure to timestamp of verified next successful run, measured only when both timestamps exist.
- Evidence retention coverage = reports successfully uploaded / reports generated.

Every KPI requires numerator, denominator, time window, and source artifact before it can be called measured.

## Current incident

The checked head `cd32047fafba2f60166fc3a95741d039e85e0d2b` had GitHub Actions failure with no step trace/artifacts and CircleCI failure. The correct state remains test execution **NOT VERIFIED**, cause **UNKNOWN**, PR **DRAFT/UNMERGED**, production **HOLD**. The new commits add a read-only recovery proposal; they do not resolve provider-side runner diagnostics.

## Acceptance checklist

- [ ] Workflow YAML lint/validation passes.
- [ ] Node 24 script test on a real runner passes.
- [ ] A known success run is classified without overstating CircleCI.
- [ ] A pre-step failure is classified as provider diagnostics required.
- [ ] JSON report artifact is retained and readable.
- [ ] Independent review completed.
- [ ] Workflow activated through an approved base-branch PR.
