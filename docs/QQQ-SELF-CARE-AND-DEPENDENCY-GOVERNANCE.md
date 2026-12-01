# QQQ Self-Care, Dependency Intelligence and Learning-Gated Automation v1.0

**Status:** Implementation proposal in a stacked pull request.  
**Execution boundary:** Read-only review, test execution and report generation. No production deployment, automatic merge, permission change, direct source mutation or model promotion.

## 1. Purpose

Move from reactive maintenance to evidence-led self-care. The supervisor evaluates declared components, runtime dependencies, test outcomes, evidence freshness and learning proposals. It produces a versioned care plan tied to the exact source commit.

The supervisor is separate from the builder. It may recommend a correction or dependency update, but it cannot approve its own proposal or bypass the normal branch, test, review and release process.

## 2. Self-care control loop

`OBSERVE → CHECK FRESHNESS → CLASSIFY → DIAGNOSE → RECOMMEND → TEST → REVIEW → RECORD → REASSESS`

When a safe, idempotent, read-only check fails, one bounded retry may be recommended. Mutating retries are prohibited. Stale or missing required observations produce HOLD. High or critical dependency security findings produce SECURITY_HOLD.

| State | Meaning | Response |
|---|---|---|
| HEALTHY | Required observations are fresh and checks pass | Continue routine monitoring |
| DEGRADED | Optional service is absent, update is available, security status is unknown, or learning candidate awaits review | Prepare a bounded review item |
| HOLD | Required evidence is missing/stale, a required component failed, or a critical dependency is unavailable | Stop promotion and request owner review |
| SECURITY_HOLD | High/critical vulnerability evidence | Security-owner review; no automatic update or deployment |

## 3. Learnability-dependent care

A learning proposal is eligible for independent review only when it includes:

- Baseline and candidate versions.
- Comparable baseline and observed measurements.
- Adequate sample size.
- Reproducible evidence.
- Evidence references.
- Independent review marked PASS.
- Measurable improvement in the declared direction.

Eligibility is not authorization. The supervisor always returns `modelPromotionAuthorized: false`. A candidate is assessed, tested and reviewed before any version can be promoted.

## 4. Automation boundaries

### Automated in this proposal

- Repository and governance-file presence checks.
- KPI registry contract check.
- Node.js 24 runtime check.
- Exact-source-commit comparison.
- Full regression-test execution.
- Freshness and dependency-state classification.
- Learning-proposal eligibility checks.
- Self-care JSON report generation and artifact retention.
- Weekly Dependabot proposals for GitHub Actions references.

### Recommendations only

- Dependency update installation.
- Code repair.
- Model retraining or adaptation.
- Unit generation and capability expansion.
- Production deployment or rollback.
- Permission and policy changes.

Any approved code change must occur on an isolated branch, run exact-head checks, preserve evidence and receive independent review. No automatic merge is enabled.

## 5. Dependency and tool selection — evidence-led

Use the smallest reliable toolchain that solves the problem. Avoid installing overlapping tools or connecting providers before there is an operational need.

| Resource | Intended role | Adoption decision |
|---|---|---|
| GitHub Actions | CI, scheduled self-care and artifact reports | Used by the repository |
| Dependabot | Weekly GitHub Actions version-update PRs | Configuration added; activation requires this change to reach the default branch |
| Renovate | Dependency dashboard and broader dependency orchestration | Alternative only; not enabled alongside Dependabot |
| OpenTelemetry | Common traces, metrics, logs and service identity | Reference only; no collector or deployed service currently connected |
| MLflow Model Registry | Model version, lineage, tags and controlled lifecycle | Future option when model assets and experiments are registered |
| DVC | Dataset and pipeline versioning | Future option when large/remote datasets require it |
| Kubernetes Operator pattern | Desired-state reconciliation and controller-based service care | Future option if QQQ becomes a deployed long-running service |
| SLSA provenance | Build provenance and artifact attestations | Eligibility must be checked for this private repository before enabling |

### Official resources

- GitHub Dependabot version updates: https://docs.github.com/en/code-security/how-tos/secure-your-supply-chain/secure-your-dependencies/configure-version-updates
- Renovate Dependency Dashboard: https://docs.renovatebot.com/key-concepts/dashboard/
- Renovate automerge guidance: https://docs.renovatebot.com/key-concepts/automerge/
- OpenTelemetry service semantic conventions: https://opentelemetry.io/docs/specs/semconv/resource/service/
- MLflow Model Registry: https://mlflow.org/docs/latest/model-registry/
- DVC documentation: https://dvc.org/doc
- Kubernetes Operator pattern: https://kubernetes.io/docs/concepts/extend-kubernetes/operator/
- SLSA provenance: https://slsa.dev/how-to/get-started

Dependabot is selected for the current repository because the active dependency surface is GitHub Actions workflows and the codebase has no root npm package manifest. Renovate is not enabled simultaneously to avoid duplicate update PRs. Dependabot proposes reviewable updates; it does not auto-merge them.

SLSA attestations are not enabled here. GitHub's current documentation distinguishes public-repository availability from private/internal repository plan eligibility; verify the repository's plan before relying on attestations. The report SHA-256 digest is an integrity checksum, not a signature or provenance attestation.

## 6. Report and observability contract

Each self-care report includes:

`schemaVersion, supervisorVersion, evaluatedAtUtc, sourceCommit, expectedSourceCommit, runId, status, components, dependencies, learningProposals, recommendations, forbiddenActions, policyVersion, testOutcome, reportDigestSha256`

The report digest detects accidental or later content changes when recalculated. It does not establish publisher identity, semantic correctness or immutable storage.

For future services, use stable OpenTelemetry resource identifiers such as `service.namespace`, `service.name` and `service.instance.id`; do not fabricate service telemetry before a service exists.

## 7. Background and foreground operation

- **Foreground:** the same Node CLI can be run manually and writes a local report.
- **Pull-request mode:** the workflow checks the PR source SHA, runs the full test suite, generates an artifact and fails closed on HOLD.
- **Scheduled mode:** the daily workflow runs from the default branch after this workflow is merged there. A schedule defined only on an unmerged feature branch is not an active production schedule.
- **Offline mode:** the evaluator remains dependency-free and local; unavailable external services are marked NOT_CONNECTED rather than assumed healthy.

## 8. Acceptance gates

1. Supervisor unit tests pass.
2. Full Node.js 24 suite passes on the exact source SHA.
3. Self-care report records matching expected and actual source commits.
4. Missing/stale required observations and critical vulnerabilities produce HOLD.
5. No action is executed outside the read-only allowlist.
6. Artifact is uploaded and retrievable.
7. Independent review and operational-owner acceptance are recorded before any production activation.

## 9. KPI definitions

| KPI | Definition |
|---|---|
| Self-Care Coverage | Required components with fresh observations / required components |
| Evidence Freshness | Fresh required observations / all required observations |
| Recovery Recommendation Quality | Accepted remediation recommendations / recommendations reviewed |
| Retry Containment | Transient read-only failures recovered within retry budget / eligible transient failures |
| Dependency Review Coverage | Dependencies with verified version and security status / dependencies in scope |
| Learning Eligibility Rate | Learning proposals meeting evidence/sample/reproducibility gates / proposals assessed |
| Regression Escape Rate | Accepted changes that later introduce a confirmed regression / accepted changes |
| Verified Improvement Rate | Improvements independently verified / improvements claimed |

Do not publish a percentage when its denominator is missing or zero. Missing observations are UNKNOWN, not PASS.

## 10. Current status boundary

This is a repository-level self-care supervisor. It does not yet monitor cloud infrastructure, external provider uptime, seismic stations, live data feeds, databases or deployed services. Those require actual connectors, identity, telemetry, access approvals and operational adapters. Their status remains NOT_CONNECTED until demonstrated.
