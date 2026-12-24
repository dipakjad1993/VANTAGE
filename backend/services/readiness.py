from __future__ import annotations

"""Explicit liveness/readiness checks."""

import os
from typing import Any

from sqlalchemy import text

from backend.core.database import engine
from config.settings import settings


def database_check() -> dict[str, Any]:
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
        return {"status": "ok"}
    except Exception as exc:  # noqa: BLE001
        return {"status": "error", "detail": str(exc)[:300]}


def redis_check() -> dict[str, Any]:
    if os.environ.get("JOB_QUEUE_BACKEND", "memory").lower() != "redis":
        return {"status": "not_required"}
    try:
        import redis

        client = redis.Redis.from_url(settings.REDIS_URL)
        client.ping()
        return {"status": "ok"}
    except Exception as exc:  # noqa: BLE001
        return {"status": "error", "detail": str(exc)[:300]}


def storage_check() -> dict[str, Any]:
    data_dir = os.path.abspath("data")
    try:
        os.makedirs(data_dir, exist_ok=True)
        writable = os.access(data_dir, os.W_OK)
        return {"status": "ok" if writable else "error", "detail": None if writable else "data directory is not writable"}
    except Exception as exc:  # noqa: BLE001
        return {"status": "error", "detail": str(exc)[:300]}


def readiness_report() -> dict[str, Any]:
    checks = {
        "database": database_check(),
        "redis": redis_check(),
        "storage": storage_check(),
    }
    ready = all(check["status"] in {"ok", "not_required"} for check in checks.values())
    return {"status": "ready" if ready else "not_ready", "checks": checks}
