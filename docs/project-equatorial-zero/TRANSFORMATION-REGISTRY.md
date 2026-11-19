# PEZ Coordinate Transformation Registry

**Registry ID:** PEZ-TRANSFORMATION-REGISTRY-001  
**Schema version:** 1.0.0  
**Registry version:** 1.0.0  
**Current status:** EMPTY — NO APPROVED TRANSFORMATIONS

## Purpose

This registry is the authoritative lookup for every transformation referenced by a PEZ spatial record. A non-empty identifier alone is not evidence that a transformation exists, is versioned, or has been approved.

The machine-readable registry is `TRANSFORMATION-REGISTRY.json`. It currently contains no definitions. Consequently, no record may set `is_transformed: true` or populate `normalization_transformation_id` until the referenced definition has been added and marked `APPROVED`.

## Required definition fields

Each definition must provide:

- `transformation_id`: stable unique identifier.
- `version`: semantic version.
- `status`: `APPROVED` only for definitions that can validate production data.
- `operation_type`: `COORDINATE_TRANSFORMATION` or `LONGITUDE_NORMALIZATION`.
- `source_crs_id` and `target_crs_id`.
- `method`: named algorithm / operation and its documented revision.
- `parameters`: explicit parameter names, values, and units.
- `dependencies`: required grids or external datasets with version and integrity reference, or an explicit empty list.
- `accuracy`: declared accuracy/uncertainty and units, with limitations.
- `source_reference`, `owner`, `reviewer`, `approved_at`, and `approval_evidence_id`.

The validator rejects duplicate IDs, malformed versions, missing required fields, non-approved definitions, and references that do not resolve to a registered definition of the expected operation type.

## Change control

1. Add a definition only after its method, parameters, CRS semantics, dependencies, accuracy and provenance have been reviewed.
2. Retain prior versions; never silently overwrite the meaning of an identifier/version.
3. Link approval evidence and the responsible reviewer.
4. Update the registry version and changelog.
5. Validate all records that reference the changed definition before release.

Test-only definitions used by unit tests exist only in memory. They do not populate or approve this registry.


## Validator enforcement

The validator loads and validates this JSON registry before it checks fixtures. It rejects:

- Duplicate IDs or malformed semantic versions.
- Missing CRS, method, parameters, dependency, accuracy or provenance fields.
- Definitions whose status is not `APPROVED`.
- A `transformation_id` that does not resolve to an approved `COORDINATE_TRANSFORMATION`.
- A `normalization_transformation_id` that does not resolve to an approved `LONGITUDE_NORMALIZATION`.
- A reference to a valid ID of the wrong operation type.

Each ID is immutable and maps to exactly one semantic version. A revised operation receives a new ID, preserving the prior entry for reproducibility. The registry's top-level status must be `EMPTY_NO_APPROVED_TRANSFORMATIONS` when empty, or `ACTIVE_WITH_APPROVED_TRANSFORMATIONS` when one or more approved definitions exist.

## Current limitation

The registry is deliberately empty. The coordinate/time design scaffold does not yet authorize live coordinate transformations, geodetic grid operations, or production data conversion.
