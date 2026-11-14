import hashlib
import hmac
import json
import math
from datetime import datetime, timezone
from pathlib import Path
import xml.etree.ElementTree as ET
import rfc8785

ALLOWED = {"PASSED", "FAILED", "SKIPPED", "ERROR"}

def _validate_json_value(value, path="$"):
    if isinstance(value, dict):
        for key, child in value.items():
            if not isinstance(key, str):
                raise TypeError(f"JSON object key at {path} must be a string")
            _validate_json_value(child, f"{path}.{key}")
    elif isinstance(value, list):
        for index, child in enumerate(value):
            _validate_json_value(child, f"{path}[{index}]")
    elif value is None or isinstance(value, (str, bool, int)):
        return
    elif isinstance(value, float):
        if not math.isfinite(value):
            raise ValueError(f"Non-finite number at {path}")
    else:
        raise TypeError(f"Unsupported JSON value at {path}: {type(value).__name__}")

def canonical_json(data: dict) -> bytes:
    _validate_json_value(data)
    # RFC 8785 JCS returns canonical UTF-8 bytes and rejects unsupported JSON values.
    return rfc8785.dumps(data)

def results_from_junit(xml_path: str) -> list[dict]:
    root = ET.parse(xml_path).getroot()
    cases = root.findall(".//testcase")
    out = []
    for case in cases:
        status = "PASSED"
        if case.find("failure") is not None:
            status = "FAILED"
        elif case.find("error") is not None:
            status = "ERROR"
        elif case.find("skipped") is not None:
            status = "SKIPPED"
        out.append({"name": f'{case.get("classname","")}.{case.get("name","")}', "status": status})
    return out

def generate_audit_bundle(suite_version: str, code_commit: str, results: list[dict], output_path="gateway_security_evidence.json"):
    if not code_commit or len(code_commit) not in (40, 64) or any(c not in "0123456789abcdefABCDEF" for c in code_commit):
        raise ValueError("A full verified Git commit hash is required")
    if not suite_version or not results:
        raise ValueError("Suite version and actual test results are required")
    for result in results:
        if result.get("status") not in ALLOWED or not result.get("name"):
            raise ValueError("Every result requires a name and an allowed status")
    failed = sum(r["status"] in {"FAILED", "ERROR"} for r in results)
    skipped = sum(r["status"] == "SKIPPED" for r in results)
    state = "FAILED" if failed else ("INCOMPLETE" if skipped else "PASSED_PENDING_VERIFICATION")
    report = {
        "suite_id": "QQQ-SECURE-GATEWAY-TEST-SUITE",
        "version": suite_version, "target_gateway": "1.2.3",
        "code_commit": code_commit.lower(),
        "executed_at_utc": datetime.now(timezone.utc).isoformat(),
        "test_count": len(results), "failed_count": failed, "skipped_count": skipped,
        "state": state, "auto_approve": False, "results": results,
    }
    report["bundle_sha256"] = hashlib.sha256(canonical_json(report)).hexdigest()
    Path(output_path).write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    return report

def verify_bundle(report: dict) -> bool:
    supplied = report.get("bundle_sha256")
    if not isinstance(supplied, str) or len(supplied) != 64 or any(c not in "0123456789abcdef" for c in supplied):
        return False
    unsigned = {k: v for k, v in report.items() if k != "bundle_sha256"}
    try:
        expected = hashlib.sha256(canonical_json(unsigned)).hexdigest()
    except (TypeError, ValueError):
        return False
    return hmac.compare_digest(expected, supplied)
