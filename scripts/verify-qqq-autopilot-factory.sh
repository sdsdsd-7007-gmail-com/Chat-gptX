#!/usr/bin/env bash
set -uo pipefail

: "\${EXPECTED_SHA:?Set EXPECTED_SHA to the exact commit SHA to validate}"
ARTIFACT_DIR="\${ARTIFACT_DIR:-artifacts/autopilot-factory}"
mkdir -p "$ARTIFACT_DIR"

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
NODE_MAJOR="\${NODE_VERSION%%.*}"
if [[ "$NODE_MAJOR" != "24" ]]; then
  printf 'ERROR: Node.js 24 is required; found %s.\n' "$NODE_VERSION" >&2
  exit 13
fi

LOG_PATH="$ARTIFACT_DIR/autopilot-factory-validation.log"
RESULT_PATH="$ARTIFACT_DIR/autopilot-factory-validation.json"

set +e
{
  printf 'timestamp_utc=%s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  printf 'expected_sha=%s\nactual_sha=%s\n' "$EXPECTED_SHA" "$ACTUAL_SHA"
  printf 'node_version=%s\n' "$NODE_VERSION"
  printf '\n--- specialist factory tests ---\n'
  node --test test/autopilot-factory.test.mjs
  specialist_status=$?
  printf '\nspecialist_test_exit_code=%s\n' "$specialist_status"

  printf '\n--- complete repository test suite ---\n'
  node --test
  full_status=$?
  printf '\nfull_suite_exit_code=%s\n' "$full_status"

  if [[ "$specialist_status" -ne 0 || "$full_status" -ne 0 ]]; then
    false
  else
    true
  fi
} >"$LOG_PATH" 2>&1
RUN_STATUS=$?
set -e

printf '{"commit":"%s","nodeVersion":"%s","exitCode":%s}\n' \
  "$ACTUAL_SHA" "$NODE_VERSION" "$RUN_STATUS" >"$RESULT_PATH"

cat "$LOG_PATH"
printf '\nValidation log: %s\nValidation result: %s\n' "$LOG_PATH" "$RESULT_PATH"
exit "$RUN_STATUS"
