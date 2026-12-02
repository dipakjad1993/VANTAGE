"""Version-lock CI gate: README == config/settings.py APP_VERSION == frontend/package.json version.

Fails CI if enterprise version drifts - the #1 trust killer in vendor vetting.
"""
import json, re, pathlib, sys

EXPECTED = "2026.4.1"

try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass

root = pathlib.Path(__file__).resolve().parents[1]
readme = (root / "README.md").read_text(encoding="utf-8", errors="ignore")
settings_text = (root / "config/settings.py").read_text(encoding="utf-8", errors="ignore")
frontend_pkg = json.loads((root / "frontend/package.json").read_text(encoding="utf-8"))

m_ver = re.search(r'APP_VERSION\s*:\s*str\s*=\s*"([^"]+)"', settings_text)
settings_ver = m_ver.group(1).strip() if m_ver else ""

m_readme = re.search(r'v(2026\.\d+\.\d+)', readme)
readme_ver = m_readme.group(1) if m_readme else ""
has_badge = f"v{EXPECTED}" in readme
frontend_ver = str(frontend_pkg.get("version", "")).strip()

print(f"[version-lock] expected={EXPECTED}")
print(f"[version-lock] settings APP_VERSION={settings_ver}")
print(f"[version-lock] README badge={has_badge} readme_ver={readme_ver}")
print(f"[version-lock] frontend/package.json version={frontend_ver}")

ok = True
if settings_ver != EXPECTED:
    print(f"FAIL: config/settings.py APP_VERSION expected {EXPECTED} got {settings_ver}")
    ok = False
if not has_badge:
    print(f"FAIL: README must contain v{EXPECTED} badge/header")
    ok = False
if readme_ver and readme_ver != EXPECTED:
    print(f"FAIL: README version expected {EXPECTED} got {readme_ver}")
    ok = False
if frontend_ver != EXPECTED:
    print(f"FAIL: frontend/package.json expected {EXPECTED} got {frontend_ver}")
    ok = False
if not ok:
    print("\n--- README header snippet ---")
    for line in readme.splitlines()[:12]:
        print(line[:200].encode("ascii", errors="replace").decode("ascii"))
    sys.exit(1)

print(f"version-lock OK: all versions = {EXPECTED}")
