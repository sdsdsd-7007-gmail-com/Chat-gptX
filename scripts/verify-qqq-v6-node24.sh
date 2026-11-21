#!/usr/bin/env bash
set -Eeuo pipefail

EXPECTED_SHA="${EXPECTED_SHA:-}"
if [[ -z "$EXPECTED_SHA" ]]; then
  echo "ERROR: EXPECTED_SHA must be set to the exact candidate commit SHA." >&2
  exit 2
fi

ACTUAL_SHA="$(git rev-parse HEAD)"
if [[ "$ACTUAL_SHA" != "$EXPECTED_SHA" ]]; then
  echo "ERROR: checked-out HEAD ($ACTUAL_SHA) does not match EXPECTED_SHA ($EXPECTED_SHA)." >&2
  exit 2
fi

NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
if [[ "$NODE_MAJOR" != "24" ]]; then
  echo "ERROR: Node.js 24 is required; found $(node --version)." >&2
  exit 2
fi

mkdir -p artifacts
{
  echo "timestamp_utc=$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  echo "expected_sha=$EXPECTED_SHA"
  echo "actual_sha=$ACTUAL_SHA"
  echo "node_version=$(node --version)"
  echo "npm_version=$(npm --version)"
  echo "platform=$(uname -a)"
} | tee artifacts/qqq-v6-validation-environment.txt

set +e
node --test \
  test/qqq-v6-drift-contract.test.mjs \
  test/qqq-v6-kpi-contract.test.mjs \
  test/qqq-v6-evidence-pipeline.integration.test.mjs 2>&1 | tee artifacts/qqq-v6-node24-test.log
TEST_EXIT=${PIPESTATUS[0]}
set -e

echo "test_exit_code=$TEST_EXIT" | tee -a artifacts/qqq-v6-validation-environment.txt
exit "$TEST_EXIT"
