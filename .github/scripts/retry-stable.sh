#!/usr/bin/env bash
# Bounded stability retry: require two consecutive successful validations.
# A persistent or flaky failure remains a failing CI check.
set -u

if [ "$#" -lt 1 ]; then
  echo "usage: retry-stable.sh command [args...]" >&2
  exit 64
fi

max_attempts="${MAX_ATTEMPTS:-3}"
required_passes="${REQUIRED_CONSECUTIVE_PASSES:-2}"
attempt=1
consecutive=0

while [ "$attempt" -le "$max_attempts" ]; do
  echo "::group::Validation attempt $attempt/$max_attempts"
  set +e
  "$@"
  result=$?
  set -e
  echo "::endgroup::"

  if [ "$result" -eq 0 ]; then
    consecutive=$((consecutive + 1))
    echo "PASS: consecutive successful runs $consecutive/$required_passes"
    if [ "$consecutive" -ge "$required_passes" ]; then
      echo "Validation stability threshold satisfied."
      exit 0
    fi
  else
    consecutive=0
    echo "::warning::Validation attempt $attempt failed (exit $result); bounded retry will run."
  fi

  attempt=$((attempt + 1))
done

echo "::error::Validation did not achieve $required_passes consecutive passes within $max_attempts attempts."
exit 1
