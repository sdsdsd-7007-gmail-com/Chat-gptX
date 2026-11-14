import json, time, uuid
from conftest import signed_headers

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

def test_stale_timestamp_rejected(client):
    body = b'{}'
    r = client.post(PATH, content=body, headers=signed_headers(body, ts=int(time.time())-1000))
    assert r.status_code == 400

def test_same_nonce_rejected_for_new_operation(client):
    body = b'{"x":1}'
    nonce = uuid.uuid4().hex
    h1 = signed_headers(body, nonce=nonce)
    r1 = client.post(PATH, content=body, headers=h1)
    assert r1.status_code == 200
    # Different idempotency key makes this a new operation; reuse nonce is forbidden.
    h2 = signed_headers(body, nonce=nonce)
    r2 = client.post(PATH, content=body, headers=h2)
    assert r2.status_code == 409

def test_idempotent_retry_returns_cached_result(client):
    body = b'{"x":2}'
    key = str(uuid.uuid4())
    h1 = signed_headers(body, key=key)
    first = client.post(PATH, content=body, headers=h1)
    h2 = signed_headers(body, key=key)  # fresh nonce, same body and key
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
