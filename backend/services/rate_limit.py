"""Lightweight in-process rate limiter.

Deliberately dependency-free and disabled by default so local/CI runs are
unaffected. Enable in production with RATE_LIMIT_ENABLED=true and, ideally,
front the app with Redis-backed limiting at the edge for multi-instance
deployments.
"""
from __future__ import annotations

import os
import time
from collections import defaultdict, deque

_buckets: dict[str, deque[float]] = defaultdict(deque)


def _window() -> int:
    return int(os.environ.get("RATE_LIMIT_WINDOW_SECONDS", "60") or 60)


def _max_requests() -> int:
    return int(os.environ.get("RATE_LIMIT_MAX_REQUESTS", "120") or 120)


def enabled() -> bool:
    return os.environ.get("RATE_LIMIT_ENABLED", "").strip().lower() in {"1", "true", "yes", "on"}


def check(key: str) -> tuple[bool, int]:
    """Return (allowed, retry_after_seconds)."""
    if not enabled():
        return True, 0
    window = _window()
    maximum = _max_requests()
    now = time.monotonic()
    bucket = _buckets[key]
    cutoff = now - window
    while bucket and bucket[0] < cutoff:
        bucket.popleft()
    if len(bucket) >= maximum:
        retry = int(window - (now - bucket[0])) + 1
        return False, max(1, retry)
    bucket.append(now)
    return True, 0
