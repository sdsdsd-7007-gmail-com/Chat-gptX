#!/usr/bin/env python3
"""Negative and positive unit tests for the QZ documentation validator."""
from __future__ import annotations

import csv
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import validate_qz_docs as validator


EVIDENCE_HEADER = [
    "ID", "Workstream", "Acceptance Evidence", "Status",
    "Owner", "Independent Reviewer", "Last Verified",
]
EVIDENCE_IDS = sorted(validator.EXPECTED_EVIDENCE_IDS)


class ValidatorTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        validator.ERRORS.clear()
        self.root_patch = patch.object(validator, "ROOT", self.root)
        self.root_patch.start()
        self.addCleanup(self.root_patch.stop)
        self.addCleanup(self.temp.cleanup)

    def write_csv(self, rows: list[list[str]]) -> None:
        path = self.root / "evidence" / "V114_1_ACCEPTANCE_EVIDENCE_REGISTER.csv"
        path.parent.mkdir(parents=True, exist_ok=True)
        with path.open("w", encoding="utf-8", newline="") as handle:
            csv.writer(handle).writerows(rows)

    def test_approved_evidence_inventory_passes(self) -> None:
        rows = [EVIDENCE_HEADER] + [
            [case_id, "workstream", "evidence", "PROPOSED NOT RUN", "TBD", "TBD", "NOT VERIFIED"]
            for case_id in EVIDENCE_IDS
        ]
        self.write_csv(rows)
        validator.check_csv("evidence/V114_1_ACCEPTANCE_EVIDENCE_REGISTER.csv")
        self.assertEqual([], validator.ERRORS)

    def test_missing_evidence_id_fails(self) -> None:
        rows = [EVIDENCE_HEADER] + [
            [case_id, "workstream", "evidence", "PROPOSED NOT RUN", "TBD", "TBD", "NOT VERIFIED"]
            for case_id in EVIDENCE_IDS[:-1]
        ]
        self.write_csv(rows)
        validator.check_csv("evidence/V114_1_ACCEPTANCE_EVIDENCE_REGISTER.csv")
        self.assertTrue(any("missing=" in error for error in validator.ERRORS))

    def test_duplicate_evidence_id_fails(self) -> None:
        ids = EVIDENCE_IDS[:-1] + [EVIDENCE_IDS[0]]
        rows = [EVIDENCE_HEADER] + [
            [case_id, "workstream", "evidence", "PROPOSED NOT RUN", "TBD", "TBD", "NOT VERIFIED"]
            for case_id in ids
        ]
        self.write_csv(rows)
        validator.check_csv("evidence/V114_1_ACCEPTANCE_EVIDENCE_REGISTER.csv")
        self.assertTrue(any("duplicate IDs" in error for error in validator.ERRORS))

    def test_blank_required_evidence_field_fails(self) -> None:
        rows = [EVIDENCE_HEADER] + [
            [case_id, "workstream", "evidence", "PROPOSED NOT RUN", "TBD", "TBD", "NOT VERIFIED"]
            for case_id in EVIDENCE_IDS
        ]
        rows[1][4] = ""
        self.write_csv(rows)
        validator.check_csv("evidence/V114_1_ACCEPTANCE_EVIDENCE_REGISTER.csv")
        self.assertTrue(any("blank required field" in error for error in validator.ERRORS))

    def test_wrong_header_fails(self) -> None:
        rows = [EVIDENCE_HEADER[:-1] + ["Wrong Field"]] + [
            [case_id, "workstream", "evidence", "PROPOSED NOT RUN", "TBD", "TBD", "NOT VERIFIED"]
            for case_id in EVIDENCE_IDS
        ]
        self.write_csv(rows)
        validator.check_csv("evidence/V114_1_ACCEPTANCE_EVIDENCE_REGISTER.csv")
        self.assertTrue(any("header does not match" in error for error in validator.ERRORS))


    def test_duplicate_csv_header_fails(self) -> None:
        header = EVIDENCE_HEADER.copy()
        header[-1] = header[0]
        rows = [header] + [
            [case_id, "workstream", "evidence", "PROPOSED NOT RUN", "TBD", "TBD", "NOT VERIFIED"]
            for case_id in EVIDENCE_IDS
        ]
        self.write_csv(rows)
        validator.check_csv("evidence/V114_1_ACCEPTANCE_EVIDENCE_REGISTER.csv")
        self.assertTrue(any("duplicate CSV header names" in error for error in validator.ERRORS))

    def test_inconsistent_csv_row_width_fails(self) -> None:
        rows = [EVIDENCE_HEADER] + [
            [case_id, "workstream", "evidence", "PROPOSED NOT RUN", "TBD", "TBD", "NOT VERIFIED"]
            for case_id in EVIDENCE_IDS
        ]
        rows[1] = rows[1][:-1]
        self.write_csv(rows)
        validator.check_csv("evidence/V114_1_ACCEPTANCE_EVIDENCE_REGISTER.csv")
        self.assertTrue(any("columns; expected" in error for error in validator.ERRORS))

    def test_blank_evidence_id_fails(self) -> None:
        rows = [EVIDENCE_HEADER] + [
            [case_id, "workstream", "evidence", "PROPOSED NOT RUN", "TBD", "TBD", "NOT VERIFIED"]
            for case_id in EVIDENCE_IDS
        ]
        rows[1][0] = ""
        self.write_csv(rows)
        validator.check_csv("evidence/V114_1_ACCEPTANCE_EVIDENCE_REGISTER.csv")
        self.assertTrue(any("blank ID" in error for error in validator.ERRORS))

    def test_unexpected_offline_case_fails(self) -> None:
        ids = sorted(validator.EXPECTED_OFFLINE_CASE_IDS)
        ids[-1] = "T-WSA-99"
        self.write_cases(ids)
        validator.check_offline_test_cases("offline.md")
        self.assertTrue(any("unexpected=" in error for error in validator.ERRORS))

    def write_cases(self, ids: list[str], status: str = "NOT RUN") -> None:
        path = self.root / "offline.md"
        path.write_text(
            "# Cases\n" + "".join(
                f"| {case_id} | Synthetic case | Expected | Evidence | {status} |\n"
                for case_id in ids
            ),
            encoding="utf-8",
        )

    def test_approved_offline_case_inventory_passes(self) -> None:
        self.write_cases(sorted(validator.EXPECTED_OFFLINE_CASE_IDS))
        validator.check_offline_test_cases("offline.md")
        self.assertEqual([], validator.ERRORS)

    def test_missing_offline_case_fails(self) -> None:
        self.write_cases(sorted(validator.EXPECTED_OFFLINE_CASE_IDS)[:-1])
        validator.check_offline_test_cases("offline.md")
        self.assertTrue(any("differ from approved inventory" in error for error in validator.ERRORS))

    def test_executed_status_is_not_silently_accepted(self) -> None:
        self.write_cases(sorted(validator.EXPECTED_OFFLINE_CASE_IDS), status="PASSED")
        validator.check_offline_test_cases("offline.md")
        self.assertTrue(any("must remain explicitly NOT RUN" in error for error in validator.ERRORS))


if __name__ == "__main__":
    unittest.main(verbosity=2)
