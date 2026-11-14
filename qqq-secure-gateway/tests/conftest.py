import json, time, uuid
import pytest
from fastapi.testclient import TestClient
from app import create_app
from contracts.canonical import build_canonical_request
from security.signature import generate_signature

TEST_SECRET = b"test-only-secret-material-at-least-32-bytes"

@pytest.fixture
def client():
    app = create_app(testing=True, test_secret=TEST_SECRET)
    with TestClient(app) as c:
        yield c

def signed_headers(body: bytes, *, identity="SERVICE-GPT-EXT-01", nonce=None, key=None, ts=None):
    path = "/api/v1/gateway/dispatch"
    nonce = nonce or uuid.uuid4().hex
    key = key or str(uuid.uuid4())
    ts = int(time.time()) if ts is None else ts
    canonical = build_canonical_request("POST", path, identity, ts, nonce, key, body)
    return {
        "X-QQQ-Identity": identity,
        "X-QQQ-Signature": generate_signature(canonical, TEST_SECRET),
        "X-QQQ-Timestamp": str(ts),
        "X-QQQ-Nonce": nonce,
        "X-Idempotency-Key": key,
        "Content-Type": "application/json",
    }
