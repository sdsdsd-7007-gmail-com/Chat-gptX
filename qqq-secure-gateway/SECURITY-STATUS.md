# Security status — v1.2.2

| Control | Implementation status | Evidence status |
|---|---|---|
| Canonical HMAC verification | Implemented in reference app | Tests authored; execution pending |
| Secret configuration | Fail-closed outside test injection | Runtime secret-manager validation pending |
| Identity/scope | Static sample registry | Real IdP integration pending |
| Timestamp/nonce | Timestamp window + in-memory replay adapter | Multi-worker persistence pending |
| Idempotency | Atomic within one process using lock | Durable transactional adapter pending |
| Rate limit | In-memory test adapter | Shared distributed limiter pending |
| Evidence | JUnit XML parser + digest verifier | Actual CI report and protected retention pending |
| TLS/proxy/database isolation | Not implemented here | Environment review required |

**Release classification: DRAFT / NOT PRODUCTION READY.**
No tests have been executed by the authoring workflow. No independent review or operational approval is implied. Production status: HOLD.
