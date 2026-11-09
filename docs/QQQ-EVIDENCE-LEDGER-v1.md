# QQQ Evidence Ledger Contract v1.0

**Parent:** QQQ Intelligence / QQQ OMNI-WISDOM / SP03-SP04  
**Integration:** cross-cutting evidence service contract; compatible by reference with QQQ trusted-execution evidence manifests  
**Status:** offline validator, hash-linked snapshot, and downstream manifest-builder contract prototype  
**Release posture:** non-production; no persistent or immutable storage is configured

## 1. Purpose

Create a traceable evidence register that preserves the distinction between:
- an observed fact;
- a statement attributed to a named source;
- an analytical inference;
- a hypothesis;
- an unknown or unresolved point.

The ledger is a shared record contract, not a new autonomous agent or source-collection service. It is intended to feed QQQ Intelligence reports and Decision Assurance records through stable evidence IDs.

## 2. Provenance contract

Each source record stores its publisher, canonical reference, source type, publication/observation/retrieval timestamps when known, content SHA-256, captured-artifact reference, source-origin grouping and dependency lineage.

A source may be classified as ORIGINAL, DERIVATIVE or UNKNOWN. Derivative sources must point to their upstream sources. The validator rejects missing references and dependency cycles.

Independence is not inferred from different URLs or publisher names. An INDEPENDENT or DEPENDENT assessment requires a PASS review record reference and reviewer role. Corroboration requires at least two supporting sources with distinct known origin groups and reviewed INDEPENDENT assessments. The validator checks the declared record structure; it cannot establish that the source is authentic or that the independence reviewer is genuine.

## 3. Append-only event model

Entries are sequenced and hash-linked. New observations, challenges, corrections and retractions append entries. Corrections/retractions must supersede an earlier entry for the same claim; previous entries are not edited in place.

Each entry hash is SHA-256 over the UTF-8 encoding of deterministic compact canonical JSON. The hash input includes every entry field except `entry_hash`, including `previous_entry_hash`; it does not include snapshot-level metadata such as `ledger_id` or `schema_version`. Canonicalization sorts object keys by JavaScript's default UTF-16 code-unit ordering, preserves array order, serializes strings, booleans and finite numbers with ECMAScript `JSON.stringify`, represents negative zero as `0`, and performs no Unicode normalization. The digest is lowercase hexadecimal. The snapshot `head_hash` is the final entry hash.

An optional externally supplied expectedHeadHash allows a caller to compare the snapshot with an independently held anchor.

**Limit:** a hash chain detects changes within a supplied snapshot, but without a separately protected head anchor, digital signature and immutable storage it does not prove that records were never rewritten, removed or backdated. It is not a WORM ledger and does not authenticate publishers, captured bytes, retrieval time or reviewer identities.

## 4. Validation states and rules

- Missing evidence is not zero and is never silently treated as PASS.
- A CORROBORATED finding requires multiple reviewed independent source origins.
- CONTESTED requires both supporting and contradicting sources.
- CHALLENGE requires contradicting sources.
- CORRECTION and RETRACTION must reference earlier entries for the same claim.
- RETRACTED status requires an explicit RETRACTION entry.
- Source-dependency graphs must be acyclic.
- All entries are ordered by non-decreasing record time and linked by previous_entry_hash.
- Unknown fields, dangling references, duplicate IDs and digest mismatches fail closed.

## 5. Files

- `schemas/qqq-evidence-ledger.v1.schema.json`
- `src/qqq-evidence-ledger.mjs`
- `test/qqq-evidence-ledger.test.mjs`
- `src/qqq-wisdom-evidence-manifest.mjs` — builds the PR #39 six-field manifest only when an external head anchor, byte-verified immutable captures, exact-version Compliance retention, trusted time and external reviewer verification are supplied.
- `schemas/qqq-trusted-evidence-manifest.v1.schema.json`
- `test/qqq-wisdom-evidence-manifest.test.mjs`

## 6. Acceptance and limitations

The local contract tests use synthetic records only. The ledger validator itself does not fetch sources, inspect external URLs, authenticate reviewers, write to a database, sign records, establish trusted time, provide tamper-proof retention, authorize decisions or execute actions. The separate manifest-builder prototype can recompute content digests from bytes returned by an injected immutable-capture adapter and verify its declared exact-version retention, but its CI adapters are synthetic and do not establish that real storage, trusted time or reviewer identity services are deployed.

The next integration step is to connect the manifest builder to the actual authorized immutable evidence store and the composed QQQ trusted-execution/SIN v1.8 trust stack, then run isolated staging acceptance. Do not create a second approval verifier or second WORM execution ledger.
