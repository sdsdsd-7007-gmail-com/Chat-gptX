"""Positive and negative tests for the QZ acceptance inventory validator."""
from __future__ import annotations

import csv
import io
import unittest

from scripts.validate_qz_acceptance_inventory import (
    BASELINE_IDS,
    EXPECTED_COLUMNS,
    EXPECTED_IDS,
    EXECUTION_FIELDS,
    LEDGER_PATH,
    TRUST_IDS,
    read_rows,
    validate_rows,
)


def make_rows() -> list[dict[str, str]]:
    rows: list[dict[str, str]] = []
    for test_id in sorted(EXPECTED_IDS):
        row = {column: "" for column in EXPECTED_COLUMNS}
        row["test_id"] = test_id
        row["test_objective"] = "Synthetic inventory fixture"
        row["status"] = "NOT RUN"
        rows.append(row)
    return rows


def csv_text(columns: tuple[str, ...], rows: list[dict[str, str]]) -> str:
    buffer = io.StringIO(newline="")
    writer = csv.DictWriter(buffer, fieldnames=columns, lineterminator="\n")
    writer.writeheader()
    writer.writerows(rows)
    return buffer.getvalue()


class QZAcceptanceInventoryTests(unittest.TestCase):
    def test_canonical_ledger_matches_the_unexecuted_baseline(self) -> None:
        with LEDGER_PATH.open("r", encoding="utf-8-sig", newline="") as handle:
            rows = read_rows(handle)
        self.assertEqual(validate_rows(rows), [])

    def test_expected_registry_axes_are_24_plus_14(self) -> None:
        self.assertEqual(len(BASELINE_IDS), 24)
        self.assertEqual(len(TRUST_IDS), 14)
        self.assertEqual(len(EXPECTED_IDS), 38)

    def test_missing_record_is_rejected(self) -> None:
        errors = validate_rows(make_rows()[:-1])
        self.assertTrue(any("expected 38 data rows" in error for error in errors))
        self.assertTrue(any("missing test IDs" in error for error in errors))

    def test_duplicate_record_is_rejected(self) -> None:
        rows = make_rows()
        rows[-1]["test_id"] = rows[0]["test_id"]
        errors = validate_rows(rows)
        self.assertTrue(any("duplicate test IDs" in error for error in errors))

    def test_unexpected_record_is_rejected(self) -> None:
        rows = make_rows()
        rows[-1]["test_id"] = "QZ-TA-T15"
        errors = validate_rows(rows)
        self.assertTrue(any("unexpected test IDs" in error for error in errors))

    def test_status_must_remain_not_run(self) -> None:
        rows = make_rows()
        rows[0]["status"] = "PASS"
        errors = validate_rows(rows)
        self.assertTrue(any("status must remain NOT RUN" in error for error in errors))

    def test_execution_or_approval_evidence_is_rejected(self) -> None:
        rows = make_rows()
        rows[0]["evidence_reference"] = "unapproved-evidence"
        rows[1]["executor_role"] = "unassigned-role"
        rows[2]["independent_evidence_reviewer"] = "unassigned-reviewer"
        errors = validate_rows(rows)
        self.assertTrue(any("evidence_reference must remain blank" in error for error in errors))
        self.assertTrue(any("executor_role must remain blank" in error for error in errors))
        self.assertTrue(
            any("independent_evidence_reviewer must remain blank" in error for error in errors)
        )
        self.assertEqual(len(EXECUTION_FIELDS), 24)

    def test_blank_objective_is_rejected(self) -> None:
        rows = make_rows()
        rows[0]["test_objective"] = ""
        errors = validate_rows(rows)
        self.assertTrue(any("test_objective must not be blank" in error for error in errors))

    def test_wrong_header_is_rejected(self) -> None:
        wrong_columns = list(EXPECTED_COLUMNS)
        wrong_columns[0], wrong_columns[1] = wrong_columns[1], wrong_columns[0]
        with self.assertRaisesRegex(ValueError, "header"):
            read_rows(io.StringIO(",".join(wrong_columns) + "\n"))

    def test_ragged_csv_rows_are_rejected(self) -> None:
        header = ",".join(EXPECTED_COLUMNS)
        short_row = ",".join([""] * (len(EXPECTED_COLUMNS) - 1))
        with self.assertRaisesRegex(ValueError, "missing"):
            read_rows(io.StringIO(header + "\n" + short_row + "\n"))

        long_row = ",".join([""] * (len(EXPECTED_COLUMNS) + 1))
        with self.assertRaisesRegex(ValueError, "extra"):
            read_rows(io.StringIO(header + "\n" + long_row + "\n"))


if __name__ == "__main__":
    unittest.main()
