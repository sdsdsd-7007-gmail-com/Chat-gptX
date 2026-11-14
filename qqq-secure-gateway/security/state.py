from dataclasses import dataclass
from threading import RLock
from typing import Any, Callable
import hashlib
import time

class ReplayStore:
    def consume(self, identity: str, nonce: str, expires_at: int) -> bool:
        raise NotImplementedError

class IdempotencyStore:
    def claim(self, key: str, body: bytes) -> tuple[str, Any]:
        raise NotImplementedError
    def complete(self, key: str, body: bytes, response: Any) -> None:
        raise NotImplementedError

@dataclass
class _IdemRecord:
    body_hash: str
    state: str
    response: Any = None

class InMemoryStateStore(ReplayStore, IdempotencyStore):
    """Single-process deterministic test adapter only; not safe for multi-worker production."""
    def __init__(self, clock: Callable[[], float] = time.time):
        self._lock = RLock()
        self._clock = clock
        self._nonces: dict[tuple[str, str], int] = {}
        self._idem: dict[str, _IdemRecord] = {}

    def consume(self, identity: str, nonce: str, expires_at: int) -> bool:
        now = int(self._clock())
        with self._lock:
            self._nonces = {k: exp for k, exp in self._nonces.items() if exp >= now}
            key = (identity, nonce)
            if key in self._nonces:
                return False
            self._nonces[key] = expires_at
            return True

    def claim(self, key: str, body: bytes) -> tuple[str, Any]:
        digest = hashlib.sha256(body).hexdigest()
        with self._lock:
            record = self._idem.get(key)
            if record is None:
                self._idem[key] = _IdemRecord(digest, "IN_PROGRESS")
                return "NEW", None
            if record.body_hash != digest:
                return "MISMATCH", None
            if record.state == "COMPLETED":
                return "MATCH", record.response
            return "IN_PROGRESS", None

    def complete(self, key: str, body: bytes, response: Any) -> None:
        digest = hashlib.sha256(body).hexdigest()
        with self._lock:
            record = self._idem.get(key)
            if record is None or record.body_hash != digest or record.state != "IN_PROGRESS":
                raise RuntimeError("Idempotency claim is missing or inconsistent")
            record.state = "COMPLETED"
            record.response = response

    def clear(self):
        with self._lock:
            self._nonces.clear()
            self._idem.clear()
