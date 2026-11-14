import hashlib
import re

def build_canonical_request(method: str, path: str, identity: str, timestamp: int,
                            nonce: str, idempotency_key: str, body: bytes) -> bytes:
    if not method or not path.startswith("/") or "?" in path or "#" in path:
        raise ValueError("method and normalized path are required; query is excluded by policy")
    if any("\n" in value or "\r" in value for value in (method, path, identity, nonce, idempotency_key)):
        raise ValueError("canonical fields must not contain line breaks")
    body_hash = hashlib.sha256(body).hexdigest()
    fields = [method.upper(), path, identity, str(timestamp), nonce, idempotency_key, body_hash]
    return "\n".join(fields).encode("utf-8")
