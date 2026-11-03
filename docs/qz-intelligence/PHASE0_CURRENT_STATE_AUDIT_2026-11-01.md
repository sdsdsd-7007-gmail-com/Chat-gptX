# QZ Phase 0 — Current-State Audit and Execution Register
**Audit date:** 2026-11-01  
**Document ID:** QZ-PHASE0-AUDIT-2026-11-01  
**Status:** Evidence review completed for the listed sources; remediation tasks proposed, not deployed.  
**Release decision:** PRODUCTION HOLD.

## Executive decision
The current evidence supports continuing controlled documentation and read-only validation. It does not support production activation, universal synchronization, or an "autopilot running continuously" claim. The v114.0 concept remains aligned to the existing Dropbox v121.0 assurance pack and does not replace it.

## 1. Source inventory reviewed

### Dropbox
Reviewed the following existing files in namespace 13757222513:
- `PROJECT_QZ_v121_README.md`
- `PROJECT_QZ_v121_CHANGELOG.md`
- `PROJECT_QZ_v121_Performance_Progress_Report.md`
- `PROJECT_QZ_v121_Evidence_Claims_Register.csv`
- `PROJECT_QZ_v121_Release_Gate_Matrix.csv`
- `PROJECT_QZ_v121_Agent_Assurance_Test_Catalog.csv`
- Existing implementation folder listing and tests/metrics folder listing.

The v121 README states that the pack is an offline/local assurance artifact pack, 94 tests are proposals and none was run in the pack build, timing observations are not present in the reviewed artifacts, and release remains HOLD. The destination map is not proof that every target subproject has received or activated a live service.

### GitHub branches
Eight repository branches were returned by the branch inventory endpoint:

| Branch | Commit | Workflow inventory | Branch protection API field |
|---|---|---|---|
| main | `2c05d6678054cd9848e6615817ae5e09f0075fcd` | No workflow file found | protected=false |
| feature/qz-intelligence-subprojects-v1 | `91ecca4756fe787b821280ff9b4e88c1756c13d0` | No workflow file found | protected=false |
| feature/qz-autopilot-master-control-register-001 | `518eae7e9a802530b11140e4af46d643e93e4218` | No workflow file found | protected=false |
| feature/qz-assd-foundation | `8aa8c07e4f2628b3b19fc52556b8a9a86e7603d2` | qz-validation.yml | protected=false |
| feature/qz-hardening-recommendations | `6ff8a503875ec100932f684cd925837accacf992` | qz-validation.yml | protected=false |
| feature/qqq-isp-study-megaengine-v100-vision | `adf69686c1365a445a53bc1b951a90625c07fbbc` | qz-validation.yml | protected=false |
| project-q/controlled-foundation | `a65228ff3d1d06c9cd8341e23858649335449039` | project-q-checks.yml | protected=false |
| project-q/security-hardening-q-sec-02 | `2c1068f2c94ef8edb5d72f6eb238a5aa6ff385a7` | project-q-checks.yml | protected=false |

The API's `protected=false` is an observed branch field, not proof that every possible organization-level rule or external control is absent. No branch protection/ruleset enforcement was verified for these branches. The connected API previously could not confirm full ruleset settings; treat protection as NOT VERIFIED and obtain owner/admin confirmation.

## 2. Workflow dependency findings

Four workflow files were inspected:
- QZ validation on feature/qz-assd-foundation.
- QZ validation on feature/qz-hardening-recommendations.
- Project Q checks on project-q/controlled-foundation.
- Project Q checks on project-q/security-hardening-q-sec-02.

Findings:
1. QZ validation workflows use mutable major-tag references `actions/checkout@v7` and either `actions/setup-node@v7`. The permissions block is read-only (`contents: read`), which is a good baseline, but the action references should be pinned to verified full commit SHAs or covered by a supported lockfile with complete coverage evidence.
2. Project Q check workflows already pin checkout and setup-python to full commit SHAs and set `persist-credentials: false`. This is a stronger dependency-integrity baseline.
3. No remote reusable workflow call using `jobs.<id>.uses` was found in the four workflow files inspected. The upstream reusable-workflow lockfile coverage issue is therefore not a confirmed exposure in this inspected set.
4. The inspection was limited to the eight branches listed above and four workflow files found. It is not a claim about deleted branches, tags, forks, external workflows, or all historical commits.
5. No workflow files were changed in this audit. A SHA pin must be verified against the action's own upstream repository and reviewed before a workflow change is accepted.

## 3. Pull request and CI state

| PR | State at audit | Exact head | CI workflow runs returned for head | Decision |
|---|---|---|---|---|
| #9 QZ Intelligence subprojects | Open, draft | `91ecca4756fe787b821280ff9b4e88c1756c13d0` | None returned | Keep draft; no CI evidence |
| #8 QZ master control register | Open, draft | `518eae7e9a802530b11140e4af46d643e93e4218` | None returned | Keep draft; no CI evidence |

The default branch `main` did not contain a workflow file in the inspected tree, which helps explain why documentation-only PRs #8 and #9 have no PR workflow runs returned. Do not describe either PR as CI-passed. Mergeability reported by GitHub is not a quality or release approval.

## 4. Baseline assurance state

From the Dropbox v121 README/changelog/report:
- 94 proposed tests; none run in the pack build.
- 42 release gates in the combined design register; critical/open gates remain.
- 37 risk entries and 30 evidence-traceability links are inventory counts, not resolved risks or proven controls.
- No trustworthy application runtime or end-to-end latency series was present in the reviewed v121 artifact pack.
- The production decision remains HOLD / NOT APPROVED.

Keep three graphs separate:
1. Design-inventory counts by version.
2. CI workflow duration/outcome for identified commits and runs.
3. Application/runtime performance, which remains NOT CAPTURED until timestamped raw events exist.

## 5. Remediation backlog

| ID | Priority | Task | Acceptance evidence | Status |
|---|---|---|---|---|
| P0-01 | P0 | Obtain owner/admin confirmation of branch protection and required independent review for main and release branches | Exported ruleset/branch settings; required reviewers/checks; test evidence | OPEN |
| P0-02 | P0 | Assign accountable owner and independent reviewer to each critical gate and test group | Signed responsibility matrix; no self-approval | OPEN |
| P0-03 | P0 | Review and pin QZ workflow actions to verified full commit SHAs, or adopt a supported dependency lockfile with explicit coverage review | Reviewed diff, upstream SHA provenance, lock verification, CI | OPEN |
| P0-04 | P0 | Add CI to the default branch and required PR checks for documentation/schema validation | Workflow on main; successful exact-head PR run; enforced required check | OPEN |
| P1-01 | P1 | Run synthetic negative tests for identity, delegation, changed approvals, replay, source provenance and prompt injection | Raw logs, environment/version, expected/actual, independent review | NOT RUN |
| P1-02 | P1 | Run sync/reconciliation fixtures for duplicate, stale, missing, conflicting and offline-edited records | Before/after manifest; no unexplained mismatch; recovery evidence | NOT RUN |
| P1-03 | P1 | Build cryptographic asset inventory before any PQC migration decision | Protocol/algorithm/library/endpoint inventory with owners and migration blockers | NOT STARTED |
| P1-04 | P1 | Start read-only pilot with timestamped instrumentation and manual/simple baseline | At least two comparable observations; source data; p50/p95/p99 and quality denominator | NOT STARTED |
| P1-05 | P1 | Verify Dropbox destination mapping by enumerating actual files and owners | Per-project path, item ID, revision, permissions and owner inventory | OPEN |
| P2-01 | P2 | Consider sandbox-only read-only agent workflow evaluation | Verified release, isolated environment, bounded permissions, reviewer disposition | NOT STARTED |

## 6. Recommended control design

- Default workflow token permissions to read-only; grant additional scopes only to the specific job that requires them.
- Pin third-party actions to verified full-length commit SHAs where a reviewed lockfile does not provide the required coverage.
- Treat untrusted issue/PR content as data, not instructions; never interpolate it into executable shell commands.
- Separate model reasoning from deterministic authorization. A model cannot approve its own proposed action.
- Bind approvals to action, version, environment, resource, scope and expiry; reject changed or expired approvals.
- Preserve raw event provenance and immutable evidence references; missing observations are UNKNOWN, not zero.
- Give each job a bounded timeout, retry budget, cancellation path and stop condition.
- Keep production credentials and write access out of research and read-only pilots.

## 7. New standards/research applied

- GitHub Secure Use guidance: pin actions to full-length commit SHAs, verify the SHA belongs to the upstream action repository, and audit action source. GitHub also describes workflow dependency lockfiles as a stronger option when supported and correctly scoped.
- NIST IR 8547 (final, 27 October 2026): use a cryptographic inventory and risk-based transition plan for actual systems; do not invent or deploy a custom cipher.
- NIST NCCoE PQC migration guidance: inventory algorithms, protocols, keys/certificates metadata, dependencies, data lifetime and responsible suppliers before migration.
- OWASP Agent Control Standard (September 2026): candidate framework for inspectability, traceability, runtime middleware hooks and portable policy controls; evaluate against the project's threat model before adoption.

## 8. Release decision and next step

**Production remains HOLD.** No services were activated, no production credentials were used, no workflow files were modified, and no new tests are claimed as executed.

Next action: resolve P0-01 through P0-04 with the repository owner/admin and independent reviewer. Only then begin the synthetic test and read-only pilot phases. A successful documentation commit or mergeability flag is not a release gate pass.

## References
- GitHub secure use: https://docs.github.com/en/actions/reference/security/secure-use
- GitHub Actions SHA pinning policy: https://github.blog/changelog/2025-08-15-github-actions-policy-now-supports-blocking-and-sha-pinning-actions/
- NIST IR 8547 final: https://csrc.nist.gov/pubs/ir/8547/final
- NIST PQC migration FAQs: https://pages.nist.gov/nccoe-migration-post-quantum-cryptography/
- OWASP Agent Control Standard: https://genai.owasp.org/resource/agent-control-standard-acs/
