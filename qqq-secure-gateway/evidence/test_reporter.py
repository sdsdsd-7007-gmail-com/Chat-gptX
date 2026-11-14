import json
from evidence.reporter import generate_audit_bundle, verify_bundle, canonical_json
import pytest

def test_bundle_digest_verifies(tmp_path):
    output = tmp_path / "e.json"
    report = generate_audit_bundle("1.2.3", "a" * 40, [{"name": "test_a", "status": "PASSED"}], str(output))
    assert report["state"] == "PASSED_PENDING_VERIFICATION"
    assert verify_bundle(report)
    saved_report = json.loads(output.read_text(encoding="utf-8"))
    assert saved_report == report
    assert verify_bundle(saved_report)
    report["state"] = "APPROVED"
    assert not verify_bundle(report)

def test_unknown_status_rejected(tmp_path):
    with pytest.raises(ValueError):
        generate_audit_bundle("1.2.3", "a" * 40, [{"name": "x", "status": "UNKNOWN"}], str(tmp_path / "e.json"))

def test_canonical_json_rejects_non_string_object_keys():
    with pytest.raises(TypeError, match="must be a string"):
        canonical_json({"outer": {1: "invalid"}})

def test_canonical_json_rejects_non_finite_numbers():
    with pytest.raises(ValueError):
        canonical_json({"not_finite": float("nan")})
