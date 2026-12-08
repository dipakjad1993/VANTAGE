"""Enterprise UI integrity gate.

Fails CI for claim/implementation drift that a reviewer can spot in five
seconds: synthesized scores, conflicting module counts, browser-side secrets,
popup-blocked exports and below-AA muted text.
"""
import pathlib
import re
import sys

ROOT = pathlib.Path(".")
SRC = ROOT / "frontend" / "src"
CSS = SRC / "index.css"

failures = []


def check_file(path: pathlib.Path, patterns, label):
    if not path.exists():
        failures.append(f"missing file: {path}")
        return
    text = path.read_text(encoding="utf-8", errors="ignore")
    for pattern, message in patterns:
        for match in re.finditer(pattern, text):
            line = text.count("\n", 0, match.start()) + 1
            failures.append(f"{label}:{line} {message}")


for page in (SRC / "pages").glob("*.tsx"):
    check_file(page, [
        (r"authors\?\.length\s*\?\s*Math\.min", "synthesized author score from a count"),
        (r"\b35\b(?!\d)", "hardcoded 35 module count in a page (use APP.coreModules)"),
        (r"window\.open\(", "popup-blocked export (use an anchor download)"),
        (r"type=[\"']password[\"']", "browser-side secret input"),
        (r"placeholder=[\"'](?:SERPrecon|serprecon\.com|CrowdStrike|Competitor Name Blacklist)", "demo placeholder in user-facing form"),
        (r"console\.(debug|log)\(", "developer console output in a page"),
    ], str(page.relative_to(ROOT)))

check_file(SRC / "components" / "AppShell.tsx", [
    (r"<Bell\b", "dead notification control"),
], str((SRC / "components" / "AppShell.tsx").relative_to(ROOT)))

check_file(SRC / "context" / "AppContext.tsx", [
    (r"search_chain:\s*['\"]SerpAPI", "hardcoded fallback chain presented as live"),
], str((SRC / "context" / "AppContext.tsx").relative_to(ROOT)))

if CSS.exists():
    css = CSS.read_text(encoding="utf-8", errors="ignore")
    light = re.search(r"html\[data-theme='light'\].*?--text-muted:\s*#([0-9a-fA-F]{6})", css, re.S)
    if light:
        def luminance(hex_color):
            channels = [int(hex_color[i:i + 2], 16) / 255 for i in (0, 2, 4)]
            linear = [c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4 for c in channels]
            return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]

        fg = luminance(light.group(1))
        bg = luminance("f5f6fa")
        contrast = (max(fg, bg) + 0.05) / (min(fg, bg) + 0.05)
        if contrast < 4.5:
            failures.append(f"index.css light --text-muted contrast {contrast:.2f}:1 below WCAG AA 4.5:1")
    else:
        failures.append("index.css light --text-muted not found")

if failures:
    print("UI INTEGRITY FAIL:")
    print("\n".join(failures))
    sys.exit(1)
print("ui integrity OK: no claim/implementation drift or AA contrast regression found.")
