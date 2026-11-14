import asyncio
import json
import time
import uuid
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from fastapi.testclient import TestClient
from app import create_app, MAX_BODY_BYTES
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

def test_oversized_stream_rejected_without_reading_after_limit():
    body = b"x" * (MAX_BODY_BYTES + 1)
    app = create_app(testing=True, test_secret=TEST_SECRET)
    request_headers = signed_headers(body)
    scope = {
        "type": "http",
        "asgi": {"version": "3.0", "spec_version": "2.3"},
        "http_version": "1.1",
        "method": "POST",
        "scheme": "http",
        "path": PATH,
        "raw_path": PATH.encode("ascii"),
        "query_string": b"",
        "root_path": "",
        "headers": [(key.lower().encode("latin-1"), value.encode("latin-1"))
                    for key, value in request_headers.items()],
        "client": ("127.0.0.1", 12345),
        "server": ("testserver", 80),
    }
    receive_count = 0
    sent = []

    async def receive():
        nonlocal receive_count
        receive_count += 1
        if receive_count == 1:
            return {"type": "http.request", "body": b"x" * MAX_BODY_BYTES, "more_body": True}
        if receive_count == 2:
            return {"type": "http.request", "body": b"x", "more_body": True}
        raise AssertionError("application requested another body chunk after exceeding the limit")

    async def send(message):
        sent.append(message)

    asyncio.run(app(scope, receive, send))
    response_start = next(message for message in sent if message["type"] == "http.response.start")
    assert response_start["status"] == 413
    assert receive_count == 2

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

def test_timestamp_expiring_during_body_read_is_rejected_before_nonce_consumption():
    clock_value = [1000]
    app = create_app(testing=True, test_secret=TEST_SECRET, clock=lambda: clock_value[0])
    body = b'{"slow":"body"}'
    nonce = uuid.uuid4().hex
    headers = signed_headers(body, nonce=nonce, ts=700)
    def body_chunks():
        yield body
        # The first timestamp check occurs before streaming at t=1000.
        # Advance after the body chunk, before the stream is fully consumed.
        clock_value[0] = 1001
    with TestClient(app) as controlled_client:
        response = controlled_client.post(PATH, content=body_chunks(), headers=headers)
    assert response.status_code == 409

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
    first = client.post(PATH, content=body, headers=signed_headers(body, identity="SERVICE-GPT-EXT-01", key=key))
    second = client.post(PATH, content=body, headers=signed_headers(body, identity="UNIT-ALPHA-01", key=key))
    assert first.status_code == second.status_code == 200
    assert first.json()["replayed_idempotent"] is False
    assert second.json()["replayed_idempotent"] is False

def test_idempotent_retry_returns_cached_result(client):
    body = b'{"x":2}'
    key = str(uuid.uuid4())
    first = client.post(PATH, content=body, headers=signed_headers(body, key=key))
    second = client.post(PATH, content=body, headers=signed_headers(body, key=key))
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
