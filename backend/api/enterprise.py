"""Enterprise operations surface.

Adds the three things venue diligence asks for that were missing from the
product UI: live provider probes, an audit-log reader, and a Prometheus-style
metrics endpoint. Everything degrades honestly (unconfigured / unavailable)
instead of inventing a status.

No secrets are ever returned: probes report reachability + latency only.
"""
from __future__ import annotations

import json
import os
from datetime import datetime, timezone

from fastapi import APIRouter, Query
from fastapi.responses import PlainTextResponse

router = APIRouter()

AUDIT_PATH = "data/audit_log.jsonl"

# Public, safe endpoints used only to measure reachability. Keyed providers are
# probed at their public root / docs endpoint; we never send credentials here.
PROBE_URLS: dict[str, str] = {
    "ahrefs": "https://ahrefs.com",
    "moz": "https://moz.com",
    "majestic": "https://majestic.com",
    "serpapi": "https://serpapi.com",
    "openai": "https://api.openai.com/v1/models",
    "anthropic": "https://api.anthropic.com",
    "perplexity": "https://api.perplexity.ai",
    "newsapi": "https://newsapi.org",
    "google_knowledge_graph": "https://kgsearch.googleapis.com",
    "wikipedia": "https://en.wikipedia.org/w/api.php?action=query&meta=siteinfo&format=json",
    "wikidata": "https://www.wikidata.org/w/api.php?action=query&meta=siteinfo&format=json",
}


def _probe(url: str, timeout: float = 3.0) -> dict:
    try:
        import requests  # type: ignore

        started = datetime.now(timezone.utc)
        response = requests.get(url, timeout=timeout, allow_redirects=True, headers={"User-Agent": "VANTAGE-probe/1.0"})
        latency = int((datetime.now(timezone.utc) - started).total_seconds() * 1000)
        return {
            "status": "reachable" if response.status_code < 500 else "error",
            "http_status": response.status_code,
            "latency_ms": latency,
        }
    except Exception as exc:  # noqa: BLE001 - probe must never raise
        return {"status": "unreachable", "detail": str(exc)[:200]}


@router.get("/provider-probes")
def provider_probes(live: int = Query(0, ge=0, le=1)):
    """Provider reachability. `live=1` performs real network probes."""
    from backend.services.providers import provider_status

    status = provider_status()
    out: dict[str, dict] = {}
    for name, info in status.items():
        available = bool(info.get("available"))
        row = {
            "configured": available,
            "requires": info.get("requires"),
            "probe": "skipped" if not available else ("not_requested" if not live else "pending"),
        }
        if live and available:
            row.update(_probe(PROBE_URLS.get(name, "https://example.com")))
        out[name] = row
    return {
        "retrieved_at": datetime.now(timezone.utc).isoformat(),
        "live": bool(live),
        "providers": out,
    }


@router.get("/audit-log")
def audit_log(limit: int = Query(50, ge=1, le=500)):
    """Most recent audit events (newest first). Never fabricates entries."""
    if not os.path.exists(AUDIT_PATH):
        return {"status": "ok", "events": [], "retrieved_at": datetime.now(timezone.utc).isoformat()}
    rows: list[dict] = []
    try:
        with open(AUDIT_PATH, "r", encoding="utf-8", errors="replace") as handle:
            for line in handle:
                line = line.strip()
                if not line:
                    continue
                try:
                    rows.append(json.loads(line))
                except Exception:
                    continue
    except Exception as exc:  # noqa: BLE001
        return {"status": "unavailable", "reason": str(exc)[:200], "events": []}
    rows = rows[-limit:]
    rows.reverse()
    return {"status": "ok", "count": len(rows), "events": rows, "retrieved_at": datetime.now(timezone.utc).isoformat()}


@router.get("/metrics", response_class=PlainTextResponse)
def metrics():
    """Minimal Prometheus text exposition of workspace state."""
    actions = 0
    try:
        if os.path.exists("data/actions.json"):
            with open("data/actions.json", "r", encoding="utf-8", errors="replace") as handle:
                payload = json.load(handle)
            actions = len(payload) if isinstance(payload, list) else 0
    except Exception:
        actions = 0
    audit_events = 0
    try:
        if os.path.exists(AUDIT_PATH):
            with open(AUDIT_PATH, "r", encoding="utf-8", errors="ignore") as handle:
                audit_events = sum(1 for _ in handle)
    except Exception:
        audit_events = 0
    lines = [
        "# HELP vantage_actions_total Persisted actions",
        "# TYPE vantage_actions_total gauge",
        f"vantage_actions_total {actions}",
        "# HELP vantage_audit_events_total Audit log lines",
        "# TYPE vantage_audit_events_total gauge",
        f"vantage_audit_events_total {audit_events}",
        "# HELP vantage_up Service up",
        "# TYPE vantage_up gauge",
        "vantage_up 1",
    ]
    return "\n".join(lines) + "\n"
