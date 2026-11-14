# QQQ Secure Gateway v1.2.2

Defensive reference implementation for local validation. **Not production-ready.**

## Scope
- HMAC-SHA256 canonical request verification with fail-closed secret configuration.
- Identity/scope checks, timestamp freshness, nonce replay detection, idempotency conflict handling, and rate limiting.
- Pluggable state-store protocols; included in-memory stores are **single-process test adapters only**.
- Evidence bundle derived from pytest JUnit XML, with deterministic digest verification.

## Local setup
Python 3.11+ recommended.

```bash
python -m venv .venv
. .venv/bin/activate
pip install -r requirements-test.txt
pytest -q --junitxml=artifacts/junit.xml
```

The test app injects a test-only secret through its factory. Production startup must provide QQQ_GATEWAY_SECRET through a secret manager/environment injection; no default secret exists.

## Important limitations
1. In-memory nonce/idempotency/rate-limit adapters lose state on restart and do not coordinate multiple workers. Replace them with a transactional shared store (e.g. Redis with Lua/transactions or SQL unique constraints + transactions) before deployment.
2. The example identity registry is static test configuration, not a real identity provider.
3. TLS termination, trusted-proxy configuration, network/database isolation, key rotation, KMS integration, and operational recovery require environment-level verification.
4. A report digest detects accidental/tampered content only when the expected digest is trusted independently. It is not a digital signature or immutable storage.
5. No production deployment, cloud mutation, or approval is included.

## Acceptance rule
Design != execution != evidence != independent verification != approval.
Production remains HOLD until environment-specific controls, independent review, and human approval are documented.
