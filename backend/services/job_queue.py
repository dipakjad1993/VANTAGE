from __future__ import annotations

"""Durable queue adapter for analysis jobs.

The local backend keeps the existing single-process behavior. Set
JOB_QUEUE_BACKEND=redis to enqueue work for a separate worker process.
"""

import json
import os
from typing import Any


QUEUE_KEY = "vantage:analysis:queue"
JOB_PREFIX = "vantage:analysis:job:"
CANCEL_PREFIX = "vantage:analysis:cancel:"


def backend() -> str:
    return os.environ.get("JOB_QUEUE_BACKEND", "memory").strip().lower()


def _redis():
    import redis

    return redis.Redis.from_url(
        os.environ.get("REDIS_URL", "redis://localhost:6379/0"),
        decode_responses=True,
    )


def enqueue_analysis(job_id: str, brand_id: int) -> bool:
    if backend() != "redis":
        return False
    client = _redis()
    client.set(f"{JOB_PREFIX}{job_id}", json.dumps({
        "job_id": job_id,
        "brand_id": brand_id,
        "status": "queued",
    }))
    client.rpush(QUEUE_KEY, json.dumps({"job_id": job_id, "brand_id": brand_id}))
    return True


def claim_next(timeout: int = 5) -> dict[str, Any] | None:
    if backend() != "redis":
        return None
    item = _redis().blpop(QUEUE_KEY, timeout=timeout)
    if not item:
        return None
    return json.loads(item[1])


def set_job(job_id: str, payload: dict[str, Any]) -> None:
    if backend() != "redis":
        return
    _redis().set(f"{JOB_PREFIX}{job_id}", json.dumps(payload))


def get_job(job_id: str) -> dict[str, Any] | None:
    if backend() != "redis":
        return None
    raw = _redis().get(f"{JOB_PREFIX}{job_id}")
    return json.loads(raw) if raw else None


def cancel_brand(brand_id: int) -> None:
    if backend() == "redis":
        _redis().set(f"{CANCEL_PREFIX}{brand_id}", "1")


def is_cancelled(brand_id: int) -> bool:
    if backend() != "redis":
        return False
    return bool(_redis().get(f"{CANCEL_PREFIX}{brand_id}"))


def clear_cancellation(brand_id: int) -> None:
    if backend() == "redis":
        _redis().delete(f"{CANCEL_PREFIX}{brand_id}")
