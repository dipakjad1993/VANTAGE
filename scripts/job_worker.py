from __future__ import annotations

"""Redis worker for durable VANTAGE analysis jobs."""

import logging
import asyncio
from datetime import datetime, timezone

from backend.core.database import SessionLocal, init_db
from backend.api.analysis import run_full_analysis
from backend.services.job_queue import claim_next, set_job, is_cancelled


logger = logging.getLogger("vantage.job-worker")


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def main() -> None:
    logging.basicConfig(level=logging.INFO)
    init_db()
    while True:
        item = claim_next(timeout=5)
        if not item:
            continue
        job_id = str(item["job_id"])
        brand_id = int(item["brand_id"])
        set_job(job_id, {
            "job_id": job_id,
            "brand_id": brand_id,
            "status": "running",
            "started_at": _now(),
        })
        db = SessionLocal()
        try:
            results = asyncio.run(run_full_analysis(
                brand_id,
                db,
                job_id=job_id,
                cancel_check=lambda: is_cancelled(brand_id),
            ))
            status = "cancelled" if results.get("status") == "cancelled" else "completed"
            set_job(job_id, {
                "job_id": job_id,
                "brand_id": brand_id,
                "status": status,
                "completed_at": _now(),
                "overall_score": (results.get("summary") or {}).get("overall_score"),
            })
        except Exception as exc:  # noqa: BLE001
            logger.exception("analysis job failed: %s", job_id)
            set_job(job_id, {
                "job_id": job_id,
                "brand_id": brand_id,
                "status": "failed",
                "completed_at": _now(),
                "error": str(exc)[:500],
            })
        finally:
            db.close()


if __name__ == "__main__":
    main()
