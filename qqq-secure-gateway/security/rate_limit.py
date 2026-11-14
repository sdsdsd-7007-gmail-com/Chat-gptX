from collections import defaultdict, deque
from threading import Lock
import time

class InMemoryRateLimiter:
    """Single-process test adapter only; use a shared atomic limiter in production."""
    def __init__(self, max_requests: int = 60, window_seconds: int = 60, clock=time.monotonic):
        if max_requests < 1 or window_seconds < 1:
            raise ValueError("rate-limit settings must be positive")
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self.clock = clock
        self._events = defaultdict(deque)
        self._lock = Lock()

    def is_allowed(self, identity: str) -> bool:
        now = self.clock()
        with self._lock:
            q = self._events[identity]
            while q and q[0] <= now - self.window_seconds:
                q.popleft()
            if len(q) >= self.max_requests:
                return False
            q.append(now)
            return True

    def clear(self):
        with self._lock:
            self._events.clear()
