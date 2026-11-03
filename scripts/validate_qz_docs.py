#!/usr/bin/env python3
"""Dependency-free structural checks for the QZ research/evidence document pack."""
from __future__ import annotations

import csv
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ERRORS: list[str] = []
EXPECTED_EVIDENCE_REGISTER_HEADER = [
    "ID", "Workstream", "Acceptance Evidence", "Status", "Owner", "Independent Reviewer", "Last Verified"
]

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
            rows = list(csv.reader(handle, strict=True))
        if not rows:
            ERRORS.append(f"{relative}: CSV is empty")
            return
        if rows[0] != EXPECTED_EVIDENCE_REGISTER_HEADER:
            ERRORS.append(
                f"{relative}: expected evidence-register header {EXPECTED_EVIDENCE_REGISTER_HEADER!r}; got {rows[0]!r}"
            )
            return
        if len(rows) < 2:
            ERRORS.append(f"{relative}: evidence register must contain at least one data row")
            return
        width = len(rows[0])
        if width == 0:
            ERRORS.append(f"{relative}: header row is empty")
        for number, row in enumerate(rows[1:], start=2):
            if len(row) != width:
                ERRORS.append(
                    f"{relative}: row {number} has {len(row)} columns; expected {width}"
                )
    except (OSError, csv.Error) as exc:
        ERRORS.append(f"{relative}: CSV parse error: {exc}")

def check_svg(relative: str) -> None:
    path = require_file(relative)
    if not path.is_file():
        return
    try:
        root = ET.parse(path).getroot()
        if root.tag != "{http://www.w3.org/2000/svg}svg":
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
    check_svg("docs/qz-intelligence/V114_1_RESEARCH_WORKSTREAMS.svg")

    if ERRORS:
        print("QZ documentation validation: FAIL")
        for error in ERRORS:
            print(f" - {error}")
        return 1
    print("QZ documentation validation: PASS")
    print("Checked: research design, Phase 0 audit, acceptance/evidence register, architecture SVG")
    print("Scope: structural checks only; no runtime, security, integration or production tests.")
    return 0

if __name__ == "__main__":
    sys.exit(main())
