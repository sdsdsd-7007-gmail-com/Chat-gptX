# QZ v121.0 Baseline — Immutable Evidence Record

**Record ID:** QZ-EVID-V121-PACK-001  
**Schema version:** QZ-EVIDENCE-RECORD-1.0  
**Evidence status:** REPORTED — source locator and revision metadata verified  
**Freshness status:** SNAPSHOT — revision timestamped 2026-10-29; no claim of current runtime state  
**Content review:** PENDING — archive contents not extracted/reconciled in this review

## Source identity

- **System:** Dropbox
- **Namespace path:** `ns:13757222513//Project Q/02_PROJECT-Z/04_TESTS-METRICS/PROJECT_QZ_v121_Complete_Assurance_Pack.zip`
- **Display path:** `/Project Q/02_PROJECT-Z/04_TESTS-METRICS/PROJECT_QZ_v121_Complete_Assurance_Pack.zip`
- **File ID:** `id:Y6Xe7639anoAAAAAAAAA3w`
- **File revision:** `0165efaeea30eea0000000333fe8e71`
- **Dropbox content hash:** `efc59d18154812789cda2389ef060d3fe21b28ac0b607908ee0c758482fb150b`
- **Hash semantics:** provider-reported Dropbox `content_hash`; do not relabel it as a generic SHA-256 digest
- **Size:** 744,023 bytes
- **MIME type:** `application/zip`
- **Server modified:** `2026-10-29T13:48:18Z`
- **Metadata retrieval:** 2026-11-04 (current review session)

## Claim boundary

This record anchors one exact Dropbox archive revision. It proves the locator, revision identifier, provider content hash, file size and server-modified timestamp returned by Dropbox metadata/revision APIs. It does **not** prove that every assertion, test, KPI, gate or status inside the ZIP is correct or current.

Until the archive is extracted and its internal evidence is inventoried:

- treat the pack's contents as unreviewed source material;
- retain the source pack's NOT RUN / HOLD statements where present;
- do not claim that its proposed tests passed or that any runtime service is active;
- reconcile each material claim to a file path, version/revision, content digest, observation date, owner and independent reviewer;
- preserve conflicts and missing artifacts as UNKNOWN / NOT VERIFIED.

## Verification and ownership

- **Locator/revision metadata:** VERIFIED against Dropbox file metadata and revision listing.
- **Archive bytes/content:** NOT INSPECTED in this review.
- **Content-level assurance:** PENDING.
- **Accountable owner:** NOT ASSIGNED in this record.
- **Independent reviewer:** NOT ASSIGNED.
- **Release decision:** NOT APPROVED; production remains HOLD.

## Change control

Never overwrite this record to point silently to a newer revision. Add a new evidence record for each new Dropbox revision and retain the previous record for reproducibility.