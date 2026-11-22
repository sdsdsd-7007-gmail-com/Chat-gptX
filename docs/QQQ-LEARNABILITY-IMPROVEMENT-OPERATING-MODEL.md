# QQQ Learnability and Continuous Improvement Operating Model

**Version:** 1.0.0  
**Status:** Proposed operating standard; adoption requires project-owner review  
**Applies to:** Project Q / QQQ engineering, CI, automation, documentation and operational-readiness work  
**Current reference:** PR #67, exact-head CI portability and Smarter Testing

## 1. Purpose

Turn every engineering cycle into a repeatable learning loop. Improve decisions and delivery without confusing activity with progress, configuration with execution, or a successful test with operational approval.

## 2. Operating principles

1. Evidence before assertion: record source, commit, timestamp, environment and reviewer.
2. Small, reversible experiments: isolate one meaningful change and define rollback before execution.
3. Blameless diagnosis: classify the failure phase; do not assign cause without logs.
4. Learning closure: each incident or experiment produces a lesson, a decision and a follow-up owner.
5. Human accountability: automation may analyze, test and recommend; it must not manufacture approvals or bypass protected gates.
6. Honest metrics: unknown values remain UNKNOWN; targets are not reported as achievements.
7. Versioned knowledge: material changes are traceable to a commit, document version and evidence record.

## 3. Continuous learning cycle

SCAN → FRAME → STUDY → HYPOTHESIZE → EXPERIMENT → VERIFY → REFLECT → STANDARDIZE → VERSION → REASSESS

| Stage | Required output | Completion evidence |
|---|---|---|
| Scan | Opportunity, defect or new practice | Source and date |
| Frame | Problem statement, scope and impact | Accepted problem record |
| Study | Relevant docs, alternatives and constraints | Source-backed comparison |
| Hypothesize | Expected result and measurable prediction | Baseline and target |
| Experiment | Small, bounded implementation | Branch and commit |
| Verify | Test and quality results | Logs, reports and exact SHA |
| Reflect | Expected vs actual; root cause confidence | After-action review |
| Standardize | Adopt, revise or reject decision | Reviewer and rationale |
| Version | Updated code/docs and restore point | Commit, PR and version |
| Reassess | Next priority and owner | Dated action record |

## 4. KPI scorecard

Targets below are proposed control thresholds, not measured achievements. Establish baselines from at least 10 comparable completed runs where possible; with fewer runs, report the sample size and avoid over-interpreting results.

| KPI | Definition | Initial target | Evidence source |
|---|---|---:|---|
| Exact-head integrity | Runs whose checked-out SHA equals intended SHA / eligible runs | 100% | CI environment and verifier JSON |
| Required test execution | Runs where focused and full suites actually execute / eligible runs | 100% | CI logs and test report |
| Test-result retention | Executed test runs with valid JUnit results retained / executed runs | 100% | CircleCI Tests tab and artifacts |
| CI reliability | Passing eligible runs / completed eligible runs, excluding documented infrastructure blocks | ≥95% rolling 30 days | CI history |
| Evidence completeness | Runs with SHA, Node version, exit codes, log and report / eligible runs | 100% | Evidence artifacts |
| Review coverage | Material changes with independent review / material changes | 100% | PR review records |
| Change failure rate | Changes causing verified regressions / deployed changes | Establish baseline; reduce trend | Incident and release records |
| Mean time to diagnose | Median time from detected failure to evidence-backed classification | Establish baseline; improve trend | Incident timeline |
| Learning closure | Completed incidents/experiments with documented lesson and action / completed incidents/experiments | ≥90% | After-action register |
| Rollback readiness | Release candidates with a demonstrated rollback / release candidates | 100% | Staging exercise record |
| Documentation freshness | Critical docs reconciled with current implementation / critical docs | 100% at release gate | Version review |

### Measurement rules

- Report numerator, denominator, time window, source and sample size.
- Separate product/test failures from provider provisioning, billing, configuration and unknown failures.
- Do not count PENDING, skipped or unstarted jobs as test passes.
- A green badge without exact-SHA evidence does not satisfy the integrity KPI.
- A target is a desired threshold, not a claim about current performance.
- Review thresholds monthly and change them only with a documented rationale.

## 5. Evidence record

Every significant milestone should have an evidence record with these fields:

- evidence_id
- workstream
- milestone
- commit_sha
- branch
- environment
- tool_and_version
- started_at_utc
- completed_at_utc
- command_or_test_suite
- exit_code
- artifact_locations
- result_classification
- reviewer
- decision
- known_limitations
- next_action_owner
- next_review_date

Use these result classifications: PASS, FAIL, BLOCKED, NOT_RUN, PENDING, UNKNOWN. Never convert PENDING, NOT_RUN or UNKNOWN to PASS.

## 6. Version-control policy

- Use short-lived feature branches and small, reviewable commits.
- Keep one logical purpose per commit where practical.
- Link each material commit to a PR, issue or change record.
- Preserve exact commit SHAs in CI evidence.
- Use semantic versions for maintained documents and interfaces: major for incompatible change, minor for backward-compatible capability, patch for corrections.
- Update implementation inventories when the actual executor, workflow, dependency or operational state changes.
- Do not tag a release while required checks or approvals are pending.
- Keep a known-good restore point and document rollback steps before production changes.
- Never rewrite or conceal failed evidence; append corrected evidence with a new timestamp and commit.

## 7. Decision and approval gates

| Gate | Minimum evidence | Decision owner |
|---|---|---|
| Design accepted | Requirements, threat/risk review, alternatives | Design owner |
| Implementation complete | Code, tests authored, docs updated | Engineering owner |
| Technical verification | Exact SHA, supported runtime, required tests, artifacts | CI/engineering owner |
| Independent review | Reviewer decision on exact commit and evidence | Independent reviewer |
| Staging acceptance | Representative scenarios, telemetry, recovery/rollback | Operational owner |
| Release authorization | All required gates, release notes, rollback plan | Authorized release owner |

No automated agent may self-assign the independent reviewer or release approver role.

## 8. Current PR #67 application

Current state at the time of this document's creation:

- CircleCI configuration uses Docker with resource_class small and cimg/node:24.11.0.
- Two named suites are defined: qqq-specialist-factory and qqq-full-suite.
- The verifier performs circleci testsuite doctor and circleci testsuite run for both suites, records results in JSON schema v2, and checks the exact SHA and Node 24.
- JUnit and diagnostic artifacts are configured under CircleCI teardown.
- The latest observed CircleCI status is PENDING for the exact current PR head. Authenticated job logs and actual test results are not available through the connected GitHub integration.
- GitHub Actions has not returned a PR-triggered run for the latest observed head.
- Independent review, staging acceptance and release-owner approval remain outstanding.
- PR #67 remains draft and unmerged; production remains HOLD.

Therefore, current KPI values for test execution, test pass rate, JUnit retention and independent review are UNKNOWN or NOT_VERIFIED, not 100%.

## 9. After-action review template

For each completed cycle, record:

1. Expected outcome.
2. Actual outcome and evidence.
3. What worked and why.
4. What failed or remained blocked.
5. Root cause and confidence level.
6. Unexpected effects and risks.
7. Lesson to preserve.
8. Corrective/preventive action, owner and due date.
9. KPI impact and baseline update.
10. Commit/version and next-cycle decision.

## 10. Improvement rule

IMPROVEMENT = VERIFIED OUTCOME + REUSABLE LEARNING + CONTROLLED CHANGE

The cycle is complete only when the result is measured, the evidence is retained, the decision is recorded and the next action has an accountable owner. A cycle may close as BLOCKED or NOT_RUN when external dependencies prevent execution; that is transparent closure, not successful delivery.
