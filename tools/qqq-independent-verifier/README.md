# QQQ Independent Verification Unit

A small provider-neutral Node.js verifier for running an explicit test command against one exact Git commit and writing auditable evidence. It does not require Gemini, CircleCI, GitHub Actions, or a vendor SDK.

## Run

Use Node.js 24+ in a repository checkout:

```sh
node tools/qqq-independent-verifier/verifier.mjs \
  --expected-sha "$EXPECTED_SHA" \
  --artifact-dir artifacts/qqq-independent-verifier \
  -- npm test
```

The command after `--` is passed as an argument vector with `shell: false`. The verifier checks that `git rev-parse HEAD` exactly matches the 40-character expected SHA before starting the command.

## Evidence

Writes:
- `verification.json`: schema-versioned commit, runtime, command, status, and exit-code record.
- `verification.log`: command output and gate result.

Status meanings:
- `PASS`: exact commit match and test command exited 0.
- `FAIL`: exact commit match and test command exited non-zero.
- `BLOCKED`: commit mismatch/invalid SHA, missing command, or command could not be started.

A PASS from this unit is test-command evidence only. It is not independent human review, staging acceptance, security approval, or release-owner approval. Keep production HOLD until those separate gates are satisfied.

## Unit tests

```sh
node --test test/qqq-independent-verifier.test.mjs
```

Gemini or another model may optionally review the resulting evidence as a separate advisory reviewer. Model output must never change the recorded test exit code or independently authorize release.
