"""Action Center persistence.

Small JSON-backed task queue so recommendations have owners, due dates and
status that survive a reload. No fabricated tasks: seeded only from real module
findings, or created explicitly by a user.
"""
from __future__ import annotations

import json
import os
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException, Response

from backend.api.auth import audit

router = APIRouter()

_PATH = "data/actions.json"


def _load() -> list[dict]:
    if not os.path.exists(_PATH):
        return []
    try:
        with open(_PATH, "r", encoding="utf-8", errors="replace") as f:
            rows = json.load(f)
        return rows if isinstance(rows, list) else []
    except Exception:
        return []


def _save(rows: list[dict]) -> None:
    os.makedirs(os.path.dirname(_PATH), exist_ok=True)
    tmp = f"{_PATH}.tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(rows, f, indent=2, ensure_ascii=True)
    os.replace(tmp, _PATH)


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


@router.get("/{brand_id}")
def list_actions(brand_id: int):
    rows = [r for r in _load() if int(r.get("brand_id", 0) or 0) == brand_id]
    rows.sort(key=lambda r: str(r.get("created_at") or ""), reverse=True)
    return {"status": "ok", "actions": rows}


@router.post("/{brand_id}")
def create_action(brand_id: int, payload: dict):
    title = str((payload or {}).get("title") or "").strip()
    if not title:
        raise HTTPException(status_code=400, detail="title is required")
    row = {
        "id": uuid.uuid4().hex[:12],
        "brand_id": brand_id,
        "title": title[:300],
        "module": str((payload or {}).get("module") or "")[:120],
        "priority": str((payload or {}).get("priority") or "P1").upper()[:4],
        "owner": str((payload or {}).get("owner") or "")[:120],
        "due": str((payload or {}).get("due") or "")[:32],
        "status": str((payload or {}).get("status") or "open")[:24],
        "evidence": str((payload or {}).get("evidence") or "")[:500],
        "created_at": _now(),
        "updated_at": _now(),
    }
    if row["priority"] not in {"P0", "P1", "P2"}:
        row["priority"] = "P1"
    if row["status"] not in {"open", "in-progress", "blocked", "waiting", "done"}:
        row["status"] = "open"
    rows = _load()
    rows.append(row)
    _save(rows)
    audit("action.created", {"brand_id": brand_id, "action_id": row["id"], "priority": row["priority"]})
    return {"status": "ok", "action": row}


@router.get("/{brand_id}/export")
def export_actions(brand_id: int, format: str = "jira"):
    rows = [r for r in _load() if int(r.get("brand_id", 0) or 0) == brand_id]
    fmt = (format or "jira").lower()
    if fmt not in {"jira", "asana", "slack"}:
        raise HTTPException(status_code=400, detail="format must be jira, asana or slack")
    if fmt == "slack":
        open_rows = [r for r in rows if r.get("status") != "done"]
        lines = [f"VANTAGE action digest - {len(open_rows)} open item(s)"]
        for row in open_rows[:25]:
            owner = f" @{row['owner']}" if row.get("owner") else ""
            due = f" due {row['due']}" if row.get("due") else ""
            lines.append(f"- [{row.get('priority', 'P1')}] {row.get('title', '')}{owner}{due}")
        return Response("\n".join(lines), media_type="text/plain; charset=utf-8")
    if fmt == "jira":
        header = ["Summary", "Issue Type", "Priority", "Assignee", "Due Date", "Description"]
        lines = [",".join(header)]
        for row in rows:
            priority = {"P0": "Highest", "P1": "High", "P2": "Medium"}.get(row.get("priority"), "Medium")
            lines.append(",".join(_csv([
                row.get("title", ""), "Task", priority, row.get("owner", ""),
                row.get("due", ""), f"Module: {row.get('module', '')}. {row.get('evidence', '')}",
            ])))
        return Response("\n".join(lines), media_type="text/csv; charset=utf-8")
    header = ["Name", "Notes", "Assignee", "Due Date", "Completion Status"]
    lines = [",".join(header)]
    for row in rows:
        status = "Completed" if row.get("status") == "done" else "Incomplete"
        lines.append(",".join(_csv([
            row.get("title", ""), f"Module: {row.get('module', '')}. {row.get('evidence', '')}",
            row.get("owner", ""), row.get("due", ""), status,
        ])))
    return Response("\n".join(lines), media_type="text/csv; charset=utf-8")


def _csv(values: list) -> list[str]:
    return [f'"{str(v).replace(chr(34), chr(34) * 2)}"' for v in values]


@router.patch("/{brand_id}/{action_id}")
def update_action(brand_id: int, action_id: str, payload: dict):
    rows = _load()
    for row in rows:
        if row.get("id") == action_id and int(row.get("brand_id", 0) or 0) == brand_id:
            for key in ("title", "module", "priority", "owner", "due", "status", "evidence"):
                if key in (payload or {}):
                    value = str((payload or {}).get(key) or "")
                    if key == "priority":
                        value = value.upper()
                        if value not in {"P0", "P1", "P2"}:
                            continue
                    if key == "status" and value not in {"open", "in-progress", "blocked", "waiting", "done"}:
                        continue
                    row[key] = value[:500] if key != "status" else value[:24]
            row["updated_at"] = _now()
            _save(rows)
            audit("action.updated", {"brand_id": brand_id, "action_id": action_id, "fields": list((payload or {}).keys())})
            return {"status": "ok", "action": row}
    raise HTTPException(status_code=404, detail="Action not found")


@router.delete("/{brand_id}/{action_id}")
def delete_action(brand_id: int, action_id: str):
    rows = _load()
    kept = [r for r in rows if not (r.get("id") == action_id and int(r.get("brand_id", 0) or 0) == brand_id)]
    if len(kept) == len(rows):
        raise HTTPException(status_code=404, detail="Action not found")
    _save(kept)
    audit("action.deleted", {"brand_id": brand_id, "action_id": action_id})
    return {"status": "ok", "deleted": action_id}
