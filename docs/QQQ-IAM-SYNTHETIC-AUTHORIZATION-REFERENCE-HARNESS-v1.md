# QQQ IAM — Synthetic Authorization Reference Harness

**Document ID:** QQQ-IAM-SYNTHETIC-HARNESS-001  
**Version:** 1.1.0-draft  
**Parent:** Project Q → QQQ → QZ → Z / SDX  
**Related control matrix:** `docs/QQQ-AGENT-IDENTITY-AUTHORIZATION-CONTROL-MATRIX-v1.md`  
**Status:** SYNTHETIC REFERENCE MODEL · TESTED IN CI · NOT A PRODUCTION SECURITY CONTROL  
**Scope:** NIST agent identity design tenets 01–04

## 1. Purpose

Provide a small, deterministic, dependency-free reference model that exercises four authorization invariants using synthetic fixture values:

1. **Distinct identity binding:** issuer, subject, workload, environment, configuration and tenant must match the request.
2. **Delegation attenuation:** a child delegation cannot contain scopes outside its parent's grant.
3. **Least / zero standing privilege:** no active grant means deny; a grant only authorizes its explicit audience and scope.
4. **Short-lived and revocable authorization:** grants and delegations are valid only within their time window and while not revoked.
5. **Tenant isolation:** identity, request, direct grants, parent grants and delegated authority must all resolve to the same explicit tenant; missing or cross-tenant context is denied.

The model is deliberately narrow. It makes policy outcomes inspectable and repeatable without connecting to an identity provider, cloud account, secrets store, database, network service or live agent.

## 2. Files and test contract

- Reference model: `scripts/qqq_iam_synthetic_reference_model.py`
- Tests: `tests/test_qqq_iam_synthetic_reference_model.py`
- CI workflow: `.github/workflows/qqq-action-catalogue-validation.yml`

The test suite includes positive and negative cases for identity binding, wrong issuer, missing tenant context, cross-tenant request/grant/delegation, absent standing grant, wrong subject/audience, expired/revoked grant, ungranted and wildcard scopes, valid bounded delegation, delegation scope expansion, revoked parent grant, expired delegation and ambiguous authority paths.

## 3. Important limitations

This is **not**:
- cryptographic identity authentication or signature verification;
- a credential issuer, token service, identity provider or key-management integration;
- a production policy decision point or enforcement middleware;
- proof of NIST conformity, certification or production readiness;
- evidence that human approval, monitoring or immutable audit controls are implemented.

The fixture uses plain synthetic strings and caller-supplied integer time. It does not protect itself from a malicious caller, validate cryptographic digests, prove token provenance, prevent replay in a distributed system, enforce isolation in a real database/service, or create an immutable audit record. Tenant checks are fixture-level invariants only. A passing test means only that this reference function behaves as specified for the supplied fixtures.

## 4. Required next engineering gates

Before any production implementation is considered:

1. Select and document an actual workload identity trust model and issuer.
2. Define signed identity and token formats, key custody, rotation and revocation distribution.
3. Define server-side policy enforcement points for every protected tool/API.
4. Add replay-resistant request binding and authoritative time handling.
5. Add independent, append-only audit evidence and privacy/data-retention controls.
6. Test failure modes, issuer outage, clock skew, stale revocation state, confused-deputy paths and cross-tenant isolation in a disposable environment.
7. Obtain security review and explicit owner/approver decisions before staging or production.

**Release disposition:** reference-model CI may pass while production remains **HOLD / NOT APPROVED**.
