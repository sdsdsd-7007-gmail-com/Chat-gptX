#!/usr/bin/env python3
"""Validate the QQQ-to-NIST agent identity control/test crosswalk (design-only)."""
from __future__ import annotations

import csv
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MATRIX = ROOT / "docs" / "QQQ-AGENT-IDENTITY-CONTROL-TEST-MATRIX-v1.csv"
EXPECTED_FIELDS = [
    "tenet_id", "nist_tenet_number", "official_tenet_title", "qqq_control_id",
    "existing_qqq_architecture_anchors", "qqq_control_objective",
    "positive_test_id", "positive_test_scenario", "negative_test_id",
    "negative_test_scenario", "required_evidence", "mapping_status",
    "execution_state", "approval_status", "owner_status",
]
EXPECTED_TENETS = [f"NIST-AGENT-IAM-{n:02d}" for n in range(1, 11)]
EXPECTED_TENET_TITLES = [
    "Distinct Agent Identification",
    "Agent Linking, Delegation & Attenuation",
    "Least & Zero Standing Privilege",
    "Short-Lived, Dynamic & Revocable Authorization",
    "Human-in-the-Loop Triggers",
    "Mandates and Constraints",
    "Architectural Separation of Policy from Reasoning",
    "Deterministic Access Decisions",
    "Continuous Monitoring",
    "Immutable Evidence",
]


def load_rows(path: Path = MATRIX) -> list[dict[str, str]]:
    if not path.is_file():
        raise ValueError(f"matrix not found: {path}")
    with path.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        if reader.fieldnames != EXPECTED_FIELDS:
            raise ValueError(f"matrix header mismatch: {reader.fieldnames}")
        rows = list(reader)
    for number, row in enumerate(rows, start=2):
        if None in row:
            raise ValueError(f"row {number}: unexpected extra CSV fields")
        missing = [key for key in EXPECTED_FIELDS if not (row.get(key) or "").strip()]
        if missing:
            raise ValueError(f"row {number}: blank required fields: {', '.join(missing)}")
    return rows


def validate_rows(rows: list[dict[str, str]]) -> None:
    if len(rows) != 10:
        raise ValueError(f"expected exactly 10 NIST tenet mappings, got {len(rows)}")
    ids = [row["tenet_id"] for row in rows]
    if ids != EXPECTED_TENETS:
        raise ValueError("tenets must be ordered exactly NIST-AGENT-IAM-01 through -10")
    numbers = [row["nist_tenet_number"] for row in rows]
    if numbers != [f"{n:02d}" for n in range(1, 11)]:
        raise ValueError("NIST tenet numbers must be exactly 01 through 10")
    for field in ("qqq_control_id", "positive_test_id", "negative_test_id"):
        values = [row[field] for row in rows]
        if len(set(values)) != 10:
            raise ValueError(f"{field} values must be unique")
    for index, row in enumerate(rows):
        expected_title = EXPECTED_TENET_TITLES[index]
        if row["official_tenet_title"] != expected_title:
            raise ValueError(
                f"{row['tenet_id']}: expected official tenet title "
                f"{expected_title!r}, got {row['official_tenet_title']!r}"
            )
        if row["mapping_status"] != "DESIGN_MAPPED":
            raise ValueError(f"{row['tenet_id']}: mapping status must remain DESIGN_MAPPED")
        if row["execution_state"] != "PROPOSED_NOT_RUN":
            raise ValueError(f"{row['tenet_id']}: runtime scenarios must remain PROPOSED_NOT_RUN")
        if row["approval_status"] != "NOT_REQUESTED_OR_GRANTED":
            raise ValueError(f"{row['tenet_id']}: matrix cannot imply approval")
        if row["owner_status"] != "UNASSIGNED":
            raise ValueError(f"{row['tenet_id']}: owner must remain UNASSIGNED until confirmed")
        if not row["positive_test_id"].startswith("QQQ-IAM-P"):
            raise ValueError(f"{row['tenet_id']}: invalid positive test ID")
        if not row["negative_test_id"].startswith("QQQ-IAM-N"):
            raise ValueError(f"{row['tenet_id']}: invalid negative test ID")


def main() -> None:
    rows = load_rows()
    validate_rows(rows)
    print(
        "QQQ agent identity matrix: PASS | 10/10 NIST tenets mapped | "
        "10 positive + 10 negative scenarios | design-only | "
        "runtime tests not run | no approvals or owners implied"
    )


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"QQQ AGENT IDENTITY MATRIX VALIDATION FAILED: {exc}", file=sys.stderr)
        raise
