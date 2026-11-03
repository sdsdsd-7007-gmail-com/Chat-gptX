# Sync Reconciliation Specification
**Parent:** Project Q & Z v114.0 concept track  
**Status:** Proposed design only; no service deployed.

## Purpose
Define a consistent way to compare approved records in Dropbox, GitHub and spreadsheets without assuming that a matching folder name or a successful upload means that every record is current or reconciled.

## Required record fields
Stable record ID; source location; `source_revision`; `destination_revision`; `revision_status` (AVAILABLE, NOT_EXPOSED, UNAVAILABLE, INVALID); schema version; event time; observation time; content digest; update identifier; permission state; parent record; reconciliation checkpoint; current status and error reason.

When either revision is not available or not exposed, return `UNVERIFIABLE_REVISION`, retain the known revision/digest evidence and route the record for review. Do not compare a missing revision as equal to another missing revision, and do not perform an automatic overwrite based only on missing revision metadata.

## Reconciliation procedure
1. Read the source metadata and confirm the approved scope.
2. Validate the record schema and freshness rule.
3. Compare `source_revision` and `destination_revision` only when both are present and `revision_status=AVAILABLE`; otherwise return `UNVERIFIABLE_REVISION` and stop write reconciliation for that record.
4. Use a stable update identifier so retries do not duplicate work.
5. Preserve both versions when concurrent edits conflict.
6. Apply a documented ordering rule to late-arriving updates.
7. Compare source and destination inventories at a named checkpoint.
8. Report missing, extra, stale, conflicting and changed records.
9. Route unclear material conflicts to the accountable owner.
10. Verify restore against a known-good record manifest.
11. Stop write-capable operations when permission or critical evidence cannot be verified.

## Dropbox scope note
Dropbox documentation describes conflicted copies that can arise from concurrent or offline edits. Therefore the goal is no silent loss and no unresolved mismatch at a verified reconciliation checkpoint, not a promise that conflicts can never occur. The namespace identifier 13757222513 identifies a storage location; it does not prove that 18 branches are active or that synchronization is currently running. Enumerate the approved folders, files, revisions, owners and permissions before claiming coverage.

## Cryptographic migration research
Maintain an inventory of supported protocols, algorithms, software versions, key lifetimes, retained data, external dependencies and interoperability needs. Review applicable NIST post-quantum migration guidance before selecting a supported implementation. Do not design a custom cipher or state that a cloud provider has changed its internal cryptography without official evidence.

Sources:
- NIST IR 8547 final: https://csrc.nist.gov/pubs/ir/8547/final
- NIST post-quantum cryptography project: https://csrc.nist.gov/Projects/post-quantum-cryptography
- Dropbox conflicted copy guidance: https://help.dropbox.com/organize/conflicted-copy

## Proposed acceptance tests — NOT RUN
- Repeated delivery creates no duplicate logical update.
- Older revisions do not silently replace newer revisions.
- Concurrent/offline edits create a visible conflict.
- Missing source/destination records are listed by ID.
- Missing or unsupported source/destination revisions produce `UNVERIFIABLE_REVISION` and never count as equal.
- A changed content digest is flagged.
- Expired permission blocks a write.
- Recovery verifies record content and source revision.
- Retry/resource limits stop further work safely.
- Branch-coverage claims remain unknown until the approved inventory is reconciled.

## Measures
Anomaly detection coverage; unresolved mismatches per reconciliation checkpoint; duplicate logical updates; conflict resolution time; restore success; and p50/p95/p99 per adapter operation. Set targets only after approving the scope, denominator and workload.

## Publication rule for unresolved conflicts

- A record with a material unresolved source/destination conflict must not be published as a single canonical VERIFIED value or drive an automated recommendation/action.
- The system may publish a conflict notice with status `CONFLICTED`, the IDs/revisions of both preserved versions, the reconciliation checkpoint, and the accountable owner/reviewer.
- Do not choose a winner by arrival time, model confidence or majority vote unless a separately approved domain-specific resolution rule explicitly defines that behavior.
- A resolved conflict requires a recorded decision, decision owner, reviewer, rationale, selected source revision, retained alternative revision and new evidence/checkpoint reference.
- If conflict materiality cannot be determined, treat it as material and keep canonical publication blocked.