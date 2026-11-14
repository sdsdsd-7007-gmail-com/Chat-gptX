import hashlib, json
from datetime import datetime, timezone
from pathlib import Path
import xml.etree.ElementTree as ET

ALLOWED = {"PASSED", "FAILED", "SKIPPED", "ERROR"}

def canonical_json(data: dict) -> bytes:
    return json.dumps(data, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode("utf-8")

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
        "version": suite_version, "target_gateway": "1.2.2",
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
    unsigned = {k: v for k, v in report.items() if k != "bundle_sha256"}
    return isinstance(supplied, str) and hashlib.sha256(canonical_json(unsigned)).hexdigest() == supplied
