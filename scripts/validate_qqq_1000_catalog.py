#!/usr/bin/env python3
"""Validate the QQQ 1,000-slot planning catalogue without activating actions."""
from __future__ import annotations

import csv
import sys
from pathlib import Path
from typing import Iterable, Mapping

ROOT = Path(__file__).resolve().parents[1]
CATALOG_PATH = ROOT / "docs/qz-intelligence/QQQ-1000-ACTION-CATALOGUE-001.csv"
PROJECT_IDS = {f"ZP-{i:02d}" for i in range(1, 21)}
FAMILY_IDS = {f"F{i:02d}" for i in range(1, 11)}
FAMILY_LABELS = {
    "F01": "Discover and scan",
    "F02": "Source and provenance",
    "F03": "Register and normalize",
    "F04": "Baseline and data quality",
    "F05": "Factor and domain analysis",
    "F06": "Relationship and dependency",
    "F07": "Risk and scenarios",
    "F08": "Experiment and verification",
    "F09": "Recommendation and decision",
    "F10": "Outcome and learning",
}
GATE_IDS = {f"G{i:02d}" for i in range(1, 6)}

GATE_LABELS = {
    "G01": "Mandate and scope",
    "G02": "Evidence readiness",
    "G03": "Concept and design",
    "G04": "Test and independent verification",
    "G05": "Decision and learning",
}
EXPECTED_COUNT = len(PROJECT_IDS) * len(FAMILY_IDS) * len(GATE_IDS)
EXPECTED_COLUMNS = {
    "action_id", "project_id", "project_name", "project_scope",
    "action_family_id", "action_family", "lifecycle_gate_id",
    "lifecycle_gate", "primary_level", "candidate_recommendation",
    "required_evidence", "acceptance_criteria", "owner_role",
    "independent_reviewer", "action_status", "approval_status",
    "execution_authorized", "evidence_status", "notes",
}


def has_valid_header(fieldnames: list[str] | None) -> bool:
    """Return whether the CSV header has exactly the required unique columns."""
    return (
        fieldnames is not None
        and len(fieldnames) == len(EXPECTED_COLUMNS)
        and set(fieldnames) == EXPECTED_COLUMNS
    )



def read_catalogue_rows(handle) -> list[dict[str, str]]:
    """Read the catalogue with strict CSV quoting and its exact header schema."""
    reader = csv.DictReader(handle, strict=True)
    if not has_valid_header(reader.fieldnames):
        raise ValueError("catalogue columns do not match the required schema")
    rows = list(reader)
    if any(None in row or any(value is None for value in row.values()) for row in rows):
        raise ValueError("catalogue rows do not match the required schema")
    return rows


def validate_rows(rows: Iterable[Mapping[str, str]]) -> list[str]:
    records = list(rows)
    errors: list[str] = []
    if len(records) != EXPECTED_COUNT:
        errors.append(f"expected {EXPECTED_COUNT} slots, found {len(records)}")

    ids = [row.get("action_id", "") for row in records]
    if len(set(ids)) != len(ids):
        errors.append("action_id values must be unique")

    projects = {row.get("project_id", "") for row in records}
    families = {row.get("action_family_id", "") for row in records}
    gates = {row.get("lifecycle_gate_id", "") for row in records}
    if projects != PROJECT_IDS:
        errors.append("project_id set must be exactly ZP-01 through ZP-20")
    if families != FAMILY_IDS:
        errors.append("action_family_id set must be exactly F01 through F10")
    if gates != GATE_IDS:
        errors.append("lifecycle_gate_id set must be exactly G01 through G05")

    expected_ids = {
        f"QQQ-ACT-{project_id}-{family_id}-{gate_id}"
        for project_id in PROJECT_IDS
        for family_id in FAMILY_IDS
        for gate_id in GATE_IDS
    }
    if set(ids) != expected_ids:
        errors.append("action_id set does not match the full project × family × gate product")

    per_project: dict[str, int] = {}
    for index, row in enumerate(records, start=2):
        for column in EXPECTED_COLUMNS:
            if not row.get(column, "").strip():
                errors.append(f"row {index}: {column} must not be empty")
                break
        project_id = row.get("project_id", "")
        family_id = row.get("action_family_id", "")
        gate_id = row.get("lifecycle_gate_id", "")
        expected_row_id = f"QQQ-ACT-{project_id}-{family_id}-{gate_id}"
        if row.get("action_id", "") != expected_row_id:
            errors.append(
                f"row {index}: action_id does not match row identity; expected {expected_row_id}"
            )
        per_project[project_id] = per_project.get(project_id, 0) + 1
        if row.get("action_status") != "UNINSTANTIATED":
            errors.append(f"row {index}: action_status must remain UNINSTANTIATED")
        if row.get("approval_status") != "NOT_REQUESTED":
            errors.append(f"row {index}: approval_status must remain NOT_REQUESTED")
        if row.get("execution_authorized") != "FALSE":
            errors.append(f"row {index}: execution_authorized must remain FALSE")
        if row.get("owner_role") != "UNASSIGNED":
            errors.append(f"row {index}: owner_role must remain UNASSIGNED until assigned")
        if row.get("independent_reviewer") != "UNASSIGNED":
            errors.append(f"row {index}: independent_reviewer must remain UNASSIGNED until appointed")
        if row.get("evidence_status") != "UNKNOWN":
            errors.append(f"row {index}: evidence_status must remain UNKNOWN until assessed")
        expected_family_label = FAMILY_LABELS.get(family_id)
        if row.get("action_family") != expected_family_label:
            errors.append(
                f"row {index}: action_family must match {family_id} label "
                f"{expected_family_label!r}"
            )
        expected_gate_label = GATE_LABELS.get(gate_id)
        if row.get("lifecycle_gate") != expected_gate_label:
            errors.append(
                f"row {index}: lifecycle_gate must match {gate_id} label "
                f"{expected_gate_label!r}"
            )
        if row.get("primary_level") not in {"Strategic", "Conceptual", "Tactical"}:
            errors.append(f"row {index}: invalid primary_level")
    if any(count != 50 for count in per_project.values()):
        errors.append("each of the 20 projects must contain exactly 50 planning slots")
    return errors


def main() -> int:
    if not CATALOG_PATH.is_file():
        print(f"FAIL: catalogue not found: {CATALOG_PATH}", file=sys.stderr)
        return 1
    try:
        with CATALOG_PATH.open(encoding="utf-8", newline="") as handle:
            rows = read_catalogue_rows(handle)
    except (csv.Error, ValueError) as exc:
        print(f"FAIL: {exc}", file=sys.stderr)
        return 1
    errors = validate_rows(rows)
    if errors:
        for error in errors:
            print(f"FAIL: {error}", file=sys.stderr)
        return 1
    print(
        "PASS: 1,000 unique planning slots; 20 projects × 10 action families × "
        "5 lifecycle gates; all remain uninstantiated, unapproved and unauthorized."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
