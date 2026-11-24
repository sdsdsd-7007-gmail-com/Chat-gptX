#!/usr/bin/env python3
"""Run explicitly discovered QQQ contract test atoms and write CircleCI JUnit XML."""
from __future__ import annotations

import argparse
import subprocess
import sys
import time
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ALLOWED_DIR = (ROOT / "tests/contract").resolve()


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--junit-output",
        default="test-reports/junit.xml",
        help="Repository-relative path for the JUnit XML report.",
    )
    parser.add_argument("atoms", nargs="*", help="Discovered contract-test files.")
    args = parser.parse_args(argv)

    atoms = [item for item in args.atoms if item.strip()]
    if not atoms:
        print("No QQQ contract test atoms were supplied.", file=sys.stderr)
        return 2

    report_path = (ROOT / args.junit_output).resolve()
    if not report_path.is_relative_to(ROOT):
        print("JUnit output must remain inside the repository.", file=sys.stderr)
        return 2

    records: list[tuple[str, int, float, str]] = []
    for atom in atoms:
        path = (ROOT / atom).resolve()
        if not path.is_relative_to(ALLOWED_DIR) or not path.is_file() or not path.name.startswith("test_"):
            print(f"Rejected test atom path: {atom}", file=sys.stderr)
            return 2

        started = time.perf_counter()
        result = subprocess.run(
            [sys.executable, str(path)],
            cwd=ROOT,
            check=False,
            capture_output=True,
            text=True,
        )
        duration = time.perf_counter() - started
        output = (result.stdout or "") + (result.stderr or "")
        records.append((atom, result.returncode, duration, output))
        print(output, end="" if output.endswith("\n") or not output else "\n")
        if result.returncode:
            print(f"FAIL {atom} (exit {result.returncode})", file=sys.stderr)

    report_path.parent.mkdir(parents=True, exist_ok=True)
    failures = sum(1 for _, code, _, _ in records if code != 0)
    total_time = sum(duration for _, _, duration, _ in records)
    suite = ET.Element("testsuite", {
        "name": "qqq-contracts",
        "tests": str(len(records)),
        "failures": str(failures),
        "errors": "0",
        "skipped": "0",
        "time": f"{total_time:.6f}",
    })
    for atom, code, duration, output in records:
        case = ET.SubElement(suite, "testcase", {
            "classname": "qqq.contracts",
            "name": atom,
            "file": atom,
            "time": f"{duration:.6f}",
        })
        if code:
            failure = ET.SubElement(case, "failure", {
                "message": f"Test atom exited with status {code}",
                "type": "AssertionFailure",
            })
            failure.text = output[-12000:]

    ET.ElementTree(suite).write(
        report_path,
        encoding="utf-8",
        xml_declaration=True,
    )
    print(f"QQQ contract suite: {len(records) - failures}/{len(records)} passed")
    return 1 if failures else 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
