# QQQ Secure Gateway v1.2.3 — corrective review branch

Defensive reference implementation for local validation. **Not production-ready.**

## Scope
- HMAC-SHA256 canonical request verification with fail-closed secret configuration.
- Identity/scope checks, timestamp freshness, nonce replay detection, identity-scoped idempotency, and rate limiting.
- Incremental request-body consumption with a 1 MiB application-level limit.
- Pluggable state-store protocols; included in-memory stores are **single-process test adapters only**.
- Evidence bundle derived from pytest JUnit XML, using RFC 8785 JSON Canonicalization Scheme (JCS) before SHA-256 digesting.
- Dedicated GitHub Actions workflow for gateway and evidence tests.

## Local setup
Python 3.11+ recommended.

\`\`\`bash
python -m venv .venv
. .venv/bin/activate
pip install -r requirements-test.txt
pytest -q --junitxml=artifacts/junit.xml
\`\`\`

The test app injects a test-only secret through its factory. Production startup must provide QQQ_GATEWAY_SECRET through a secret manager/environment injection; no default secret exists.

## Important limitations
1. In-memory nonce/idempotency/rate-limit adapters lose state on restart and do not coordinate multiple workers. Replace them with a transactional shared store before deployment.
2. The example identity registry is static test configuration, not a real identity provider.
3. TLS termination, trusted-proxy configuration, network/database isolation, key rotation, KMS integration, and operational recovery require environment-level verification.
4. RFC 8785 canonicalization plus SHA-256 provides deterministic content hashing; it is **not a digital signature, source authentication, or immutable storage**.
5. The gateway HMAC scheme is shared-secret authentication, not a non-repudiable asymmetric signature.
6. No production deployment, cloud mutation, or approval is included.

## Validation status
The v1.2.3 branch adds regression coverage for bounded streaming, nonce freshness/expiry, concurrent replay, identity-scoped idempotency, malformed signatures, and saved evidence-bundle round trips. Test execution is pending the exact-head GitHub Actions result. Do not describe tests as passed until the workflow reports success for the current PR head.

## Acceptance rule
Design != execution != evidence != independent verification != approval.
Production remains HOLD until exact-head CI, environment-specific controls, independent security review, recovery evidence, and accountable human approval are documented.
