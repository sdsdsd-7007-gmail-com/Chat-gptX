"""Positive/negative structure tests for the QQQ agent identity crosswalk."""
from __future__ import annotations

import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

from validate_qqq_agent_identity_matrix import load_rows, validate_rows  # noqa: E402


class AgentIdentityMatrixTests(unittest.TestCase):
    def setUp(self) -> None:
        self.rows = [row.copy() for row in load_rows()]

    def test_current_matrix_passes(self) -> None:
        validate_rows(self.rows)

    def test_missing_tenet_is_rejected(self) -> None:
        self.rows.pop()
        with self.assertRaisesRegex(ValueError, "exactly 10"):
            validate_rows(self.rows)

    def test_duplicate_tenet_id_is_rejected(self) -> None:
        self.rows[1]["tenet_id"] = self.rows[0]["tenet_id"]
        with self.assertRaisesRegex(ValueError, "ordered exactly"):
            validate_rows(self.rows)

    def test_duplicate_tenet_title_with_distinct_ids_is_rejected(self) -> None:
        self.rows[1]["official_tenet_title"] = self.rows[0]["official_tenet_title"]
        with self.assertRaisesRegex(ValueError, "expected official tenet title"):
            validate_rows(self.rows)

    def test_duplicate_control_id_is_rejected(self) -> None:
        self.rows[1]["qqq_control_id"] = self.rows[0]["qqq_control_id"]
        with self.assertRaisesRegex(ValueError, "qqq_control_id values must be unique"):
            validate_rows(self.rows)

    def test_duplicate_positive_test_is_rejected(self) -> None:
        self.rows[1]["positive_test_id"] = self.rows[0]["positive_test_id"]
        with self.assertRaisesRegex(ValueError, "positive_test_id values must be unique"):
            validate_rows(self.rows)

    def test_runtime_pass_cannot_be_claimed_by_matrix(self) -> None:
        self.rows[0]["execution_state"] = "PASS"
        with self.assertRaisesRegex(ValueError, "PROPOSED_NOT_RUN"):
            validate_rows(self.rows)

    def test_approval_cannot_be_implied(self) -> None:
        self.rows[0]["approval_status"] = "AUTHORIZED"
        with self.assertRaisesRegex(ValueError, "cannot imply approval"):
            validate_rows(self.rows)

    def test_owner_cannot_be_invented(self) -> None:
        self.rows[0]["owner_status"] = "ASSIGNED"
        with self.assertRaisesRegex(ValueError, "owner must remain UNASSIGNED"):
            validate_rows(self.rows)


if __name__ == "__main__":
    unittest.main()
