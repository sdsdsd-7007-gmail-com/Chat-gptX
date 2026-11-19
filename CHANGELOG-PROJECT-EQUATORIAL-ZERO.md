# Project Equatorial Zero Changelog

## 1.0.0-draft — 2026-11-04

- Established PEZ-001 as a standalone master-project design under QQQ.
- Preserved the original 15 strategic intelligence units as the baseline registry.
- Added four-domain and six-branch architecture.
- Added Q/QZ/QQQ/Z/Market X integration boundaries and read-only-first policy.
- Added coordinate/time data contract with explicit CRS, time-scale and IANA zone requirements.
- Added append-oriented evidence ledger schema and SemVer manifest.
- Added offline validation script and GitHub Actions workflow.

## 1.0.0-draft — review hardening

- Defined canonical longitude domains and endpoint semantics.
- Added explicit vertical value type, sign direction and vertical CRS requirements.
- Defined timestamp serialization, time-scale declarations and half-open validity intervals.
- Strengthened CSV parsing, baseline identity checks, manifest field validation and semantic fixtures.
- Added reproducible QQQ expansion-register source identity and version.
- Clarified full lifecycle stages and release gates in the integration data flow.
- Repaired the coordinate-contract Markdown table and enforced normalization lineage exactly when the original longitude differs from the canonical longitude; added positive and negative regression assertions.
- Hardened TAI/UT1 source-reading validation: reject RFC 3339 `Z` and numeric-offset encodings while retaining explicitly scale-labelled offset-free source readings; added regression cases for both scales.
- Hardened the TAI/UT1 offset detector for upper/lowercase `T`/`Z`, space separators and surrounding whitespace; added regression cases for both source scales.
- Local targeted Node.js 22.16.0 regression harness executed 30 assertions successfully. This is targeted helper-level verification; the complete repository validator and GitHub Actions jobs remain NOT VERIFIED.
- Corrected the whitespace-regex escaping in the validator source so the leading/trailing whitespace detector executes as intended; reran the targeted Node.js 22.16.0 harness after this correction (30/30 assertions passed).
- Recorded the GitHub Actions pre-runner assignment blocker in repository issue #59 with exact run/job IDs and an owner investigation checklist; no CI pass or production authorization is claimed.

- Enforced registry resolution for coordinate transformations and longitude normalization; only versioned APPROVED definitions of the required operation type can be referenced. The registry is empty, so no real transformation is authorized.
- Pinned the IANA tzdb 2026f `backward` links (256 aliases) and validate zone identity against ICU through exact-case alias resolution; added an Asia/Kolkata fixture.
- Executed the complete validator source in the functions V8 runtime with GitHub-sourced in-memory files and compatibility shims: 1,808 assertion operations passed. This is not a native Node.js or GitHub Actions run.
- Reclassified earlier EV-PEZ-20261119-003/004/005 Node.js execution claims as UNVERIFIED because native Node execution logs were unavailable; EV-PEZ-20261119-007 records the directly evidenced V8 execution.
- No live data integration, production deployment, external storage mutation or independent approval is claimed.
