"""Negative and positive tests for the QQQ 1,000-slot planning catalogue."""
from __future__ import annotations

import csv
import io
import unittest

from scripts.validate_qqq_1000_catalog import CATALOG_PATH, EXPECTED_COLUMNS, has_valid_header, read_catalogue_rows, validate_rows


class CatalogueValidationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        with CATALOG_PATH.open(encoding="utf-8", newline="") as handle:
            cls.rows = list(csv.DictReader(handle))

    def test_full_catalogue_is_valid(self):
        self.assertEqual(validate_rows(self.rows), [])

    def test_catalogue_header_has_exact_unique_columns(self):
        with CATALOG_PATH.open(encoding="utf-8", newline="") as handle:
            header = next(csv.reader(handle))
        self.assertTrue(has_valid_header(header))

    def test_duplicate_catalogue_header_is_rejected(self):
        header = list(EXPECTED_COLUMNS)
        header.append(header[0])
        self.assertEqual(set(header), EXPECTED_COLUMNS)
        self.assertFalse(has_valid_header(header))

    def test_unterminated_final_notes_field_is_rejected(self):
        columns = [column for column in EXPECTED_COLUMNS if column != "notes"] + ["notes"]
        header = ",".join(columns)
        values = ["value" for _ in columns[:-1]] + ['"unterminated final notes']
        malformed_csv = header + "\n" + ",".join(values) + "\n"
        with self.assertRaises(csv.Error):
            read_catalogue_rows(io.StringIO(malformed_csv))

    def test_extra_csv_field_is_rejected(self):
        columns = sorted(EXPECTED_COLUMNS)
        header = ",".join(columns)
        row = ",".join(["value"] * len(columns) + ["unexpected"])
        with self.assertRaises(ValueError):
            read_catalogue_rows(io.StringIO(header + "\n" + row + "\n"))

    def test_missing_csv_field_is_rejected(self):
        columns = sorted(EXPECTED_COLUMNS)
        header = ",".join(columns)
        row = ",".join(["value"] * (len(columns) - 1))
        with self.assertRaises(ValueError):
            read_catalogue_rows(io.StringIO(header + "\n" + row + "\n"))

    def test_action_family_label_must_match_family_id(self):
        rows = [dict(row) for row in self.rows]
        target = next(row for row in rows if row["action_family_id"] == "F01")
        target["action_family"] = "Source and provenance"
        errors = validate_rows(rows)
        self.assertTrue(any("action_family must match F01 label" in error for error in errors))

    def test_duplicate_action_id_is_rejected(self):
        rows = [dict(row) for row in self.rows]
        rows[-1]["action_id"] = rows[0]["action_id"]
        self.assertTrue(any("unique" in error for error in validate_rows(rows)))

    def test_missing_slot_is_rejected(self):
        errors = validate_rows(self.rows[:-1])
        self.assertTrue(any("expected 1000" in error for error in errors))
        self.assertTrue(any("full project" in error for error in errors))

    def test_swapped_project_ids_are_rejected_even_when_global_sets_match(self):
        rows = [dict(row) for row in self.rows]
        first = rows[0]
        second = next(row for row in rows if row["project_id"] != first["project_id"])
        first["project_id"], second["project_id"] = second["project_id"], first["project_id"]
        errors = validate_rows(rows)
        self.assertTrue(any("action_id does not match row identity" in error for error in errors))

    def test_lifecycle_gate_label_must_match_gate_id(self):
        rows = [dict(row) for row in self.rows]
        target = next(row for row in rows if row["lifecycle_gate_id"] == "G04")
        target["lifecycle_gate"] = "Mandate and scope"
        errors = validate_rows(rows)
        self.assertTrue(any("lifecycle_gate must match G04 label" in error for error in errors))

    def test_unapproved_slot_cannot_be_marked_approved(self):
        rows = [dict(row) for row in self.rows]
        rows[0]["approval_status"] = "APPROVED"
        self.assertTrue(any("NOT_REQUESTED" in error for error in validate_rows(rows)))

    def test_planning_slot_cannot_be_marked_executable(self):
        rows = [dict(row) for row in self.rows]
        rows[0]["execution_authorized"] = "TRUE"
        self.assertTrue(any("FALSE" in error for error in validate_rows(rows)))

    def test_unassigned_roles_must_not_be_invented(self):
        rows = [dict(row) for row in self.rows]
        rows[0]["independent_reviewer"] = "Imagined Reviewer"
        self.assertTrue(any("UNASSIGNED" in error for error in validate_rows(rows)))


if __name__ == "__main__":
    unittest.main()
