#!/usr/bin/env bash
set -uo pipefail

: "${EXPECTED_SHA:?Set EXPECTED_SHA to the exact commit SHA to validate}"
ARTIFACT_DIR="${ARTIFACT_DIR:-artifacts/autopilot-factory}"
CI_PROVIDER="${CI_PROVIDER:-unknown}"
mkdir -p "$ARTIFACT_DIR"
rm -f "$ARTIFACT_DIR/qqq-specialist-factory.junit.xml" "$ARTIFACT_DIR/qqq-full-suite.junit.xml"

ACTUAL_SHA="$(git rev-parse HEAD 2>/dev/null)" || {
  echo "ERROR: run this script inside a Git checkout." >&2
  exit 10
}
if [[ "$ACTUAL_SHA" != "$EXPECTED_SHA" ]]; then
  printf 'ERROR: expected SHA %s but checked out %s\n' "$EXPECTED_SHA" "$ACTUAL_SHA" >&2
  exit 11
fi

NODE_VERSION="$(node -p 'process.versions.node' 2>/dev/null)" || {
  echo "ERROR: Node.js is required." >&2
  exit 12
}
NODE_MAJOR="${NODE_VERSION%%.*}"
if [[ "$NODE_MAJOR" != "24" ]]; then
  printf 'ERROR: Node.js 24 is required; found %s.\n' "$NODE_VERSION" >&2
  exit 13
fi

LOG_PATH="$ARTIFACT_DIR/autopilot-factory-validation.log"
RESULT_PATH="$ARTIFACT_DIR/autopilot-factory-validation.json"
STARTED_AT="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
PLATFORM="$(uname -s 2>/dev/null || printf unknown)"
ARCH="$(uname -m 2>/dev/null || printf unknown)"

{
  printf 'started_at_utc=%s\n' "$STARTED_AT"
  printf 'ci_provider=%s\n' "$CI_PROVIDER"
  printf 'expected_sha=%s\nactual_sha=%s\n' "$EXPECTED_SHA" "$ACTUAL_SHA"
  printf 'node_version=%s\nplatform=%s\narchitecture=%s\n' "$NODE_VERSION" "$PLATFORM" "$ARCH"

  if [[ "$CI_PROVIDER" == circleci* ]]; then
    printf '\n--- specialist factory tests (CircleCI Smarter Testing) ---\n'
    circleci testsuite run "qqq-specialist-factory"
    FOCUSED_STATUS=$?
    printf '\nspecialist_test_exit_code=%s\n' "$FOCUSED_STATUS"

    printf '\n--- complete repository test suite (CircleCI Smarter Testing) ---\n'
    circleci testsuite run "qqq-full-suite"
    FULL_STATUS=$?
    printf '\nfull_suite_exit_code=%s\n' "$FULL_STATUS"
  else
    # Keep the provider-neutral verifier usable in GitHub Actions and locally.
    printf '\n--- specialist factory tests ---\n'
    node --test test/autopilot-factory.test.mjs
    FOCUSED_STATUS=$?
    printf '\nspecialist_test_exit_code=%s\n' "$FOCUSED_STATUS"

    printf '\n--- complete repository test suite ---\n'
    node --test
    FULL_STATUS=$?
    printf '\nfull_suite_exit_code=%s\n' "$FULL_STATUS"
  fi
} >"$LOG_PATH" 2>&1

RUN_STATUS=0
if [[ "$FOCUSED_STATUS" -ne 0 || "$FULL_STATUS" -ne 0 ]]; then
  RUN_STATUS=1
fi

export QQQ_ACTUAL_SHA="$ACTUAL_SHA"
export QQQ_EXPECTED_SHA="$EXPECTED_SHA"
export QQQ_NODE_VERSION="$NODE_VERSION"
export QQQ_PLATFORM="$PLATFORM"
export QQQ_ARCH="$ARCH"
export QQQ_CI_PROVIDER="$CI_PROVIDER"
export QQQ_STARTED_AT="$STARTED_AT"
export QQQ_FOCUSED_STATUS="$FOCUSED_STATUS"
export QQQ_FULL_STATUS="$FULL_STATUS"
export QQQ_RUN_STATUS="$RUN_STATUS"

node -e '
const result = {
  schemaVersion: 1,
  commit: process.env.QQQ_ACTUAL_SHA,
  expectedCommit: process.env.QQQ_EXPECTED_SHA,
  nodeVersion: process.env.QQQ_NODE_VERSION,
  platform: process.env.QQQ_PLATFORM,
  architecture: process.env.QQQ_ARCH,
  ciProvider: process.env.QQQ_CI_PROVIDER,
  startedAtUtc: process.env.QQQ_STARTED_AT,
  focusedTestExitCode: Number(process.env.QQQ_FOCUSED_STATUS),
  fullSuiteExitCode: Number(process.env.QQQ_FULL_STATUS),
  exitCode: Number(process.env.QQQ_RUN_STATUS)
};
process.stdout.write(JSON.stringify(result, null, 2) + "\n");
' >"$RESULT_PATH"

cat "$LOG_PATH"
printf '\nValidation log: %s\nValidation result: %s\n' "$LOG_PATH" "$RESULT_PATH"
exit "$RUN_STATUS"
