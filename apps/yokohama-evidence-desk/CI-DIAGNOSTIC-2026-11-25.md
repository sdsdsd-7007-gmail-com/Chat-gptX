# GitHub Actions pre-run failure diagnostic

**Repository:** `sdsdsd7007-uxx/Chat-gptX` (private)  
**Workflow:** `.github/workflows/qz-validation.yml` — Project QZ ASSD Validation  
**Checked:** 2026-11-25  
**Current PR:** #77  
**Status:** BLOCKED BEFORE RUNNER ASSIGNMENT; root cause not visible to repository connector.

## Observed evidence

Recent job records were retrieved from the GitHub Actions Jobs API. They show a failure before any workflow step began:

| Run | Event / commit | Runner label | Job ID(s) | Result |
|---|---|---|---|---|
| `45594528004` | PR / `a7fc27172eff24b6067990900b904e0fe991c1cc` | `ubuntu-24.04`, `ubuntu-26.04` | `139137012922`, `139137013030` | Both failed; runner ID 0; empty runner name; no steps |
| `45595023863` | Push / `5f973fb48ce979768779d1d32ded584e4ddd8c0a` | Matrix configuration present at trigger time | Run jobs returned pre-run failures | Failed before steps |
| `45595036590` | PR / `5f973fb48ce979768779d1d32ded584e4ddd8c0a` | `ubuntu-latest` | `139138741546` | Failed; runner ID 0; empty runner name; no steps |
| `45595388324` | PR / `e2e859bd92be1462448da0ac4b87bf0f788dbd3d` | `ubuntu-latest` | `139139977147` | Failed; runner ID 0; empty runner name; no steps |
| `45595376249` | Push / `e2e859bd92be1462448da0ac4b87bf0f788dbd3d` | `ubuntu-latest` | `139139933529` | Failed; runner ID 0; empty runner name; no steps |
| `45624624631` | Push / `739cec2a4dd8a914350ec9d9dd364e27f1e46fed` | `ubuntu-latest` | `139241429517` | Failed; runner ID 0; empty runner name; no steps |
| `45624600412` | PR / `4ef10ff2ced39699d93fdf81cf647c66c046217b` | `ubuntu-latest` | `139241345352` | Failed; runner ID 0; empty runner name; no steps |
| `45624624631` attempt 2 | Rerun / `739cec2a4dd8a914350ec9d9dd364e27f1e46fed` | `ubuntu-latest` | `139241636018` | Failed again; runner ID 0; empty runner name; no steps |
| `45624962527` | PR / `e678c022bfde0890a4685c679f962f320e103f06` | `ubuntu-latest` | `139242602989` | Failed; runner ID 0; empty runner name; no steps |
| `45624951542` | Push / `e678c022bfde0890a4685c679f962f320e103f06` | `ubuntu-latest` | `139242562548` | Failed; runner ID 0; empty runner name; no steps |
| `45624835224` | PR / `8491a54dc818cd69717d9497860b8e13e0925ead` | `ubuntu-latest` | `139242151290` | Failed; runner ID 0; empty runner name; no steps |
| `45624821597` | Push / `8491a54dc818cd69717d9497860b8e13e0925ead` | `ubuntu-latest` | `139242104012` | Failed; runner ID 0; empty runner name; no steps |

Earlier successful workflow executions show that the same repository did previously receive GitHub-hosted runners and execute all steps:

- Run `40692515297`: success; runner ID `1000000225`; Checkout, Node.js setup, and `node --test` completed.
- Run `40692507037`: success; runner ID `1000000224`; Checkout, Node.js setup, and `node --test` completed.

The workflow was temporarily simplified to `ubuntu-latest` to test whether the matrix labels were responsible. The subsequent PR job still failed with runner ID 0 and no steps. This is strong evidence that the recent failures occur before the test command and are not ordinary JavaScript test failures. It does not identify the account/platform reason.

The GitHub Actions connector could not retrieve logs or step summaries for the failed jobs. On the latest public status check (2026-11-25), GitHub Status listed the Actions component as Operational; the visible Nov 25 incident concerned Code Completions/Next Edit Suggestions, not an Actions outage. A public Operational state does not exclude account-specific, repository-policy, or isolated runner-dispatch failures. The latest push run was also retried once; attempt 2 failed with the same no-runner/no-step signature.

## Diagnostic conclusion

**Do not keep changing test code to address this failure yet.** The available evidence points to a runner-dispatch/provisioning rejection before job execution. The root cause remains unconfirmed because the job annotation/log detail and account billing/policy settings are not exposed through the connected repository interface.

## Account-owner checks required

1. Open the failed run summary and inspect the top-level annotation/message; capture the exact text.
2. In GitHub account settings, inspect **Billing and licensing → Usage** (Actions compute usage and any budget/spending limits). For private repositories, GitHub-hosted runner usage draws on included compute and may be billed beyond included usage.
3. Inspect **Repository Settings → Actions → General** and confirm Actions and GitHub-hosted runners are permitted by repository/account policy. Check any organization or enterprise policy if ownership/settings have changed.
4. If usage and policy are clear, contact GitHub Support under Actions. Provide run IDs `45594528004`, `45595023863`, `45595036590` and job IDs `139137012922`, `139137013030`, `139138741546`. Ask why jobs are rejected before runner assignment despite `ubuntu-latest` and previously successful hosted-runner jobs.

## Safe next step after the account gate is cleared

Trigger a fresh run on the exact PR head. Accept CI only when the latest job has a nonzero runner ID, recorded steps, and a successful conclusion. Then inspect the `node --test` output. Do not treat a rerun of an older commit as current-head evidence.

## Production gate

Until a current-head CI run is successful and independently reviewed, keep PR #77 open and production on HOLD. No source changes can substitute for the missing GitHub account/platform diagnostic.
