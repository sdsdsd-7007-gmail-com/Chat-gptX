#!/usr/bin/env python3
"""Validate the QZ acceptance ledger's initial, unexecuted inventory state.

This checks inventory completeness and fail-closed placeholders only. It does
not execute acceptance tests, authorize a reviewer, or establish test evidence.
"""
from __future__ import annotations

import csv
from collections import Counter
from pathlib import Path
from typing import TextIO

REPOSITORY_ROOT = Path(__file__).resolve().parents[1]
LEDGER_PATH = REPOSITORY_ROOT / "docs" / "evidence" / "QZ-AT-EXECUTION-RECORD-001.csv"

EXPECTED_COLUMNS = (
    "test_id",
    "test_objective",
    "status",
    "environment_id",
    "build_sha",
    "config_version",
    "executed_at_utc",
    "executor_role",
    "independent_witness",
    "fixture_reference",
    "evidence_reference",
    "observed_result",
    "deviation_id",
    "reviewer_disposition",
    "policy_version",
    "independent_evidence_reviewer",
    "evidence_review_decision",
    "evidence_reviewed_at_utc",
    "started_at_utc",
    "completed_at_utc",
    "expected_result",
    "actual_result",
    "cleanup_evidence",
    "exclusion_decision_id",
    "exclusion_rationale",
    "exclusion_approver_reference",
    "exclusion_evidence_reference",
)

BASELINE_IDS = frozenset(f"QZ-AT-{number:03d}" for number in range(1, 25))
TRUST_IDS = frozenset(f"QZ-TA-T{number:02d}" for number in range(1, 15))
EXPECTED_IDS = BASELINE_IDS | TRUST_IDS

EXECUTION_FIELDS = tuple(
    column
    for column in EXPECTED_COLUMNS
    if column not in {"test_id", "test_objective", "status"}
)


def read_rows(handle: TextIO) -> list[dict[str, str]]:
    """Read the exact ledger schema and reject ragged or duplicate columns."""
    reader = csv.DictReader(handle, strict=True)
    if reader.fieldnames != list(EXPECTED_COLUMNS):
        raise ValueError(
            "CSV header does not match the required 27-column QZ execution-ledger schema"
        )

    rows: list[dict[str, str]] = []
    for line_number, row in enumerate(reader, start=2):
        if None in row:
            raise ValueError(f"CSV line {line_number} contains extra fields")
        if any(value is None for value in row.values()):
            raise ValueError(f"CSV line {line_number} is missing one or more fields")
        rows.append(row)
    return rows


def validate_rows(rows: list[dict[str, str]]) -> list[str]:
    """Return violations of the 38-record, NOT RUN, no-evidence baseline."""
    errors: list[str] = []

    if len(rows) != len(EXPECTED_IDS):
        errors.append(f"expected 38 data rows, found {len(rows)}")

    identifiers = [row.get("test_id", "").strip() for row in rows]
    counts = Counter(identifiers)
    duplicates = sorted(identifier for identifier, count in counts.items() if count > 1)
    if duplicates:
        errors.append("duplicate test IDs: " + ", ".join(duplicates))

    actual_ids = set(identifiers)
    missing = sorted(EXPECTED_IDS - actual_ids)
    unexpected = sorted(actual_ids - EXPECTED_IDS)
    if missing:
        errors.append("missing test IDs: " + ", ".join(missing))
    if unexpected:
        errors.append("unexpected test IDs: " + ", ".join(unexpected))

    for row in rows:
        test_id = row.get("test_id", "").strip() or "<blank test_id>"
        if not row.get("test_objective", "").strip():
            errors.append(f"{test_id}: test_objective must not be blank")
        if row.get("status", "").strip() != "NOT RUN":
            errors.append(f"{test_id}: status must remain NOT RUN")

        for field in EXECUTION_FIELDS:
            if row.get(field, "").strip():
                errors.append(
                    f"{test_id}: {field} must remain blank while the inventory is NOT RUN"
                )

    return errors


def main() -> int:
    try:
        with LEDGER_PATH.open("r", encoding="utf-8-sig", newline="") as handle:
            rows = read_rows(handle)
    except (OSError, UnicodeError, csv.Error, ValueError) as error:
        print(f"FAIL: cannot validate QZ acceptance inventory: {error}")
        return 1

    errors = validate_rows(rows)
    if errors:
        print("FAIL: QZ acceptance inventory violates its unexecuted baseline:")
        for error in errors:
            print(f"- {error}")
        return 1

    baseline_count = sum(row["test_id"] in BASELINE_IDS for row in rows)
    trust_count = sum(row["test_id"] in TRUST_IDS for row in rows)
    print(
        "PASS: 38 unique inventory records "
        f"({baseline_count} QZ-AT + {trust_count} QZ-TA); "
        "all NOT RUN; execution, approval, witness and evidence fields empty. "
        "No acceptance case was executed."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
