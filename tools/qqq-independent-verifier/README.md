# QQQ Independent Verification Unit

A provider-neutral Node.js verifier that runs an explicit test command against one exact Git commit and records auditable evidence. It uses two independent, deterministic decision engines and fails closed if either gate cannot validate its inputs.

## Dual-engine design

1. **Execution engine** independently checks exact-commit validation, presence of a command, process-start status, and the command exit code.
2. **Evidence engine** independently checks the evidence schema, full expected/actual SHA agreement, command presence, timestamp chronology, and execution metadata.
3. **Decision combiner** returns PASS only when both engines return PASS. Missing or contradictory evidence returns BLOCKED. A non-zero test exit returns FAIL only when the evidence record itself is structurally valid.

Both engines are deterministic policy code, not AI agents. They cannot rewrite source code, change permissions, merge pull requests, deploy, or approve production.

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
- `verification.json`: schema-versioned commit, runtime, command, per-engine decisions, final status, and exit-code record.
- `verification.log`: command output and both gate results.

Status meanings:
- `PASS`: exact commit match, test command exited 0, and both engines accepted the evidence.
- `FAIL`: exact commit match and structurally valid evidence for a non-zero test exit.
- `BLOCKED`: invalid/mismatched SHA, missing command, process-start failure, incomplete or contradictory evidence.

A PASS is test-command evidence only. It is not independent human review, staging acceptance, security approval, or release-owner approval. Keep production HOLD until those separate gates are satisfied.

## Unit tests

```sh
node --test test/qqq-independent-verifier.test.mjs
```

## Autonomy and safety boundaries

The workflow starts on a push to the verifier branch and can also be started manually. It uploads evidence even when the verification step fails. It does not run on a timer, operate in the background outside GitHub Actions, or repair its own code. A failed run must be diagnosed and changed through a reviewed commit; no self-modification or automatic retry loop is enabled.

Gemini or another model may optionally review evidence as a separate advisory reviewer. Model output must never alter test results or authorize release.
