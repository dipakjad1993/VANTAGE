"""Meta contract gate: backend identity must match the frontend fallback.

Prevents the classic "42 vs 35 vs 7" drift between config/settings.py and
frontend/src/config/app.ts. Run in CI after both source trees are present.
"""
from __future__ import annotations

import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
settings_text = (ROOT / "config" / "settings.py").read_text(encoding="utf-8", errors="ignore")
app_text = (ROOT / "frontend" / "src" / "config" / "app.ts").read_text(encoding="utf-8", errors="ignore")

failures: list[str] = []


def int_in(text: str, name: str) -> int | None:
    match = re.search(rf"{name}\s*=\s*(\d+)", text)
    return int(match.group(1)) if match else None


def backend_version(text: str) -> str | None:
    match = re.search(r'APP_VERSION\s*:\s*str\s*=\s*"([^"]+)"', text)
    return match.group(1) if match else None


def frontend_field(text: str, name: str):
    match = re.search(rf"{name}:\s*'([^']+)'", text) or re.search(rf"{name}:\s*(\d+)", text)
    return match.group(1) if match else None


backend = {
    "core": int_in(settings_text, "CORE_MODULES"),
    "extended": int_in(settings_text, "EXTENDED_MODULES"),
    "sections": int_in(settings_text, "ENTERPRISE_SECTIONS"),
    "routers": int_in(settings_text, "ROUTER_COUNT"),
    "version": backend_version(settings_text),
}
if backend["sections"] is None and backend["core"] is not None and backend["extended"] is not None:
    backend["sections"] = backend["core"] + backend["extended"]
frontend = {
    "core": frontend_field(app_text, "coreModules"),
    "extended": frontend_field(app_text, "extendedModules"),
    "sections": frontend_field(app_text, "sections"),
    "routers": frontend_field(app_text, "routers"),
    "version": frontend_field(app_text, "version"),
}

for key in ("core", "extended", "sections", "routers", "version"):
    b = str(backend[key]) if backend[key] is not None else None
    f = str(frontend[key]) if frontend[key] is not None else None
    if b is None or f is None:
        failures.append(f"could not parse {key} (backend={b}, frontend={f})")
    elif b != f:
        failures.append(f"{key} drift: backend={b} frontend={f}")

if backend["sections"] and backend["core"] is not None and backend["extended"] is not None:
    if backend["sections"] != backend["core"] + backend["extended"]:
        failures.append("ENTERPRISE_SECTIONS must equal CORE_MODULES + EXTENDED_MODULES")

if failures:
    print("META CONTRACT FAIL:")
    print("\n".join(failures))
    sys.exit(1)
print(f"meta contract OK: {backend}")
