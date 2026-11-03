# Q / Z / QZ / QQQ / SIN Evidence Read API Contract

**Contract:** `QZ-SIN-EVIDENCE-API-v1`  
**Status:** Proposed interface; no live API endpoint is connected by this repository change.

## Allowed operations

The dashboard is a read-only consumer. The service MUST expose only:
- `GET /v1/evidence?system=Q,Z,QZ,QQQ,SIN&status=...&limit=...`
- `GET /v1/evidence/{evidenceId}`
- `GET /v1/evidence/{evidenceId}/versions`

No dashboard credential may authorize create, update, approve, revoke, or delete operations. Use a dedicated read-only audience/scope and server-side authorization. Never place bearer tokens in URLs, browser local storage, source files, or logs.

## Response envelope

Every response includes:
- `contract`: `QZ-SIN-EVIDENCE-API-v1`
- `generatedAt`: UTC RFC 3339 timestamp
- `items`: validated evidence records
- `nextCursor`: opaque cursor or null
- `source`: service identifier and source revision
- `integrity`: digest/checkpoint reference and verification status

Each record includes evidence ID, system, claim ID, evidence type, semantic version, immutable artifact URI and SHA-256, owner ID, reviewer ID (nullable until reviewed), status, creation time, review time, review decision reference, and supersedes/superseded-by references where applicable.

## Security and consistency requirements

1. Require authenticated service-to-service identity (OIDC workload identity or equivalent), TLS, and audience-restricted read-only scope.
2. Authorize each requested system and record on the server. UI filtering is not authorization.
3. Return only metadata the caller is permitted to see; redact personal data and secret material.
4. Use stable opaque cursors, bounded page sizes, deterministic ordering, and snapshot-consistent pagination.
5. Supply ETag/revision metadata. Clients must detect stale pages and restart pagination when the snapshot changes.
6. Verify record schema, artifact digest references, signed reviewer attestations, and checkpoint linkage server-side before reporting VERIFIED.
7. Return explicit `401`, `403`, `404`, `409` (snapshot conflict), `429` and `5xx` responses. Do not silently downgrade verification failures.
8. Log read access and export events to the separately governed audit sink. Never log access tokens or private evidence payloads.
9. Keep retention, deletion, legal hold, data residency and backup policies under the owning data-governance authority.
10. Dashboard must display source freshness and verification state, not infer "live" from a successful HTTP response.

## Example response (illustrative only)

```json
{
  "contract": "QZ-SIN-EVIDENCE-API-v1",
  "generatedAt": "2026-11-04T10:00:00.000Z",
  "items": [{
    "evidenceId": "EV-DEMO-001",
    "system": "SIN",
    "version": "1.6.0-draft",
    "ownerId": "team-sin",
    "reviewerId": null,
    "status": "SUBMITTED",
    "artifactSha256": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
  }],
  "nextCursor": null,
  "source": {"service": "evidence-registry", "revision": "demo-revision"},
  "integrity": {"status": "NOT_VERIFIED", "checkpointRef": null}
}
```

The example is fixture data, not a real evidence record or production endpoint.
