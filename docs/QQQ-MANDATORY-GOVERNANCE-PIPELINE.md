# QQQ Mandatory Governance Pipeline

**Version:** 0.2.0-draft  
**Implementation status:** reference orchestrator and unit tests authored on the governance feature branch; repository-wide enforcement and live adapters are not yet proven.

## Non-bypassable stage order

The `runMandatoryGovernancePipeline` entrypoint enforces this order:

1. Self-review against task contract.
2. Independent verification of output, sources, data and tests.
3. Strict approval by an authenticated approver distinct from the verifier.
4. Execution authorization.
5. Audit readiness and audit contract.
6. Rollback readiness.
7. Continuous-improvement/evaluation gate.

Every gate must return explicit `allowed: true`, a non-empty evidence reference list and an actor identity. Missing adapters, errors, ambiguous results or missing evidence fail closed. The execution callback is not invoked until every gate passes.

## Failure handling

- Gate failure: stop before side effects and return `BLOCKED`.
- Execution failure: attempt rollback and persist an incident audit event. If incident-audit persistence also fails, the result still preserves the execution failure and `rollbackResult`; inspect `auditFailure` as a separate integrity incident.
- Audit persistence failure after an otherwise successful execution: treat as a critical integrity incident and attempt rollback. The result remains `AUDIT_FAILURE` even when rollback fails; callers must inspect the full `rollbackResult` (not only the state) and initiate recovery when `rollbackResult.success !== true`. Do not relabel this outcome as `ROLLBACK_REQUIRED`, because the audit-integrity failure is the primary incident.
- Rollback failure: when returned as `ROLLBACK_REQUIRED`, do not represent the system as recovered. An `AUDIT_FAILURE` result can also contain a failed rollback and must be treated as requiring recovery.

## Integration contract

Production agent routers must expose only this governed entrypoint for state-changing operations. Raw provider calls may draft or analyze but must not possess write privileges. Bind task permissions, provider identity, environment, control IDs and approval to a canonical proposal digest. Approval must be authenticated, time-limited, single-use and replay-protected by a separately operated service.

## Required deployment controls

- CI must run schema validation, unit tests, security scans and policy checks on the exact commit.
- Protected branch rules must require all named checks and independent code-owner review.
- Auto-merge may be enabled only after required checks and reviews pass; it must not deploy production by itself.
- Staging deployment must run health, data-integrity, rollback and recovery tests.
- Production rollout must be gradual with explicit operational approval, monitoring thresholds and automatic rollback.
- Secrets belong in GitHub Actions Secrets or an approved secret manager; never commit tokens or expose them in logs.

## Honest limitations

This branch code is an orchestration reference. It does not by itself install provider adapters, secret stores, signed approval, WORM audit storage, staging infrastructure, production rollback automation or enforce every existing agent path. Those integrations require separate implementation and evidence. Production remains HOLD until verified.


## Automated workflow integration

The dedicated `.github/workflows/qqq-mandatory-governance.yml` workflow runs on pull-request updates, pushes to the main/feature branches, and manual dispatch. It executes the governance orchestrator and audit-gate contract tests, the full Node test suite, JSON Schema validation and a patch-integrity check. A final `governance-result` job uses an always-run, fail-closed dependency check so failed or skipped contract checks cannot produce a successful workflow result.

The workflow creates a distinct status check named `governance-result`. Repository administrators must explicitly add that exact check (and the existing validation check) to protected-branch required status checks, require independent approval and resolved conversations, and verify the rules through repository settings. This workflow does not change branch protection by itself.

**Scope boundary:** CI validates the code contracts and test suite. It does not automatically call production approval/evidence adapters for every business task, intercept every provider write path, or authorize deployment. Runtime enforcement still requires all state-changing integrations to expose only the governed entrypoint, deny direct write privileges, and provide authenticated adapters. No auto-merge or production deployment is enabled by this workflow.
