import time
from collections import defaultdict, deque
from threading import Lock
from typing import Deque, Dict

from fastapi import HTTPException, Request, status

from app.core.config import get_settings

_LOCK = Lock()
_BUCKETS: Dict[str, Deque[float]] = defaultdict(deque)


def reset_rate_limiter() -> None:
    """Clear in-memory rate-limit counters (primarily for test isolation)."""
    with _LOCK:
        _BUCKETS.clear()


def _client_identifier(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        first_ip = forwarded.split(",")[0].strip()
        if first_ip:
            return first_ip
    if request.client and request.client.host:
        return request.client.host
    return "unknown"


def rate_limit_guard(scope: str, max_per_minute: int):
    """FastAPI dependency enforcing a sliding 60-second request limit per IP & scope."""

    def _check_limit(request: Request) -> None:
        settings = get_settings()
        if not settings.rate_limit_enabled:
            return
        if settings.app_env.lower() == "test" and request.headers.get("x-enforce-rate-limit") != "1":
            return

        now = time.monotonic()
        cutoff = now - 60.0
        key = f"{scope}:{_client_identifier(request)}"

        with _LOCK:
            window = _BUCKETS[key]
            while window and window[0] < cutoff:
                window.popleft()
            if len(window) >= max_per_minute:
                retry_after = max(1, int(60 - (now - window[0])))
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="Too many requests. Please wait briefly before retrying.",
                    headers={"Retry-After": str(retry_after)},
                )
            window.append(now)

    return _check_limit
