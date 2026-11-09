from __future__ import annotations

import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

from validate_omega_artifacts import (  # noqa: E402
    DELETE_OPTION,
    _contains_unsafe_backup_mirror_command,
    _is_backup_scan_candidate,
)


class BackupSafetyGateTests(unittest.TestCase):
    def test_detects_direct_unsafe_sync(self) -> None:
        command = "aws s3 sync /source s3://destination " + DELETE_OPTION
        self.assertTrue(_contains_unsafe_backup_mirror_command(command))

    def test_detects_profile_before_service_command_with_quoted_value(self) -> None:
        command = "aws --profile 'nightly profile' s3 sync /source s3://destination " + DELETE_OPTION
        self.assertTrue(_contains_unsafe_backup_mirror_command(command))

    def test_detects_global_options_and_quoted_semicolon_value(self) -> None:
        command = (
            "aws --query 'items[?name==a;b]' --region us-east-1 "
            "s3 sync /source s3://destination " + DELETE_OPTION
        )
        self.assertTrue(_contains_unsafe_backup_mirror_command(command))

    def test_detects_environment_prefix_and_boolean_global_option(self) -> None:
        command = "AWS_PROFILE=nightly aws --debug s3 sync /source s3://destination " + DELETE_OPTION
        self.assertTrue(_contains_unsafe_backup_mirror_command(command))

    def test_does_not_reject_safe_sync(self) -> None:
        self.assertFalse(_contains_unsafe_backup_mirror_command("aws s3 sync /source s3://destination"))

    def test_does_not_treat_non_sync_command_as_unsafe_mirror(self) -> None:
        command = "aws s3 cp /source/file s3://destination/file " + DELETE_OPTION
        self.assertFalse(_contains_unsafe_backup_mirror_command(command))

    def test_markdown_is_not_an_executable_scan_candidate(self) -> None:
        self.assertFalse(_is_backup_scan_candidate(Path("docs/runbook.md")))

    def test_test_directories_remain_in_scan_scope(self) -> None:
        self.assertTrue(_is_backup_scan_candidate(Path("tests/fixtures/backup.sh")))
        self.assertTrue(_is_backup_scan_candidate(Path("scripts/tests/runner.py")))
        self.assertTrue(_is_backup_scan_candidate(Path("test/deploy.yaml")))

    def test_non_markdown_documents_remain_in_scan_scope(self) -> None:
        self.assertTrue(_is_backup_scan_candidate(Path("docs/backup.yml")))
        self.assertTrue(_is_backup_scan_candidate(Path("docs/tooling.py")))

    def test_extensionless_executable_is_included(self) -> None:
        self.assertTrue(_is_backup_scan_candidate(Path("bin/backup-runner"), "100755"))


if __name__ == "__main__":
    unittest.main()
