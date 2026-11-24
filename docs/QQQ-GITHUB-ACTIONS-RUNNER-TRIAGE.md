# QQQ GitHub Actions Runner Failure — Evidence & Triage

**Finding:** QQQ-CI-RUNNER-001  
**Repository:** `sdsdsd7007-uxx/Chat-gptX` (private)  
**Observed:** 24 November 2026  
**Disposition:** CI BLOCKED / ROOT CAUSE UNKNOWN

## 1. Observed evidence

Latest verified PR head at review time: `f5b9bdeed55f725ff2b216eb8eb1f47ca07a7010`.

Latest associated run:
- Workflow: Project QZ and QQQ Contract Validation
- Run number: `1924`
- Run ID: `45375168310`
- Job: Node and QQQ contract tests (`ubuntu-latest`)
- Job ID: `138379326827`

Immediately preceding runs:
- Run #1922, ID `45375033279`, job `138378854248`.
- Run #1919, ID `45374708183`, job `138377698696`.
- Conclusion: `failure`
- Steps API: empty array (`steps=[]`)
- Job logs: HTTP 404 `BlobNotFound`

Earlier runs on Ubuntu 24.04, Ubuntu 26.04 and ubuntu-slim, followed by two ubuntu-latest runs (#1919 and #1922), show the same pre-step failure pattern. Re-running failed jobs did not yield a recorded step or log stream. The workflow now uses `ubuntu-latest`; this did not resolve the issue.

## 2. Diagnosis boundary

A job with no recorded steps and no log blob has not produced evidence that checkout, Node setup, Python setup, schema validation or application tests actually ran. This is consistent with a failure before workflow-step execution, such as job dispatch, hosted-runner provisioning, account usage restriction, or repository Actions policy.

**The exact cause is not established.** Missing logs are not proof of a billing problem, and a successful-looking YAML edit cannot fix an upstream runner allocation restriction.

At the time checked, GitHub Status showed Actions operational. That does not rule out a repository/account-specific usage limit or policy restriction.

## 3. User/account checks required

1. In GitHub account Settings, inspect Billing & licensing → Usage and the GitHub Actions usage/budget details for the current billing cycle. This repository is private; hosted-runner use for private repositories consumes included account compute usage and may be subject to additional charges after the included amount is consumed.
2. Check repository Settings → Actions → General: confirm Actions are enabled and hosted runners are permitted under repository and account policies.
3. Confirm whether any account budget has a stop-usage threshold that has been reached. Do not increase a spending limit or enable paid usage without reviewing the expected charge and obtaining the account owner's authorization.
4. If usage and policies look normal, send GitHub Support the repository, run IDs and job IDs below. GitHub-side runner telemetry is not exposed through the repository logs in this failure mode.

Evidence identifiers for support:
- Run `45375168310`, job `138379326827`
- Run `45375033279`, job `138378854248`
- Run `45374708183`, job `138377698696`
- Run `45373795331`, job `138374514166`
- Run `45362016225`, jobs `138334170225` and `138334170534`

## 4. Source references

- GitHub Actions billing and included usage: https://docs.github.com/en/actions/concepts/billing-and-usage
- GitHub Actions billing details: https://docs.github.com/en/billing/concepts/product-billing/github-actions
- GitHub included product usage: https://docs.github.com/en/billing/reference/product-usage-included
- GitHub Status: https://www.githubstatus.com/
- Similar community symptom report (comparative only; not proof of this repository's cause): https://github.com/orgs/community/discussions/209028

## 5. Acceptance criteria to close this finding

- A workflow run on the exact PR head receives a non-zero runner ID.
- At least one step is recorded and its log is retrievable.
- The full Node and JSON Schema contract test job completes successfully.
- The conclusion is tied to the exact commit SHA.
- If runner assignment continues to fail, retain the support response or account-level diagnosis as the resolution evidence.

**Status remains BLOCKED / UNKNOWN until these criteria are met.**
