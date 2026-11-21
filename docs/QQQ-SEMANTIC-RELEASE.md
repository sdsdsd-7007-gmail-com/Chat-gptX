# QQQ Semantic Release — tag and GitHub Release strategy

**Status:** Proposed implementation; dry-run and live release not yet verified. Live publication is disabled unless the repository variable `QQQ_RELEASE_ENABLED` is explicitly set to `true` after approval.
**Release branch:** `main`
**Runtime:** Node.js 24
**CLI:** `semantic-release@25.0.9` (pinned)

## Design

- Analyze commit history using Conventional Commits and the `conventionalcommits` preset.
- Use the same preset for release-note generation so bump decisions and notes share the same convention.
- Create version tags in the form `v<major>.<minor>.<patch>`.
- Publish GitHub Releases only; do not publish to npm.
- Do not create or push changelog commits.
- Do not install or use `@semantic-release/changelog` or `@semantic-release/git`.
- Do not include `[skip ci]` because this workflow does not create a changelog commit. Avoid suppressing required checks on ordinary commits.

The commit-analyzer, release-notes-generator and GitHub plugins are supplied through semantic-release's default plugin installation. The `conventional-changelog-conventionalcommits` preset is an additional package and is explicitly installed at pinned version 8.0.0 alongside semantic-release 25.0.9 through npx. The GitHub plugin's automatic success/failure issue comments are disabled, so the release job needs only `contents: write`. This repository does not need a package.json solely for release automation.

## Workflow behavior

- Push to `main`: calculate the next version, create the Git tag, and publish the GitHub Release.
- Manual dispatch on `main`: run semantic-release in dry-run mode only. Dispatches on other branches are skipped. It does not create tags or publish releases.
- There is no push-triggered publication path. A manual dispatch on `main` with `publish=false` runs a dry-run only. A live release requires `publish=true`, `confirm_release=PUBLISH`, and repository variable `QQQ_RELEASE_ENABLED=true`.
- The workflow fetches full Git history and tags; shallow history can produce incorrect release calculations.
- The GitHub plugin's success/failure comments are disabled to avoid granting `issues: write` and `pull-requests: write`.
- The release job receives only `contents: write` and targets the `qqq-release` GitHub environment; the dry-run job receives `contents: read`. GitHub Actions used by the workflow are pinned to reviewed commit SHAs rather than mutable version tags. A 15-minute job timeout bounds both paths.
- GitHub's `GITHUB_TOKEN` is exposed as `GH_TOKEN`. No personal access token or bypass of branch protection is configured.

## Commit convention

Examples:

- `feat: add evidence export` — minor release.
- `fix: reject stale evidence` — patch release.
- `feat!: change evidence contract` — major release.
- A footer `BREAKING CHANGE: ...` also marks a breaking change.

The conventionalcommits preset and parser behavior must be confirmed by the dry-run against actual repository history before the first live release. Both plugins explicitly receive an empty `presetConfig` object, as required for the conventionalcommits preset.

## Branch protection and token behavior

This workflow does not push a changelog commit to `main`; it creates a Git tag and GitHub Release through the GitHub API. It does not disable, bypass, or modify branch protection. Live publication has no push-triggered path. It requires a manual dispatch on `main`, `publish=true`, `confirm_release=PUBLISH`, and `QQQ_RELEASE_ENABLED=true`; do not set this variable until the dry-run and independent review are complete. If organization policy blocks tag/release creation with the repository token, an administrator must explicitly decide the approved token and policy. Do not silently switch to a personal access token or relax protection.

## First-use checklist

1. Merge this configuration through the repository's normal review process; merging alone cannot publish a release because the workflow has no push trigger.
2. Confirm the intended release branch is `main` and that its commit history follows Conventional Commits.
3. Manually dispatch this workflow on `main` with `publish=false`; confirm the dry-run identifies the expected next version and release notes.
4. Obtain independent review and an explicit release-owner decision for the exact dry-run output.
5. Only then set the repository variable `QQQ_RELEASE_ENABLED=true` through repository settings. This settings action is not performed by this workflow.
6. Configure required reviewers and deployment protection rules on the `qqq-release` environment before enabling publication; the workflow references this environment, but repository settings must define the actual reviewers.
7. Manually dispatch on `main` with `publish=true` and `confirm_release=PUBLISH`; verify the tag points to the intended commit SHA and the GitHub Release contains the expected notes.
8. Preserve workflow run URL, tag SHA, release URL, and operator/reviewer decision as evidence.

## Important limitations

- A successful semantic-release run is a software publication event, not staging acceptance or production operational approval.
- A tag/release workflow does not prove the code passed independent review, integration tests, security review, backup/restore, or rollback validation.
- No initial version is forced. semantic-release determines the first release from the reachable commit history and configured branch rules; verify this in dry-run before enabling a live release.
- No automatic changelog file is maintained. GitHub Release notes are the release record.
