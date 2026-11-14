import hashlib
import hmac
import os
import re

_HEX_SHA256_RE = re.compile(r"^[0-9a-fA-F]{64}$", re.ASCII)

def load_secret(*, testing: bool = False, injected_secret: bytes | None = None) -> bytes:
    if testing and injected_secret:
        secret = injected_secret
    else:
        raw = os.getenv("QQQ_GATEWAY_SECRET")
        if not raw:
            raise RuntimeError("QQQ_GATEWAY_SECRET must be injected by a secret manager")
        secret = raw.encode("utf-8")
    if len(secret) < 32:
        raise RuntimeError("Gateway HMAC secret must be at least 32 bytes")
    return secret

def generate_signature(canonical_data: bytes, secret: bytes) -> str:
    return hmac.new(secret, canonical_data, hashlib.sha256).hexdigest()

def verify_signature(canonical_data: bytes, provided_signature: str, secret: bytes) -> bool:
    if not isinstance(provided_signature, str) or not _HEX_SHA256_RE.fullmatch(provided_signature):
        return False
    expected = generate_signature(canonical_data, secret)
    return hmac.compare_digest(expected, provided_signature.lower())
