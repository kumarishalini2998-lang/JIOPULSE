"""Bounded, per-process abuse backstop for mutation routes.

Not a distributed quota: enforce shared/edge limits in multi-worker deployments.
Keys are server-authenticated user IDs or transport peers, never forwarded headers.
"""
from collections import OrderedDict, deque
from threading import Lock
from time import monotonic

from fastapi import HTTPException

MAX_KEYS = 4096
_history: OrderedDict[tuple[str, str], deque[float]] = OrderedDict()
_lock = Lock()


def throttle(action: str, identity: str, *, limit: int, window: int = 60) -> None:
    key = (action, identity)
    now = monotonic()
    with _lock:
        history = _history.get(key)
        if history is None:
            if len(_history) >= MAX_KEYS:
                # Eviction bounds memory; evicted identities may get a fresh quota.
                _history.popitem(last=False)
            history = deque()
            _history[key] = history
        _history.move_to_end(key)
        while history and history[0] <= now - window:
            history.popleft()
        if len(history) >= limit:
            retry = max(1, int(window - (now - history[0]) + 0.999))
            raise HTTPException(status_code=429, detail="Too many requests", headers={"Retry-After": str(retry)})
        history.append(now)
