# QQQ–MROE DevSecOps Hardening Blueprint
**Document ID:** QQQ-MROE-DEVSECOPS-001  
**Version:** v1.0  
**Reviewed:** 2026-11-09  
**Status:** DESIGNED — architecture and test requirements only  
**Relationship:** Cross-cutting extension to the four-module cybersecurity pilot  
**Production:** HOLD

## 1. Purpose and boundary

This document reviews the proposed GitHub Actions workflow that uses SAST, dependency/secret scanning, container scanning, staging deployment and OWASP ZAP Baseline. It converts the review into a safe design baseline.

It does not create or run a workflow, deploy an application, connect to a staging host, request credentials or authorize a repository change to a live delivery pipeline. The workflow design must be adapted only after the application, repository, runner model, deployment target, owners and protected-environment policy are known.

## 2. Decision summary

**Proceed with a hardened design; do not deploy the original draft as written.**

| Original design element | Assessment | Required correction |
|---|---|---|
| `semgrep/semgrep-action@v1` | Deprecated wrapper; repository archived April 9, 2024 | Use maintained native Semgrep CI / CLI integration |
| `aquasecurity/trivy-action@master` | Mutable branch reference | Use verified full commit SHA or a supported workflow dependency lockfile |
| Trivy filesystem scan without explicit failure threshold | May report findings without failing the job | Set explicit severity policy and `exit-code` |
| Image scan checks only CRITICAL | May miss high-severity issues | Define risk-based HIGH/CRITICAL policy, exceptions and expiry |
| Separate build and scan jobs | Separate runners do not share a locally built image automatically | Pass an immutable image digest through an explicit artifact/registry handoff |
| `echo "Deploying to staging..."` | Placeholder, not deployment evidence | Implement only after staging ownership and deployment contract are approved |
| `staging.internal-app.local` on hosted runner | Private name may not resolve or be reachable externally | Document controlled private connectivity or approved isolated runner; never expose private services to the public internet for convenience |
| ZAP Baseline | Passive scan; not an active penetration test | Describe results as baseline passive findings and add separately authorized test coverage |
| No provenance/SBOM gate | Artifact origin and contents are harder to verify | Generate SBOM and build attestation; promote the same digest |
| Implicit token/secret behavior | Excess permissions and secret exposure risk | Set minimal permissions, isolate jobs and use short-lived identity where supported |

The archived Semgrep wrapper is explicitly marked deprecated by its owner: https://github.com/semgrep/semgrep-action

## 3. Proposed logical pipeline

`Pull request → Static checks → Dependency/secret/configuration checks → Isolated build → Image checks → SBOM + provenance → Protected staging approval → Deploy the same immutable digest → Passive DAST baseline → Verification and release decision`

### Stage A — Pull request checks
- Run against the proposed code with read-only repository permissions by default.
- Do not provide deployment credentials, production secrets or privileged cloud identity to untrusted pull-request code.
- Treat fork-originated contributions as untrusted input.
- Do not combine privileged pull-request event handling with checkout/execution of attacker-controlled code.
- Separate untrusted validation from trusted release workflows.

### Stage B — Source and dependency checks
- Use maintained Semgrep CI / CLI support; keep rules and their versions recorded.
- Run dependency vulnerability and license checks under a documented policy.
- Run secret scanning; findings must not be copied into CI logs or artifacts.
- Run configuration / infrastructure-as-code checks where relevant.
- Record tool version, policy/rule set, repository commit, scan scope and results.
- A scanner finding is evidence for triage, not proof of exploitability or proof that no other weakness exists.

### Stage C — Isolated build
- Use a clean, ephemeral or otherwise strongly isolated runner for trusted builds.
- Do not reuse a privileged persistent self-hosted runner for untrusted pull requests.
- Pin workflow dependencies; audit third-party actions and reusable workflows.
- Keep the default `GITHUB_TOKEN` read-only where possible; grant narrowly scoped permissions per job.
- Avoid secrets in build logs, command arguments, generated artifacts and caches.
- Build once and identify the resulting artifact by immutable digest.

### Stage D — Image and artifact assurance
- Scan the exact built image digest, not a tag that could point to different content later.
- For filesystem/image scans, configure explicit scanners and severity thresholds.
- Proposed minimum release gate: block CRITICAL findings; block HIGH findings when a fix is available or when the security owner determines that the issue is relevant to the application's exposure. All exceptions require a documented owner, rationale, expiry and compensating control.
- Generate and retain an SBOM.
- Generate an artifact attestation tied to repository, workflow, commit, environment and digest.
- Verify provenance and digest before promotion.
- Keep scan reports, SBOM and attestation references in the release evidence record.

### Stage E — Protected staging deployment
- Use a protected environment with required reviewers and environment-specific restrictions.
- Prefer short-lived OIDC credentials over long-lived cloud credentials in repository secrets, with narrow trust conditions for repository, workflow, ref and environment.
- Give deployment identity only the permissions needed for the specific staging action.
- Confirm the target environment is owned, isolated and approved for testing.
- Deploy the exact digest that passed build and scan stages.
- Record deployment actor/workflow, target, digest, timestamp, approval and rollback reference.

### Stage F — DAST and verification
- Use OWASP ZAP Baseline only against an approved, controlled target.
- Baseline scan spiders and passively analyzes; it does not perform active attacks and is not a full penetration test.
- Configure which alerts fail, warn or are accepted; assign an owner and expiry to accepted findings.
- Preserve reports and verify that the application remains healthy after the test.
- Any more intrusive testing requires a separate written scope, target-owner authorization, test window and safety plan.

## 4. GitHub Actions security baseline

1. **Dependency integrity:** use workflow dependency lockfiles when supported; otherwise pin each third-party action to a verified full-length commit SHA. Review updates deliberately.

   **Coverage boundary:** GitHub's workflow dependency lockfile covers step-level action references (`jobs.<job_id>.steps[*].uses`) and covered transitive action dependencies. It does **not** pin reusable workflow calls at job level (`jobs.<job_id>.uses`). Pin external reusable workflow references to verified full commit SHAs. Their internal action dependencies require separate coverage in the reusable-workflow source repository's own lockfile; the calling repository's lockfile does not cover those dependencies.
2. **Permissions:** define workflow defaults as least privilege and explicitly elevate only the specific job that requires it.
3. **Untrusted code:** do not expose secrets or privileged tokens to untrusted PR code. Avoid unsafe `pull_request_target` patterns.
4. **Runner isolation:** prefer ephemeral isolated runners for sensitive build/deploy tasks. Restrict access to self-hosted runner groups and do not allow untrusted workflows to reach them.
5. **Credential lifecycle:** use OIDC and short-lived cloud tokens where the provider supports it; tightly constrain trust policies.
6. **Environments:** require protected deployment environments and named approvers for staging/release actions.
7. **Artifacts:** use immutable digests, SBOMs and build provenance attestations; verify before promotion.
8. **Logs and caches:** keep secrets out of output; separate trust domains; restrict cache/artifact sharing across untrusted and trusted workflows.
9. **Audit:** record exact workflow revision, action SHAs, runner image, tool versions, policy versions, approvals and results.
10. **Recovery:** document cancellation, rollback, credential revocation and incident handling for a compromised workflow or runner.

Official references:
- Secure use: https://docs.github.com/en/actions/reference/security/secure-use
- Security for GitHub Actions: https://docs.github.com/en/actions/how-tos/secure-your-work
- OIDC with cloud providers: https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-cloud-providers
- OIDC subject and claims reference: https://docs.github.com/en/actions/reference/security/oidc
- Compromised runners: https://docs.github.com/en/actions/concepts/security/compromised-runners
- Artifact attestations: https://docs.github.com/en/actions/concepts/security/artifact-attestations

## 5. Trivy policy requirements

The Trivy Action documentation supports filesystem and image scans, configuration via action inputs or a checked-in configuration file, and explicit `exit-code` thresholds. The pipeline owner must set the scanner types and failure behavior deliberately.

Required configuration decisions:
- Filesystem scan scope: repository root and any additional build context that contains dependencies or configuration.
- Scanner types: vulnerability, secret and misconfiguration where applicable.
- Severity levels: document the chosen levels and rationale.
- Failure threshold: specify non-zero exit behavior for blocking findings.
- Unfixed findings: state whether they are block, exception or risk-acceptance items.
- Output: preserve machine-readable reports with controlled retention.
- Container scan: scan the immutable image digest produced by the build.
- Exceptions: owner, reason, compensating control, approval, expiry and recheck date.

Reference: https://github.com/aquasecurity/trivy-action

Do not silently weaken the policy to get a green build. A finding may be accepted only through the documented exception process.

## 6. Relationship to the four learning modules

| Cybersecurity module | DevSecOps connection |
|---|---|
| Network Segmentation | Separate untrusted PR validation, trusted build, artifact storage, staging and production trust zones |
| Information and Operation | Workflow identities, permissions, secrets, logs, build records, artifact integrity and deployment approvals |
| Transient Cyber Assets & Removable Media | CI runners and build agents are temporary assets; ephemeral lifecycle, clean teardown and controlled artifact movement are required |
| Air-Gapped Network | Offline build/transfer/update processes need approved ingress/egress, integrity verification, custody and recovery evidence; do not connect an air-gapped zone merely to simplify CI |

## 7. Acceptance criteria for a future isolated implementation

A future implementation may be considered **TEST-PASS** only when all applicable items below have evidence tied to the exact commit and environment:

- Workflow dependencies are locked or pinned to verified immutable references.
- Workflow and job permissions are least privilege.
- Untrusted PR execution cannot access deployment secrets, OIDC identities or privileged self-hosted runners.
- Static, dependency, secret, configuration and image scan scopes are explicit.
- Blocking thresholds and exception handling are tested.
- Build and scan refer to the same immutable artifact digest.
- SBOM and provenance attestation are produced and verifiable.
- Protected staging approval is enforced.
- Deployment uses short-lived, constrained identity where supported.
- DAST target is explicitly approved and the report scope is correctly described.
- Logs and artifacts are retained under an approved policy without leaking secrets.
- Rollback and runner-compromise response are documented and exercised.
- All results refer to the exact tested workflow revision and commit.

A green workflow is not operational acceptance. Staging verification, target-owner acceptance, independent security review and a separate release decision remain required.

## 8. Explicit non-goals and stop conditions

This blueprint does not:
- deploy code or change GitHub repository settings;
- create or access cloud accounts, identities, secrets, registries or staging workloads;
- scan any live or third-party target;
- authorize active penetration testing;
- connect an isolated OT/air-gapped environment to cloud CI;
- grant autonomous deployment or approval privileges.

Stop and keep the workflow on HOLD if the repository, workflow trust boundary, staging target owner, runner isolation, token permissions, artifact provenance or rollback path cannot be verified.

## 9. Current status

| Work item | Status |
|---|---|
| Strategic architecture review | COMPLETED as design review |
| Four-module 82-minute pilot plan | DESIGNED |
| ZTNA relationship model | DESIGNED |
| DevSecOps hardening blueprint | DESIGNED |
| Runnable GitHub Actions workflow | NOT IMPLEMENTED |
| Isolated test environment | NOT PROVISIONED |
| Historical baseline head `1ebc22fb88d9c1e2b3da355e5cd9ef3bfa7fe452` | PASS — push run `42592308765` and PR run `42592315681`; both ran 59/59 tests on ubuntu-24.04 and ubuntu-26.04 |
| Code/test follow-up head `374ff6869afc50df8b8d0728c3eb5dfe1e3d0e26` | PASS — PR run `42597078309`; 62/62 tests on each Ubuntu matrix job |
| Current evidence-validation head `d3f9beed6c9a312cb11d91944449523c0c65a482` | PASS — push run `42598034529` and PR run `42598042216`; 65/65 tests on each Ubuntu matrix job |
| Staging test / DAST execution | NOT RUN |
| Independent human security review | NOT RECORDED |
| Production deployment | HOLD |

## 10. Relationship to the MROE autopilots

The DevSecOps workstream is assessed and prioritized through the QQQ–MROE autopilot contract in `docs/QQQ-MROE-AUTOPILOT-EXTENSION-v1.md`. The learning/assessment autopilot may identify evidence gaps and recommend work; it does not scan a repository, authorize pipeline changes, grant deployment credentials or deploy an artifact. Any future runnable workflow remains a separate reviewed implementation with exact-head CI and explicit resource-owner approval.

## 11. Reference notes

- GitHub's workflow dependency lockfile covers step-level action calls and covered transitive action dependencies, but not reusable workflow calls at job level. External reusable workflow references must use verified full commit SHAs, and their internal dependencies need separate lockfile coverage in the source repository.
- GitHub recommends limiting `GITHUB_TOKEN` permissions and treating third-party actions as code that can compromise workflow context.
- NIST describes ZTNA/zero trust as protecting resources rather than treating network location as an implicit trust signal.
- NIST SP 800-82 Rev. 4 is an Initial Public Draft dated September 21, 2026, with comments due November 30, 2026; it is not a final standard. Use the current final Rev. 3 as the finalized general OT guide until Rev. 4 is finalized.
- NIST SP 1800-45 (final, June 24, 2026) provides OT remote-access architecture examples for water utilities; NIST SP 1339 (final, June 17, 2026) provides an OT backup quick-start guide.
- OWASP documents ZAP Baseline as spidering plus passive scanning; it does not perform active attacks.

This blueprint is a versioned design artefact. Any implementation must be a separate reviewed change with explicit test evidence and approval.
