"""Browser-to-server speed measurement endpoints (not an ISP line-rate test)."""
import os
import time
from collections import OrderedDict, deque
from threading import Lock

from fastapi import APIRouter, HTTPException, Query, Request
from fastapi.responses import JSONResponse, Response, StreamingResponse

router = APIRouter()
NO_CACHE = {"Cache-Control": "no-store, no-cache, must-revalidate", "X-Content-Type-Options": "nosniff"}
MAX_UPLOAD_BYTES = 8_000_000
# Bound unauthenticated transfer traffic per client; these endpoints are intentionally
# public because the browser runs a speed test before the user signs in.
TRANSFER_BUDGET_BYTES = 32_000_000
TRANSFER_WINDOW_SECONDS = 60
# Reserve a whole upload before consuming the stream so a rejected request does
# not reset an in-flight connection while Vite is still forwarding its body.
_transfer_history: OrderedDict[str, deque[tuple[float, int]]] = OrderedDict()
MAX_TRANSFER_CLIENTS = 4096
MAX_CACHE_BUSTER_LENGTH = 128
PING_LIMIT = 120
_ping_history: OrderedDict[str, deque[float]] = OrderedDict()
_transfer_lock = Lock()


def _reserve_transfer(request: Request, size: int) -> None:
    # Do not trust client-supplied X-Forwarded-For; deployments should enforce
    # additional limits at the trusted reverse proxy.
    client = request.client.host if request.client else "unknown"
    now = time.monotonic()
    with _transfer_lock:
        history = _transfer_history.get(client)
        if history is None:
            if len(_transfer_history) >= MAX_TRANSFER_CLIENTS:
                _transfer_history.popitem(last=False)
            history = deque()
            _transfer_history[client] = history
        _transfer_history.move_to_end(client)
        while history and history[0][0] <= now - TRANSFER_WINDOW_SECONDS:
            history.popleft()
        if sum(amount for _, amount in history) + size > TRANSFER_BUDGET_BYTES:
            retry = max(1, int(history[0][0] + TRANSFER_WINDOW_SECONDS - now) + 1) if history else TRANSFER_WINDOW_SECONDS
            raise HTTPException(status_code=429, detail="Transfer budget exceeded; retry later",
                                headers={"Retry-After": str(retry)})
        history.append((now, size))


@router.get("/api/net/ping")
def ping(request: Request, t: str | None = Query(None, max_length=MAX_CACHE_BUSTER_LENGTH,
                                                description="Cache-busting token")):
    client = request.client.host if request.client else "unknown"
    now = time.monotonic()
    with _transfer_lock:
        history = _ping_history.get(client)
        if history is None:
            if len(_ping_history) >= MAX_TRANSFER_CLIENTS:
                _ping_history.popitem(last=False)
            history = deque()
            _ping_history[client] = history
        _ping_history.move_to_end(client)
        while history and history[0] <= now - TRANSFER_WINDOW_SECONDS:
            history.popleft()
        if len(history) >= PING_LIMIT:
            retry = max(1, int(history[0] + TRANSFER_WINDOW_SECONDS - now) + 1)
            raise HTTPException(status_code=429, detail="Probe rate exceeded", headers={"Retry-After": str(retry)})
        history.append(now)
    return Response(content="pong", media_type="text/plain", headers=NO_CACHE)


@router.get("/api/net/download")
def download(request: Request, bytes: int = Query(2_000_000, ge=1_000, le=8_000_000),
             t: str | None = Query(None, max_length=MAX_CACHE_BUSTER_LENGTH, description="Cache-busting token")):
    """Generate incompressible bytes in bounded chunks, without building the whole body."""
    _reserve_transfer(request, bytes)

    def chunks():
        remaining = bytes
        while remaining:
            size = min(64 * 1024, remaining)
            yield os.urandom(size)
            remaining -= size

    return StreamingResponse(
        chunks(), media_type="application/octet-stream",
        headers={**NO_CACHE, "Content-Length": str(bytes), "Content-Encoding": "identity"},
    )


@router.post("/api/net/upload")
async def upload(request: Request, t: str | None = Query(None, max_length=MAX_CACHE_BUSTER_LENGTH, description="Cache-busting token")):
    """Count received bytes without buffering the entire upload; reject oversized requests."""
    length = request.headers.get("content-length")
    if length is not None:
        try:
            declared_length = int(length)
            if declared_length < 0:
                raise ValueError("negative length")
            if declared_length > MAX_UPLOAD_BYTES:
                raise HTTPException(status_code=413, detail="Upload exceeds 8 MB limit")
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid Content-Length")
    # Reserve once for a declared body. If over budget, still drain its bounded
    # stream before responding, so the proxy can finish forwarding the request.
    # Undeclared/chunked bodies reserve each actual chunk instead.
    received = 0
    rejection = None
    if length is not None:
        try:
            _reserve_transfer(request, declared_length)
        except HTTPException as exc:
            rejection = exc
    async for chunk in request.stream():
        received += len(chunk)
        if received > MAX_UPLOAD_BYTES:
            raise HTTPException(status_code=413, detail="Upload exceeds 8 MB limit")
        if length is not None and received > declared_length:
            raise HTTPException(status_code=400, detail="Upload exceeds declared Content-Length")
        if length is None and chunk and rejection is None:
            try:
                _reserve_transfer(request, len(chunk))
            except HTTPException as exc:
                rejection = exc
    if rejection is not None:
        raise rejection
    if length is not None and received != declared_length:
        raise HTTPException(status_code=400, detail="Incomplete upload")
    return JSONResponse(content={"received": received, "status": "ok"}, headers=NO_CACHE)
