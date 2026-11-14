from evidence.reporter import generate_audit_bundle, verify_bundle
import pytest

def test_bundle_digest_verifies(tmp_path):
    report = generate_audit_bundle("1.2.2", "a"*40, [{"name":"test_a","status":"PASSED"}], str(tmp_path/"e.json"))
    assert report["state"] == "PASSED_PENDING_VERIFICATION"
    assert verify_bundle(report)
    report["state"] = "APPROVED"
    assert not verify_bundle(report)

def test_unknown_status_rejected(tmp_path):
    with pytest.raises(ValueError):
        generate_audit_bundle("1.2.2", "a"*40, [{"name":"x","status":"UNKNOWN"}], str(tmp_path/"e.json"))
