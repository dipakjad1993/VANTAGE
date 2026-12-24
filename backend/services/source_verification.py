from __future__ import annotations

"""Fetch and verify a public source page without trusting URL labels."""

import hashlib
from datetime import datetime, timezone
from typing import Any

import httpx

from backend.services.network import safe_get


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


async def verify_source(
    client: httpx.AsyncClient,
    url: str,
    brand_name: str,
    brand_domain: str,
) -> dict[str, Any]:
    try:
        response = await safe_get(client, url)
        response.raise_for_status()
        text = response.text or ""
        normalized = text.lower()
        brand = brand_name.lower().strip()
        domain = brand_domain.lower().strip()
        brand_hit = bool(brand and brand in normalized)
        domain_hit = bool(domain and domain in response.url.host.lower())
        return {
            "verification_status": "verified" if brand_hit or domain_hit else "not_brand_relevant",
            "verified": bool(brand_hit or domain_hit),
            "http_status": response.status_code,
            "final_url": str(response.url),
            "content_hash": hashlib.sha256(text.encode("utf-8", errors="replace")).hexdigest(),
            "retrieved_at": _now(),
            "brand_mention": brand_hit,
            "brand_domain": domain_hit,
            "method": "safe_public_fetch+brand_term_check",
        }
    except Exception as exc:  # noqa: BLE001
        return {
            "verification_status": "unavailable",
            "verified": False,
            "retrieved_at": _now(),
            "reason": str(exc)[:300],
            "method": "safe_public_fetch+brand_term_check",
        }
