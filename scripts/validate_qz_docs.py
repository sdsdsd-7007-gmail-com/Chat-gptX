#!/usr/bin/env python3
"""Dependency-free structural checks for the QZ research/evidence document pack."""
from __future__ import annotations

import csv
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ERRORS: list[str] = []
EXPECTED_EVIDENCE_IDS = {
    "QZ-ACP-01", "QZ-ACP-02", "QZ-ACP-03",
    "QZ-CVPR-01", "QZ-CVPR-02",
    "QZ-WSA-01", "QZ-WSA-02",
    "QZ-OBS-01", "QZ-GOV-01", "QZ-GOV-02",
}
EXPECTED_OFFLINE_CASE_IDS = {
    *(f"T-ACP-{number:02d}" for number in range(1, 7)),
    *(f"T-CVPR-{number:02d}" for number in range(1, 4)),
    *(f"T-WSA-{number:02d}" for number in range(1, 4)),
}

def require_file(relative: str) -> Path:
    path = ROOT / relative
    if not path.is_file():
        ERRORS.append(f"Missing required file: {relative}")
    return path

def check_markdown(relative: str, required_phrases: tuple[str, ...]) -> None:
    path = require_file(relative)
    if not path.is_file():
        return
    text = path.read_text(encoding="utf-8")
    if not text.strip():
        ERRORS.append(f"Empty Markdown file: {relative}")
    for phrase in required_phrases:
        if phrase not in text:
            ERRORS.append(f"{relative}: missing required content: {phrase}")

def check_csv(relative: str) -> None:
    path = require_file(relative)
    if not path.is_file():
        return
    try:
        with path.open(encoding="utf-8-sig", newline="") as handle:
            rows = list(csv.reader(handle))
        if not rows:
            ERRORS.append(f"{relative}: CSV is empty")
            return
        header = rows[0]
        width = len(header)
        if width == 0 or any(not cell.strip() for cell in header):
            ERRORS.append(f"{relative}: header row is empty or contains blank columns")
        if len(set(header)) != len(header):
            ERRORS.append(f"{relative}: duplicate CSV header names")
        for number, row in enumerate(rows[1:], start=2):
            if len(row) != width:
                ERRORS.append(
                    f"{relative}: row {number} has {len(row)} columns; expected {width}"
                )
        if relative.endswith("V114_1_ACCEPTANCE_EVIDENCE_REGISTER.csv"):
            expected_header = [
                "ID", "Workstream", "Acceptance Evidence", "Status",
                "Owner", "Independent Reviewer", "Last Verified",
            ]
            if header != expected_header:
                ERRORS.append(f"{relative}: evidence register header does not match the approved schema")
            ids = [row[0].strip() for row in rows[1:] if row]
            if any(not value for value in ids):
                ERRORS.append(f"{relative}: evidence register contains a blank ID")
            if len(ids) != len(set(ids)):
                ERRORS.append(f"{relative}: evidence register contains duplicate IDs")
            if set(ids) != EXPECTED_EVIDENCE_IDS:
                missing = sorted(EXPECTED_EVIDENCE_IDS - set(ids))
                unexpected = sorted(set(ids) - EXPECTED_EVIDENCE_IDS)
                ERRORS.append(
                    f"{relative}: evidence IDs differ from approved inventory; "
                    f"missing={missing}, unexpected={unexpected}"
                )
            for number, row in enumerate(rows[1:], start=2):
                if len(row) == width and any(not cell.strip() for cell in row):
                    ERRORS.append(f"{relative}: row {number} contains a blank required field")
    except (OSError, csv.Error) as exc:
        ERRORS.append(f"{relative}: CSV parse error: {exc}")

def check_offline_test_cases(relative: str) -> None:
    path = require_file(relative)
    if not path.is_file():
        return
    text = path.read_text(encoding="utf-8")
    import re

    case_ids = re.findall(r"^\|\s*(T-(?:ACP|CVPR|WSA)-\d{2})\s*\|", text, re.MULTILINE)
    if len(case_ids) != len(set(case_ids)):
        ERRORS.append(f"{relative}: duplicate offline acceptance case IDs")
    if set(case_ids) != EXPECTED_OFFLINE_CASE_IDS:
        missing = sorted(EXPECTED_OFFLINE_CASE_IDS - set(case_ids))
        unexpected = sorted(set(case_ids) - EXPECTED_OFFLINE_CASE_IDS)
        ERRORS.append(
            f"{relative}: offline acceptance IDs differ from approved inventory; "
            f"missing={missing}, unexpected={unexpected}"
        )
    for case_id in case_ids:
        row = next(line for line in text.splitlines() if case_id in line)
        if "NOT RUN" not in row:
            ERRORS.append(f"{relative}: {case_id} must remain explicitly NOT RUN")


def check_svg(relative: str) -> None:
    path = require_file(relative)
    if not path.is_file():
        return
    try:
        root = ET.parse(path).getroot()
        if not root.tag.endswith("svg"):
            ERRORS.append(f"{relative}: root element is not SVG")
    except (OSError, ET.ParseError) as exc:
        ERRORS.append(f"{relative}: SVG/XML parse error: {exc}")

def main() -> int:
    check_markdown(
        "docs/qz-intelligence/V114_1_RESEARCH_EXPANSION_AND_CONTROL_DESIGN.md",
        ("QZ Agent Control Plane", "Cryptographic Visibility", "Workflow Supply-Chain", "PRODUCTION HOLD"),
    )
    check_markdown(
        "docs/qz-intelligence/PHASE0_CURRENT_STATE_AUDIT_2026-11-01.md",
        ("NOT VERIFIED", "PRODUCTION HOLD"),
    )
    check_csv(
        "docs/qz-intelligence/V114_1_ACCEPTANCE_EVIDENCE_REGISTER.csv"
    )
    check_offline_test_cases(
        "docs/qz-intelligence/V114_1_OFFLINE_VALIDATION_AND_METRIC_DICTIONARY.md"
    )
    check_svg("docs/qz-intelligence/V114_1_RESEARCH_WORKSTREAMS.svg")

    if ERRORS:
        print("QZ documentation validation: FAIL")
        for error in ERRORS:
            print(f" - {error}")
        return 1
    print("QZ documentation validation: PASS")
    print("Checked: research design, Phase 0 audit, acceptance/evidence register, architecture SVG")
    print("Offline acceptance cases: 12 unique; all explicitly NOT RUN")
    print("Scope: structural checks only; no runtime, security, integration or production tests.")
    return 0

if __name__ == "__main__":
    sys.exit(main())
