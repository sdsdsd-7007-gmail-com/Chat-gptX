# QQQ-SP-Google-Site-Verification — Ownership Verification Adapter

**Parent:** QQQ-SP-Google  
**Status:** design specification only; no token requested and no domain verified  
**Version:** 1.0.1  
**Review date:** 2026-11-13

## Purpose

Provide a controlled workflow for verifying ownership of a website or domain using Google's Site Verification API. This is a child module of the Google platform project.

## Supported API flow

1. A human operator identifies the exact website URL or domain and confirms they are authorized to manage it.
2. The application obtains explicit OAuth authorization for the narrowest suitable scope.
3. Call `webResource.getToken` with the intended resource type, identifier and verification method.
4. A human with authorized access places the returned token using the selected method (for example DNS TXT or a site META/FILE method).
5. Call `webResource.insert` with the same verification method and target resource.
6. Record the returned WebResource ID, site type/identifier, verified owner identity, timestamp and sanitized response evidence.
7. Reconciliation using `webResource.list` or `webResource.get` requires the broader `https://www.googleapis.com/auth/siteverification` scope. It is a separate capability from verification-only access and must not be silently added to the default flow.

The API's documented methods include `getToken`, `insert`, `list`, `get`, `update` and `delete`. `insert` requires the verification token to have already been placed on the target.

## Resource and verification methods

- `SITE`: a fully qualified site-root URL.
- `INET_DOMAIN`: a domain name.
- `ANDROID_APP`: supported resource type in the resource representation.
- Methods documented by Google include `DNS_TXT`, `DNS_CNAME`, `FILE`, `META`, `ANALYTICS` and `TAG_MANAGER`; method availability depends on resource type.

Use Google's current method-specific documentation; do not infer compatibility.

## OAuth and permission boundaries

Google documents the scopes:
- `https://www.googleapis.com/auth/siteverification`
- `https://www.googleapis.com/auth/siteverification.verify_only`

Prefer `siteverification.verify_only` for the narrow verification workflow where it is sufficient. If list/get reconciliation is required, request the broader `siteverification` scope only after:
- a documented use case and data/action impact assessment;
- separate resource-owner and security approval;
- OAuth consent that identifies the application, data accessed and purpose;
- a test proving the exact calls and permission boundaries.

If broader access is not approved, omit list/get from the adapter workflow and use the provider response from the approved verification call as the bounded evidence record. Do not silently broaden scopes to make reconciliation work.

## Safety controls

- Never generate, store or publish a real verification token in source control, logs, examples or chat.
- Never modify DNS records, website files, meta tags, analytics or tag-manager configuration without explicit authorization from the verified resource owner.
- Do not delegate owners by default. Minimize personal data in recorded owner identifiers.
- `update` and `delete` are privileged ownership changes and require separate explicit approval, a before/after record and recovery plan.
- Do not treat a verified domain as permission to alter hosting, billing, Google Cloud IAM or other services.
- Use synthetic example domains and mock responses in tests.

## Contract sketch

Request intent:
- `resource_type`
- `resource_identifier`
- `verification_method`
- `requested_scope`
- `change_ticket`
- `operator_id`
- `approval_reference`

Result:
- `status`: pending | verified | rejected | error
- `resource_id` (only after success)
- minimized `verified_owner_ids`
- `method`
- `verified_at`
- `evidence_reference`
- `provider_request_id` (when available)

Never include access tokens or verification token values in the result object.

## Test plan

- Valid synthetic SITE and INET_DOMAIN cases.
- Unsupported resource/method combinations.
- Missing or invalid OAuth scope.
- Token not yet placed / provider rejects verification.
- Expired/revoked OAuth credentials.
- 401, 403, 404, 409, 429 and 5xx handling.
- Retry behavior with bounded backoff; no duplicate ownership side effects.
- Ensure update/delete cannot execute without separate approval.
- Ensure logs redact tokens, access credentials and unnecessary personal data.
- Verify list/get are rejected under verification-only scope.

## Acceptance gate

This design is accepted only when the adapter contract, mocked tests, permission review, threat model, audit schema and rollback plan are reviewed. Live verification remains disabled until a human confirms the exact domain and authorization to alter its DNS/site configuration.

## Official sources

- https://developers.google.com/site-verification/v1/webResource/insert
- https://developers.google.com/site-verification/v1/webResource/getToken
- https://developers.google.com/site-verification/v1/webResource/list
- https://developers.google.com/site-verification/v1/invoking
- https://developers.google.com/site-verification/v1/webResource
