import json
import time
import uuid
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from fastapi.testclient import TestClient
from app import create_app
from conftest import signed_headers, TEST_SECRET
from security.signature import verify_signature

PATH = "/api/v1/gateway/dispatch"

def test_unknown_identity_rejected(client):
    body = b'{}'
    r = client.post(PATH, content=body, headers=signed_headers(body, identity="ROGUE-UNKNOWN-UNIT"))
    assert r.status_code == 403

def test_read_only_identity_cannot_dispatch(client):
    body = b'{}'
    r = client.post(PATH, content=body, headers=signed_headers(body, identity="READ-ONLY-AUDITOR-01"))
    assert r.status_code == 403

def test_tampered_body_rejected(client):
    original = b'{"status":"nominal"}'
    changed = b'{"status":"compromised"}'
    r = client.post(PATH, content=changed, headers=signed_headers(original))
    assert r.status_code == 401

def test_malformed_non_hex_signature_is_rejected():
    assert verify_signature(b"canonical", "é" * 64, TEST_SECRET) is False
    assert verify_signature(b"canonical", "g" * 64, TEST_SECRET) is False
    assert verify_signature(b"canonical", "a" * 63, TEST_SECRET) is False

def test_stale_timestamp_rejected(client):
    body = b'{}'
    r = client.post(PATH, content=body, headers=signed_headers(body, ts=int(time.time()) - 1000))
    assert r.status_code == 400

def test_oversized_stream_rejected(client):
    body = b"x" * (1_048_577)
    r = client.post(PATH, content=body, headers=signed_headers(body))
    assert r.status_code == 413

def test_same_nonce_rejected_for_new_operation(client):
    body = b'{"x":1}'
    nonce = uuid.uuid4().hex
    h1 = signed_headers(body, nonce=nonce)
    r1 = client.post(PATH, content=body, headers=h1)
    assert r1.status_code == 200
    h2 = signed_headers(body, nonce=nonce)
    r2 = client.post(PATH, content=body, headers=h2)
    assert r2.status_code == 409

def test_nonce_remains_reserved_while_signed_timestamp_is_fresh():
    clock_value = [1000]
    app = create_app(testing=True, test_secret=TEST_SECRET, clock=lambda: clock_value[0])
    body = b'{"clock":"controlled"}'
    headers = signed_headers(body, nonce=uuid.uuid4().hex, ts=1300)
    with TestClient(app) as controlled_client:
        first = controlled_client.post(PATH, content=body, headers=headers)
        assert first.status_code == 200
        clock_value[0] = 1301
        replay = controlled_client.post(PATH, content=body, headers=headers)
        assert replay.status_code == 409

def test_concurrent_nonce_replay_exactly_one_request_succeeds(client):
    body = b'{"concurrent":true}'
    nonce = uuid.uuid4().hex
    barrier = Barrier(2)
    app = client.app

    def send():
        with TestClient(app) as concurrent_client:
            headers = signed_headers(body, nonce=nonce, key=str(uuid.uuid4()))
            barrier.wait(timeout=5)
            return concurrent_client.post(PATH, content=body, headers=headers).status_code

    with ThreadPoolExecutor(max_workers=2) as pool:
        first = pool.submit(send)
        second = pool.submit(send)
        statuses = sorted([first.result(), second.result()])
    assert statuses == [200, 409]

def test_idempotency_records_are_scoped_by_authenticated_identity(client):
    body = b'{"identity_scope":true}'
    key = str(uuid.uuid4())
    first = client.post(PATH, content=body, headers=signed_headers(
        body, identity="SERVICE-GPT-EXT-01", key=key))
    second = client.post(PATH, content=body, headers=signed_headers(
        body, identity="UNIT-ALPHA-01", key=key))
    assert first.status_code == second.status_code == 200
    assert first.json()["replayed_idempotent"] is False
    assert second.json()["replayed_idempotent"] is False

def test_idempotent_retry_returns_cached_result(client):
    body = b'{"x":2}'
    key = str(uuid.uuid4())
    h1 = signed_headers(body, key=key)
    first = client.post(PATH, content=body, headers=h1)
    h2 = signed_headers(body, key=key)
    second = client.post(PATH, content=body, headers=h2)
    assert first.status_code == second.status_code == 200
    assert second.json()["replayed_idempotent"] is True
    assert first.json()["data"] == second.json()["data"]

def test_idempotency_key_body_mismatch_rejected(client):
    key = str(uuid.uuid4())
    first_body = b'{"x":3}'
    second_body = b'{"x":4}'
    first = client.post(PATH, content=first_body, headers=signed_headers(first_body, key=key))
    second = client.post(PATH, content=second_body, headers=signed_headers(second_body, key=key))
    assert first.status_code == 200
    assert second.status_code == 409
