"""Negative and positive contract tests for the QQQ candidate catalogue."""
from __future__ import annotations

import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

from validate_qqq_action_catalogue import load_rows, validate_rows  # noqa: E402


class CatalogueValidationTests(unittest.TestCase):
    def setUp(self) -> None:
        self.rows = [row.copy() for row in load_rows()]

    def test_current_catalogue_passes(self) -> None:
        validate_rows(self.rows)

    def test_duplicate_action_id_is_rejected(self) -> None:
        self.rows[1]["action_id"] = self.rows[0]["action_id"]
        with self.assertRaisesRegex(ValueError, "not unique"):
            validate_rows(self.rows)

    def test_unapproved_default_access_mode_is_rejected(self) -> None:
        self.rows[0]["default_access_mode"] = "WRITE_ACCESS"
        with self.assertRaisesRegex(ValueError, "unsupported default_access_mode"):
            validate_rows(self.rows)

    def test_unrestricted_permission_language_is_rejected(self) -> None:
        self.rows[0]["permission_candidate"] = "full access"
        with self.assertRaisesRegex(ValueError, "broad or unrestricted"):
            validate_rows(self.rows)

    def test_full_permissions_language_is_rejected(self) -> None:
        for phrase in ("full permissions", "full_permissions", "all-permissions", "superuser", "all privileges", "all_privileges"):
            with self.subTest(phrase=phrase):
                rows = [row.copy() for row in self.rows]
                rows[0]["permission_candidate"] = phrase
                with self.assertRaisesRegex(ValueError, "broad or unrestricted"):
                    validate_rows(rows)

    def test_changed_proposal_cannot_be_marked_approved(self) -> None:
        self.rows[0]["approval_status"] = "AUTHORIZED"
        with self.assertRaisesRegex(ValueError, "must not imply approval"):
            validate_rows(self.rows)

    def test_catalogue_cannot_claim_execution(self) -> None:
        self.rows[0]["execution_status"] = "EXECUTED"
        with self.assertRaisesRegex(ValueError, "must not be presented as executed"):
            validate_rows(self.rows)

    def test_lifecycle_stage_must_match_portfolio(self) -> None:
        row_a = next(row for row in self.rows if row["portfolio_id"] == "QQQ-PORT-A")
        row_g = next(row for row in self.rows if row["portfolio_id"] == "QQQ-PORT-G")
        row_a["lifecycle_stage"], row_g["lifecycle_stage"] = (
            row_g["lifecycle_stage"],
            row_a["lifecycle_stage"],
        )
        with self.assertRaisesRegex(ValueError, "requires lifecycle STRATEGIC_FRAMING"):
            validate_rows(self.rows)

    def test_country_scope_rule_must_match_row_type(self) -> None:
        domain_row = next(row for row in self.rows if row["domain_id"] == "STR-01")
        domain_row["country_scope_rule"] = (
            "Global design template; country adoption requires local governance and legal review."
        )
        with self.assertRaisesRegex(ValueError, "requires country-scope rule"):
            validate_rows(self.rows)

    def test_core_country_scope_rule_must_match_exact_contract(self) -> None:
        core_row = next(row for row in self.rows if row["domain_id"].startswith("CORE-"))
        core_row["country_scope_rule"] = "Global design template; bypass local governance."
        with self.assertRaisesRegex(ValueError, "CORE rows require exact country-scope rule"):
            validate_rows(self.rows)

    def test_country_portfolio_must_use_country_workstream(self) -> None:
        country_row = next(row for row in self.rows if row["portfolio_id"] == "QQQ-PORT-J")
        country_row["canonical_workstream"] = "QQQ-ACT-04"
        with self.assertRaisesRegex(ValueError, "invalid subproject/workstream route"):
            validate_rows(self.rows)

    def test_every_portfolio_has_expected_candidate_count(self) -> None:
        self.rows.pop()
        with self.assertRaisesRegex(ValueError, "expected exactly 1,000"):
            validate_rows(self.rows)

    def test_noncanonical_subproject_is_rejected(self) -> None:
        self.rows[0]["subproject_view"] = "QQQ-SP-UNKNOWN"
        with self.assertRaisesRegex(ValueError, "invalid subproject/workstream route"):
            validate_rows(self.rows)


if __name__ == "__main__":
    unittest.main()
