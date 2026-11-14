import time
from uuid import UUID
from fastapi import FastAPI, Header, HTTPException, Request
from contracts.canonical import build_canonical_request
from security.signature import load_secret, verify_signature
from security.identity import IdentityRegistry, TEST_IDENTITIES
from security.state import InMemoryStateStore
from security.rate_limit import InMemoryRateLimiter

MAX_BODY_BYTES = 1_048_576
FRESHNESS_WINDOW_SECONDS = 300


def create_app(*, testing: bool = False, test_secret: bytes | None = None,
               identities: IdentityRegistry = TEST_IDENTITIES,
               state_store=None, rate_limiter=None, clock=time.time) -> FastAPI:
    secret = load_secret(testing=testing, injected_secret=test_secret)
    store = state_store if state_store is not None else InMemoryStateStore(clock=clock)
    limiter = rate_limiter if rate_limiter is not None else InMemoryRateLimiter()
    app = FastAPI(title="QQQ Secure Gateway", version="1.2.3")
    app.state.test_mode = testing

    @app.post("/api/v1/gateway/dispatch")
    async def dispatch(request: Request,
        x_qqq_identity: str = Header(..., alias="X-QQQ-Identity"),
        x_qqq_signature: str = Header(..., alias="X-QQQ-Signature"),
        x_qqq_timestamp: int = Header(..., alias="X-QQQ-Timestamp"),
        x_qqq_nonce: str = Header(..., alias="X-QQQ-Nonce"),
        x_idempotency_key: UUID = Header(..., alias="X-Idempotency-Key")):
        if not identities.validate(x_qqq_identity, "dispatch:webhook"):
            raise HTTPException(403, "Forbidden identity or scope")
        now = int(clock())
        if abs(now - x_qqq_timestamp) > FRESHNESS_WINDOW_SECONDS:
            raise HTTPException(400, "Timestamp outside accepted window")

        # Enforce the body limit while streaming; do not buffer an unbounded body.
        chunks: list[bytes] = []
        size = 0
        async for chunk in request.stream():
            size += len(chunk)
            if size > MAX_BODY_BYTES:
                raise HTTPException(413, "Payload too large")
            chunks.append(chunk)
        body = b"".join(chunks)

        canonical = build_canonical_request(request.method, request.url.path, x_qqq_identity,
            x_qqq_timestamp, x_qqq_nonce, str(x_idempotency_key), body)
        if not verify_signature(canonical, x_qqq_signature, secret):
            raise HTTPException(401, "Invalid request signature")
        if not limiter.is_allowed(x_qqq_identity):
            raise HTTPException(429, "Rate limit exceeded")

        # Recheck after potentially slow body streaming; an expired request must not
        # reserve a nonce or reach the operation handler.
        now = int(clock())
        if abs(now - x_qqq_timestamp) > FRESHNESS_WINDOW_SECONDS:
            raise HTTPException(409, "Request expired while reading the body")

        # Keep the nonce reserved for the full period in which its signed timestamp is fresh.
        if not store.consume(x_qqq_identity, x_qqq_nonce,
                             x_qqq_timestamp + FRESHNESS_WINDOW_SECONDS):
            raise HTTPException(409, "Nonce already consumed")

        # Idempotency records are isolated by authenticated identity.
        idem_key = f"{x_qqq_identity}:{x_idempotency_key}"
        status, cached = store.claim(idem_key, body)
        if status == "MISMATCH":
            raise HTTPException(409, "Idempotency key reused with different payload")
        if status == "MATCH":
            return {"status": "success", "replayed_idempotent": True, "data": cached}
        if status == "IN_PROGRESS":
            raise HTTPException(409, "Matching operation is already in progress")
        try:
            result = {"processed": True, "accepted_at": int(clock())}
            store.complete(idem_key, body, result)
        except Exception:
            raise HTTPException(503, "Operation could not be completed safely")
        return {"status": "success", "replayed_idempotent": False, "data": result}

    return app
