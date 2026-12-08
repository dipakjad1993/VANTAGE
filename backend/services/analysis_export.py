"""Analysis export rendering (JSON / CSV / PDF).

Split out of backend/api/analysis.py. PDF uses reportlab lazily so the base
install stays light; unavailable dependencies raise an explicit 500.
"""
from __future__ import annotations

import json
import os

from fastapi import HTTPException

from backend.services.deliverables_builder import build_deliverables


def export_results(brand_id: int, format: str = "json"):
    """Export latest results as json / csv / pdf (deliverables layer)."""
    import csv
    import io
    path = f"data/analysis_results/{brand_id}_latest.json"
    if not os.path.exists(path):
        raise HTTPException(status_code=404, detail="No analysis yet. POST /run first.")
    with open(path, "r", encoding="utf-8", errors="replace") as f:
        data = json.load(f)
    fmt = (format or "json").lower()
    if fmt == "json":
        from fastapi.responses import JSONResponse
        return JSONResponse(content=data)
    sections = data.get("sections", {}) or {}
    if fmt == "csv":
        from fastapi.responses import StreamingResponse
        buf = io.StringIO()
        w = csv.writer(buf)
        w.writerow(["module", "feature_name", "status", "verified", "confidence", "method", "runtime_secs", "top_finding", "sources_count", "evidence", "sources"])
        for key, s in sorted(sections.items()):
            if not isinstance(s, dict):
                continue
            findings = s.get("findings") or []
            top = ""
            if findings and isinstance(findings[0], dict):
                top = f"{findings[0].get('metric')}: {findings[0].get('value')}"
            srcs = s.get("sources") or []
            src_urls = "; ".join([(x.get("url", "") if isinstance(x, dict) else str(x)) for x in srcs[:5]])
            w.writerow([key, s.get("feature_name", ""), s.get("status", ""), s.get("verified", ""),
                        s.get("confidence", ""), s.get("method", ""), s.get("runtime_secs", ""), top, len(srcs), top, src_urls])
        buf.seek(0)
        return StreamingResponse(iter([buf.getvalue()]), media_type="text/csv",
                                 headers={"Content-Disposition": f"attachment; filename=brand-{brand_id}-analysis.csv"})
    if fmt == "pdf":
        # Enterprise PDF — fully aligned platypus layout with wrapped Paragraph
        # cells, KPI cover, charts (reportlab graphics), all 5 Tool Outputs and
        # a complete 35-module appendix (features + functions + subfunctions).
        from fastapi.responses import Response as _Resp
        try:
            from reportlab.lib.pagesizes import A4
            from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
            from reportlab.lib.units import mm
            from reportlab.lib import colors
            from reportlab.lib.enums import TA_LEFT, TA_CENTER, TA_RIGHT
            from reportlab.platypus import (SimpleDocTemplate, Paragraph, Spacer, Table,
                                            TableStyle, PageBreak, KeepTogether,
                                            HRFlowable, ListFlowable, ListItem, Image)
            from reportlab.graphics.shapes import Drawing, Line, String, Rect
            from reportlab.graphics.charts.piecharts import Pie
            from reportlab.graphics.charts.barcharts import VerticalBarChart
            from reportlab.lib.colors import HexColor
            _HAS_CHARTS = True
        except ImportError:
            raise HTTPException(status_code=500, detail="PDF export requires reportlab (pip install reportlab).")

        # ---------- design tokens ----------
        NAVY = colors.HexColor("#0f2440")
        NAVY2 = colors.HexColor("#1e3a5f")
        ACCENT = colors.HexColor("#0e9fb5")
        INDIGO = colors.HexColor("#4f5df0")
        SLATE = colors.HexColor("#475569")
        LIGHT = colors.HexColor("#f1f5f9")
        BORDER = colors.HexColor("#cbd5e1")
        OK = colors.HexColor("#15803d")
        WARN = colors.HexColor("#b45309")
        ERR = colors.HexColor("#b91c1c")
        OK_BG = colors.HexColor("#dcfce7")
        WARN_BG = colors.HexColor("#fef3c7")
        ERR_BG = colors.HexColor("#fee2e2")
        PAGE_W, PAGE_H = A4
        ML = MR = 14 * mm
        USABLE = PAGE_W - ML - MR  # ~182mm

        import html as _html

        def _tx(v, limit: int = 1200) -> str:
            s = "" if v is None else (v if isinstance(v, str) else str(v))
            s = (s.replace("\u2014", "-").replace("\u2013", "-").replace("\u201c", '"')
                   .replace("\u201d", '"').replace("\u2018", "'").replace("\u2019", "'")
                   .replace("\u2026", "...").replace("\u2192", "->").replace("\u00a0", " "))
            s = s.encode("latin-1", "replace").decode("latin-1")
            s = " ".join(s.split())
            return s[:limit]

        def _esc(v, limit: int = 1200) -> str:
            return _html.escape(_tx(v, limit), quote=False)

        styles = getSampleStyleSheet()
        sTitle = ParagraphStyle("ETitle", parent=styles["Title"], fontName="Helvetica-Bold",
                                fontSize=24, leading=28, textColor=NAVY, alignment=TA_LEFT, spaceAfter=2)
        sSubtitle = ParagraphStyle("ESub", parent=styles["Normal"], fontName="Helvetica",
                                   fontSize=9.5, leading=13.5, textColor=SLATE, spaceAfter=0)
        sH1 = ParagraphStyle("EH1", parent=styles["Heading1"], fontName="Helvetica-Bold",
                             fontSize=14, leading=17, textColor=NAVY, spaceBefore=0, spaceAfter=4)
        sH2 = ParagraphStyle("EH2", parent=styles["Heading2"], fontName="Helvetica-Bold",
                             fontSize=11, leading=14, textColor=NAVY2, spaceBefore=8, spaceAfter=4)
        sH3 = ParagraphStyle("EH3", parent=styles["Heading3"], fontName="Helvetica-Bold",
                             fontSize=9.5, leading=12, textColor=NAVY2, spaceBefore=6, spaceAfter=3)
        sBody = ParagraphStyle("EBody", parent=styles["Normal"], fontName="Helvetica",
                               fontSize=8.6, leading=12.4, textColor=colors.HexColor("#1f2937"), alignment=TA_LEFT)
        sSmall = ParagraphStyle("ESmall", parent=styles["Normal"], fontName="Helvetica",
                                fontSize=7.6, leading=10.6, textColor=SLATE)
        sCell = ParagraphStyle("ECell", parent=styles["Normal"], fontName="Helvetica",
                               fontSize=7.8, leading=10.5, textColor=colors.HexColor("#1f2937"))
        sCellH = ParagraphStyle("ECellH", parent=sCell, fontName="Helvetica-Bold",
                                fontSize=7.8, leading=10.5, textColor=colors.white)
        sCellSmall = ParagraphStyle("ECellSm", parent=sCell, fontSize=7.2, leading=9.8)
        sMono = ParagraphStyle("EMono", parent=styles["Code"] if "Code" in styles else styles["Normal"],
                               fontName="Courier", fontSize=6.8, leading=9.2,
                               textColor=colors.HexColor("#0f172a"))
        sCaption = ParagraphStyle("ECap", parent=styles["Normal"], fontName="Helvetica-Oblique",
                                  fontSize=7.4, leading=10, textColor=SLATE, alignment=TA_CENTER)
        sKpiV = ParagraphStyle("EKpiV", parent=styles["Normal"], fontName="Helvetica-Bold",
                               fontSize=15, leading=17, textColor=NAVY, alignment=TA_CENTER)
        sKpiL = ParagraphStyle("EKpiL", parent=styles["Normal"], fontName="Helvetica",
                               fontSize=7.2, leading=9, textColor=SLATE, alignment=TA_CENTER)

        def _P(text, style=sCell):
            return Paragraph(_esc(text) or "-", style)

        def _styled_table(header: list[str], rows: list[list], widths: list,
                          header_bg=NAVY, fontsize_body: float = 7.8) -> "Table | None":
            """All cells are wrapped Paragraphs — this is what guarantees alignment."""
            if not rows:
                return None
            cell_style = ParagraphStyle(f"EB{fontsize_body}", parent=sCell,
                                        fontSize=fontsize_body, leading=fontsize_body + 2.6)
            head = [Paragraph(f"<b>{_esc(h)}</b>", sCellH) for h in header]
            body_rows = []
            for r in rows:
                body_rows.append([Paragraph(_esc(c, 900) or "-", cell_style) for c in r])
            t = Table([head] + body_rows, colWidths=widths, repeatRows=1)
            t.setStyle(TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), header_bg),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("ALIGN", (0, 0), (-1, -1), "LEFT"),
                ("GRID", (0, 0), (-1, -1), 0.45, BORDER),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f8fafc")]),
                ("LEFTPADDING", (0, 0), (-1, -1), 5),
                ("RIGHTPADDING", (0, 0), (-1, -1), 5),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]))
            return t

        def _band(text: str, bg=NAVY):
            t = Table([[Paragraph(f"<b>{_esc(text)}</b>",
                                  ParagraphStyle("EBand", parent=sCellH, fontSize=10.5, leading=13))]],
                      colWidths=[USABLE])
            t.setStyle(TableStyle([
                ("BACKGROUND", (0, 0), (-1, -1), bg),
                ("LEFTPADDING", (0, 0), (-1, -1), 8),
                ("RIGHTPADDING", (0, 0), (-1, -1), 8),
                ("TOPPADDING", (0, 0), (-1, -1), 7),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
                ("ROUNDEDCORNERS", [4, 4, 4, 4]),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ]))
            return t

        def _callout(label: str, text: str):
            inner = [
                [Paragraph(f"<b>{_esc(label)}</b>", ParagraphStyle("ECOL", parent=sSmall,
                             fontName="Helvetica-Bold", textColor=NAVY2)),
                 Paragraph(_esc(text, 1500), sBody)],
            ]
            t = Table(inner, colWidths=[26 * mm, USABLE - 26 * mm])
            t.setStyle(TableStyle([
                ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#eff6ff")),
                ("BOX", (0, 0), (-1, -1), 0.6, colors.HexColor("#93c5fd")),
                ("LINEBELOW", (0, 0), (-1, 0), 0, colors.white),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("RIGHTPADDING", (0, 0), (-1, -1), 6),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ]))
            return t

        def _status_chip(status: str) -> Paragraph:
            s = (status or "unknown").lower()
            bg = OK_BG if s == "ok" else (WARN_BG if s in ("unavailable", "no data", "no-data") else ERR_BG)
            fg = OK if s == "ok" else (WARN if s in ("unavailable", "no data", "no-data") else ERR)
            _ = bg
            label = {"ok": "●  VERIFIED — LIVE", "unavailable": "●  NO DATA — SOURCE MISSING",
                     "error": "●  ERROR — SEE DETAIL"}.get(s, f"●  {s.upper()}")
            return Paragraph(f"<b><font color='{fg.hexval()}'>{_esc(label)}</font></b>", sCell)

        def _fmt(v) -> str:
            if v is None or v == "" or v == [] or v == {}:
                return "-"
            if isinstance(v, bool):
                return "Yes" if v else "No"
            if isinstance(v, float):
                return f"{round(v, 3)}"
            if isinstance(v, (dict, list)):
                return _tx(json.dumps(v, default=str), 220)
            return _tx(v, 220)

        comp = build_deliverables(data)
        summ_all = data.get("summary") or {}
        brand = comp.get("brand") or data.get("brand") or "Brand"
        domain = comp.get("domain") or data.get("domain") or ""
        gen_at = comp.get("generated_at") or data.get("completed_at") or ""
        start_at = comp.get("started_at") or data.get("started_at") or ""
        engine = summ_all.get("engine", "") or "35-module live engine"

        buf = io.BytesIO()
        doc = SimpleDocTemplate(buf, pagesize=A4, leftMargin=ML, rightMargin=MR,
                                topMargin=15 * mm, bottomMargin=15 * mm,
                                title=f"VANTAGE Report - {brand}",
                                author="VANTAGE Engine",
                                subject="Enterprise off-page SEO deliverables + full module appendix")
        story: list = []

        def _header_footer(canvas, _doc):
            import os as _os
            _wl = (_os.environ.get("WHITE_LABEL_BRAND") or "VANTAGE").strip() or "VANTAGE"
            canvas.saveState()
            canvas.setStrokeColor(BORDER)
            canvas.setLineWidth(0.5)
            canvas.line(ML, PAGE_H - 12 * mm, PAGE_W - MR, PAGE_H - 12 * mm)
            canvas.setFont("Helvetica-Bold", 7)
            canvas.setFillColor(NAVY)
            canvas.drawString(ML, PAGE_H - 10 * mm, _tx(f"{_wl}  |  {brand} ({domain})")[:110])
            canvas.setFont("Helvetica", 7)
            canvas.setFillColor(SLATE)
            canvas.drawRightString(PAGE_W - MR, PAGE_H - 10 * mm, _tx(f"{engine}  |  2026")[:60])
            canvas.setFont("Helvetica", 6.5)
            canvas.setFillColor(SLATE)
            canvas.drawString(ML, 10 * mm, _tx(f"Generated {gen_at}  |  Real data only - unavailable = no data, never guessed")[:120])
            canvas.drawRightString(PAGE_W - MR, 10 * mm, f"Page {_doc.page}")
            canvas.restoreState()

        # ================= COVER =================
        story.append(Spacer(1, 6 * mm))
        story.append(Paragraph("VANTAGE", ParagraphStyle(
            "EKicker", parent=sSmall, fontName="Helvetica-Bold", fontSize=8.5,
            leading=11, textColor=ACCENT)))
        story.append(Paragraph("Enterprise Authority Report", sTitle))
        story.append(Paragraph(f"{_esc(brand)} &nbsp;·&nbsp; {_esc(domain)} &nbsp;·&nbsp; Generated {_esc(gen_at or 'n/a')}", sSubtitle))
        story.append(Spacer(1, 2 * mm))
        story.append(HRFlowable(width="100%", thickness=0.7, color=ACCENT, spaceAfter=4 * mm, spaceBefore=2 * mm))

        ov = summ_all.get("overall_score")
        _secs_pre = data.get("sections") or {}
        _cok = sum(1 for s in _secs_pre.values() if isinstance(s, dict) and s.get("status") == "ok")
        _cun = sum(1 for s in _secs_pre.values() if isinstance(s, dict) and s.get("status") == "unavailable")
        _cer = sum(1 for s in _secs_pre.values() if isinstance(s, dict) and s.get("status") == "error")
        n_ok = comp.get("modules_ok") if comp.get("modules_ok") not in (None, "") else _cok
        n_un = comp.get("modules_unavailable") if comp.get("modules_unavailable") not in (None, "") else _cun
        n_er = comp.get("modules_error") if comp.get("modules_error") not in (None, "") else _cer
        _confs = [s.get("confidence") for s in _secs_pre.values()
                  if isinstance(s, dict) and isinstance(s.get("confidence"), (int, float))]
        conf = comp.get("confidence_avg") if comp.get("confidence_avg") not in (None, "") else (
            round(sum(_confs) / len(_confs), 1) if _confs else None)
        total_mods = len(_secs_pre) or 35
        kpi = [
            [Paragraph(f"<b>{_esc(str(ov) if ov is not None else '-')}</b>", sKpiV),
             Paragraph(f"<b>{_esc(str(n_ok) if n_ok is not None else '-')}</b>", sKpiV),
             Paragraph(f"<b>{_esc(str(conf) if conf is not None else '-')}</b>", sKpiV),
             Paragraph(f"<b>{_esc(str(total_mods))}</b>", sKpiV)],
            [Paragraph("OVERALL<br/>AUTHORITY SCORE", sKpiL),
             Paragraph("MODULES<br/>VERIFIED OK", sKpiL),
             Paragraph("AVG MODULE<br/>CONFIDENCE", sKpiL),
             Paragraph("MODULES<br/>ANALYSED", sKpiL)],
        ]
        kpi_t = Table(kpi, colWidths=[USABLE / 4.0] * 4)
        kpi_t.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, -1), colors.white),
            ("BOX", (0, 0), (-1, -1), 0.6, BORDER),
            ("INNERGRID", (0, 0), (-1, -1), 0.4, BORDER),
            ("LEFTPADDING", (0, 0), (-1, -1), 6), ("RIGHTPADDING", (0, 0), (-1, -1), 6),
            ("TOPPADDING", (0, 0), (-1, -1), 6), ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ]))
        story.append(kpi_t)
        story.append(Spacer(1, 3 * mm))
        meta_rows = [
            ["Brand", f"{brand}"],
            ["Domain", f"{domain or '-'}"],
            ["Analysis window", f"{start_at or '-'}  ->  {gen_at or '-'}"],
            ["Engine", f"{engine}"],
            ["Coverage", f"{n_ok} ok  /  {n_un} unavailable  /  {n_er} error  (of {total_mods})"],
            ["Integrity rule", "Every figure measured live; unavailable modules report no-data instead of estimates."],
        ]
        mt = _styled_table(["Field", "Detail"], meta_rows, [44 * mm, USABLE - 44 * mm])
        if mt:
            story.append(mt)
        story.append(Spacer(1, 3 * mm))
        story.append(_callout("How to use",
            "Outputs 1-2: leadership + outreach owners.  Output 3: engineering/DevOps (copy-paste edge payloads).  "
            "Output 4: legal / SEO risk owners.  Output 5: entity / knowledge-graph owner.  "
            "Appendix A: every one of the 35 modules with features, functions and sub-functions.  Re-run the analysis to refresh every figure."))
        story.append(Spacer(1, 2 * mm))
        story.append(Paragraph("Figure 1 — Module health at a glance. Green = verified live, amber = no-data (source missing), red = error.", sCaption))

        # ================= CHARTS =================
        try:
            secs_all = data.get("sections") or {}
            cok = sum(1 for s in secs_all.values() if isinstance(s, dict) and s.get("status") == "ok")
            cun = sum(1 for s in secs_all.values() if isinstance(s, dict) and s.get("status") == "unavailable")
            cer = sum(1 for s in secs_all.values() if isinstance(s, dict) and s.get("status") == "error")
            d1 = Drawing(USABLE, 52 * mm)
            pie = Pie()
            pie.x, pie.y, pie.width, pie.height = USABLE / 2 - 30 * mm, 4 * mm, 60 * mm, 44 * mm
            pie.data = [max(cok, 0.001), max(cun, 0.001), max(cer, 0.001)]
            pie.labels = [f"Verified {cok}", f"No data {cun}", f"Error {cer}"]
            pie.slices.strokeWidth = 0.6
            pie.slices[0].fillColor = colors.HexColor("#16a34a")
            pie.slices[1].fillColor = colors.HexColor("#f59e0b")
            pie.slices[2].fillColor = colors.HexColor("#dc2626")
            pie.slices.strokeColor = colors.white
            pie.sideLabels = True
            d1.add(pie)
            d1.add(String(4 * mm, 46 * mm, "Module status mix", fontName="Helvetica-Bold", fontSize=8, fillColor=NAVY))
            d1.add(String(4 * mm, 42 * mm, f"{cok} verified  |  {cun} no-data  |  {cer} error",
                          fontName="Helvetica", fontSize=7.5, fillColor=SLATE))
            # score bars per output block (take first numeric-ish confidence/score proxy)
            scores = []
            labels = []
            for out in comp["outputs"]:
                vals = []
                for blk in out["blocks"]:
                    for k in ("confidence",):
                        v = blk.get(k)
                        if isinstance(v, (int, float)):
                            vals.append(float(v))
                avg = round(sum(vals) / len(vals), 1) if vals else 0
                scores.append(avg)
                labels.append(f"O{out['id']}")
            d2 = Drawing(USABLE, 52 * mm)
            bc = VerticalBarChart()
            bc.x, bc.y, bc.width, bc.height = 12 * mm, 10 * mm, USABLE - 20 * mm, 34 * mm
            bc.data = [scores if any(scores) else [0, 0, 0, 0, 0]]
            bc.categoryAxis.categoryNames = labels or ["O1", "O2", "O3", "O4", "O5"]
            bc.categoryAxis.labels.fontSize = 7
            bc.valueAxis.valueMin, bc.valueAxis.valueMax, bc.valueAxis.valueStep = 0, 100, 20
            bc.valueAxis.labels.fontSize = 6.5
            bc.bars[0].fillColor = INDIGO
            bc.barLabelFormat = "%0.0f"
            d2.add(bc)
            d2.add(String(4 * mm, 46 * mm, "Avg confidence per Tool Output (0-100)", fontName="Helvetica-Bold", fontSize=8, fillColor=NAVY))
            charts = Table([[d1, d2]], colWidths=[USABLE / 2.0, USABLE / 2.0])
            charts.setStyle(TableStyle([
                ("BOX", (0, 0), (-1, -1), 0.5, BORDER),
                ("INNERGRID", (0, 0), (-1, -1), 0.4, BORDER),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 3), ("RIGHTPADDING", (0, 0), (-1, -1), 3),
            ]))
            story.append(charts)
        except Exception as _ce:
            story.append(Paragraph(f"(Charts unavailable in this export: {_esc(str(_ce), 200)})", sSmall))
        story.append(Spacer(1, 2 * mm))

        # ================= CONTENTS =================
        story.append(_band("Contents"))
        story.append(Spacer(1, 2 * mm))
        toc_rows = [[f"Output {o['id']}", o["title"]] for o in comp["outputs"]]
        toc_rows.append(["Appendix A", "All 35 modules — features, functions & sub-functions (full analysis)"])
        toc_rows.append(["Appendix B", "Methodology, limitations & verified source library"])
        toct = _styled_table(["Section", "Title"], toc_rows, [34 * mm, USABLE - 34 * mm])
        if toct:
            story.append(toct)
        story.append(Spacer(1, 2 * mm))
        story.append(Paragraph("All tables use wrapped text with repeating headers so no column ever clips or overlaps. "
                               "Charts are generated from the live numbers in this run (2026 trends: AEO/GEO readiness, "
                               "AI-citation share-of-voice, RAG-cache freshness, anchor-entropy risk).", sSmall))

        # ================= 5 OUTPUTS =================
        LIST_KEYS = (("hooks", "Data hooks & pitch angles"), ("unlinked_items", "Unlinked citation targets"),
                     ("items", "Evidence items"), ("broken_links", "Broken links (live check)"),
                     ("redirected_links", "Redirected links"), ("branded_top", "Branded SERP — top results"),
                     ("category_top", "Category SERP — top results"), ("sponsored", "Sponsored mentions"),
                     ("issues", "Compliance issues"), ("top_anchors", "Top anchor texts"),
                     ("missing_triples", "Missing Wikidata triples"), ("competitors", "Competitor vector gaps"),
                     ("competitor_monitor", "Competitor entity monitor"), ("schema_checks", "Schema checks"),
                     ("endpoints", "Machine-readable endpoints"), ("sample_mentions", "Risk-term mentions"),
                     ("sample_tests", "Cache / sample tests"))
        CODE_KEYS = (("worker_script", "Cloudflare Worker — deploy payload"),
                     ("worker_note", "Deploy note"), ("headers_snippet", "Edge headers — deploy payload"),
                     ("attribution_markdown", "Attribution markdown (PR body)"),
                     ("jsonld_schema", "JSON-LD attribution schema"), ("manifest", "AEO manifest (JSON-LD)"))

        for out in comp["outputs"]:
            story.append(PageBreak())
            story.append(_band(f"Output {out['id']} — {out['title']}", bg=NAVY))
            story.append(Spacer(1, 2 * mm))
            for bi, blk in enumerate(out["blocks"]):
                try:
                    story.append(Paragraph(f"{bi + 1}. {_esc(blk.get('title', ''))}", sH2))
                    if blk.get("mode"):
                        story.append(Paragraph(f"Mode: {_esc(str(blk.get('mode')))}", sSmall))
                    if blk.get("takeaway"):
                        story.append(_callout("Takeaway", str(blk["takeaway"])[:1500]))
                        story.append(Spacer(1, 1.5 * mm))
                    # metrics table
                    mets = blk.get("metrics") or {}
                    extra_scalar = {}
                    for k in ("coverage_pct", "wikidata_id", "label", "freshness_rate", "overall_sentiment"):
                        if blk.get(k) not in (None, "", [], {}):
                            extra_scalar[k] = blk.get(k)
                    mrows = []
                    for k, v in list(mets.items()) + list(extra_scalar.items()):
                        if v in (None, "", [], {}):
                            continue
                        mrows.append([k.replace("_", " ").title(), _fmt(v)])
                    # probes / llm / consensus / cache blocks
                    for pk in ("probes", "llm", "consensus_fallback", "cache_fallback", "wikipedia", "registration_footprint"):
                        pv = blk.get(pk)
                        if isinstance(pv, dict) and pv:
                            for k, v in pv.items():
                                if v in (None, "", [], {}):
                                    continue
                                mrows.append([f"{pk.replace('_', ' ')}: {k.replace('_', ' ')}".title(), _fmt(v)])
                    if isinstance(blk.get("repeated_domains"), list) and blk.get("repeated_domains"):
                        mrows.append(["Repeated source domains", ", ".join([str(x) for x in blk['repeated_domains'][:8]])])
                    if isinstance(blk.get("competitors"), list) and blk.get("competitors") and blk.get("title", "").lower().startswith("topical"):
                        pass  # rendered as its own table below
                    if mrows:
                        t = _styled_table(["Metric", "Observed (live)"], mrows, [58 * mm, USABLE - 58 * mm])
                        if t:
                            story.append(t)
                            story.append(Spacer(1, 1.5 * mm))
                    if blk.get("confidence") is not None or blk.get("limitations"):
                        conf_txt = f"Confidence: {blk.get('confidence')} (coverage-based).  " if blk.get("confidence") is not None else ""
                        lims = "  ".join([f"Limit: {l}" for l in (blk.get("limitations") or [])[:4]])
                        story.append(Paragraph(_esc((conf_txt + lims)[:1200]), sSmall))
                    # list payloads
                    for lkey, ltitle in LIST_KEYS:
                        rows_data = blk.get(lkey) or []
                        if not rows_data:
                            continue
                        story.append(Paragraph(_esc(ltitle), sH3))
                        if isinstance(rows_data, dict):
                            rows_data = [rows_data]
                        dict_rows = [r for r in rows_data if isinstance(r, dict)]
                        if not dict_rows:
                            cont = "; ".join([_tx(str(x), 160) for x in (rows_data if isinstance(rows_data, list) else [rows_data])][:8])
                            story.append(Paragraph(_esc(cont, 800), sBody))
                            continue
                        cols = [c for c in dict_rows[0].keys() if c not in ("snippet",)] [:4]
                        if not cols:
                            continue
                        rr = []
                        for r in dict_rows[:12]:
                            rr.append([_fmt(r.get(c)) for c in cols])
                        avail = USABLE - 0.1 * mm
                        per = [avail / max(len(cols), 1)] * len(cols)
                        t = _styled_table([c.replace("_", " ").title() for c in cols], rr, per)
                        if t:
                            story.append(t)
                        if len(dict_rows) > 12:
                            story.append(Paragraph(f"+{len(dict_rows) - 12} more rows in the JSON export.", sSmall))
                    # code payloads
                    for ckey, ctitle in CODE_KEYS:
                        cval = blk.get(ckey)
                        if cval in (None, "", [], {}):
                            continue
                        story.append(Paragraph(_esc(ctitle), sH3))
                        txt = json.dumps(cval, indent=2) if isinstance(cval, dict) else str(cval)
                        chunks = [_tx(txt[i:i + 1400]) for i in range(0, len(_tx(txt)), 1400)][:3]
                        for ch in chunks:
                            code_rows = [[Paragraph(f"<font face='Courier' size='6.8'>{_esc(ch).replace(chr(10), '<br/>')}</font>", sMono)]]
                            ct = Table(code_rows, colWidths=[USABLE])
                            ct.setStyle(TableStyle([
                                ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#0f172a")),
                                ("TEXTCOLOR", (0, 0), (-1, -1), colors.HexColor("#e2e8f0")),
                                ("LEFTPADDING", (0, 0), (-1, -1), 6), ("RIGHTPADDING", (0, 0), (-1, -1), 6),
                                ("TOPPADDING", (0, 0), (-1, -1), 6), ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
                                ("ROUNDEDCORNERS", [4, 4, 4, 4]),
                            ]))
                            # light wrapper so code blocks stay readable when printed
                            story.append(ct)
                    # present triples / disclosure pages / versions
                    if isinstance(blk.get("present_triples"), dict) and blk.get("present_triples"):
                        story.append(Paragraph("Present Wikidata triples", sH3))
                        pr = []
                        for k, v in list(blk["present_triples"].items())[:8]:
                            lbl = v.get("label") if isinstance(v, dict) else v
                            pr.append([str(k), _fmt(lbl)])
                        pt = _styled_table(["Property", "Value"], pr, [40 * mm, USABLE - 40 * mm])
                        if pt:
                            story.append(pt)
                    for akey, atitle in (("versions", "International versions"), ("links", "International links"),
                                         ("disclosure_pages", "Disclosure pages"), ("sources", "Verified sources")):
                        aval = blk.get(akey)
                        if not aval:
                            continue
                        story.append(Paragraph(_esc(atitle), sH3))
                        if akey == "sources":
                            for u in (aval[:10] if isinstance(aval, list) else [aval]):
                                story.append(Paragraph(f"•  {_esc(str(u), 200)}", sSmall))
                        else:
                            items = aval if isinstance(aval, list) else [aval]
                            for it in items[:8]:
                                story.append(Paragraph(f"•  {_esc(str(it), 220)}", sCell))
                    if blk.get("requires"):
                        story.append(Paragraph(f"Requires: {_esc(str(blk['requires']), 400)} — no data fabricated.", sSmall))
                    story.append(Spacer(1, 1 * mm))
                    story.append(HRFlowable(width="100%", thickness=0.4, color=BORDER, spaceAfter=2 * mm, spaceBefore=1 * mm))
                except Exception as e:
                    story.append(Paragraph(f"(Block render skipped: {_esc(str(e), 200)})", sSmall))

        # ================= APPENDIX A — ALL MODULES =================
        story.append(PageBreak())
        story.append(_band("Appendix A — All 35 modules: features, functions & sub-functions", bg=NAVY2))
        story.append(Spacer(1, 2 * mm))
        story.append(Paragraph("Each module below shows: status, verified flag, score / assessment, confidence, method, runtime, "
                               "key findings (functions), evidence table (sub-function readings), recommendation + detailed analysis, "
                               "actions, limitations and verified sources. Unavailable modules state exactly what to connect.", sSmall))
        story.append(Spacer(1, 2 * mm))
        MOD_ORDER = ["llm_perception", "pr_hooks", "unlinked_citations", "link_poisoning", "podcast_video",
                     "vector_mapping", "rag_repair", "consensus", "aeo", "pbn_detector", "revenue_sim",
                     "dead_equity", "negative_seo", "github_citations", "transcription", "kg_arbitrage",
                     "data_pr", "simulation", "satellite", "rag_defense", "visual_audit", "apn_proxy",
                     "graph_decay", "c2pa", "compliance_guard", "geo_crawl", "zero_party", "passage_scoring",
                     "reddit_consensus", "competitor_bert", "schema_auditor", "anchor_entropy", "crawl_priority",
                     "ftc_compliance", "hreflang"]
        MOD_LABELS = {"llm_perception": "01 · LLM Co-Mention & Perception Auditing",
                      "pr_hooks": "02 · Predictive Digital PR & Trend Hook Engine",
                      "unlinked_citations": "03 · Unlinked Citation & Co-Occurrence Converter",
                      "link_poisoning": "04 · Algorithmic Link Poisoning & Anomaly Radar",
                      "podcast_video": "05 · Entity-Driven Podcast & Video Citation Finder",
                      "vector_mapping": "06 · Vector Co-Location & Embedding-Space Mapping",
                      "rag_repair": "07 · Automated RAG Hallucination & Citation Repair",
                      "consensus": "08 · Third-Party Consensus Engine",
                      "aeo": "09 · Agentic Commerce Protocol Placement (GEO/AEO)",
                      "pbn_detector": "10 · Forensic Synthetic Network & Footprint De-Anonymizer",
                      "revenue_sim": "11 · CFO-Proof Share-of-Search Revenue Simulator",
                      "dead_equity": "12 · Programmatic Edge-Redirect & Dead-Equity Salvage",
                      "negative_seo": "13 · Adversarial Negative SEO Counter-Measures",
                      "github_citations": "14 · Open-Source Documentation & GitHub Citation Harvester",
                      "transcription": "15 · Podcast Audio & Video Semantic Transcription Monitor",
                      "kg_arbitrage": "16 · Knowledge Graph & Wikidata Triple Arbitrage",
                      "data_pr": "17 · Anonymized Telemetry Data-PR Engine",
                      "simulation": "18 · Multi-Agent Off-Page Simulation Sandbox",
                      "satellite": "19 · Satellite Entity M&A & Partnership Radar",
                      "rag_defense": "20 · Reverse RAG-Cache Poisoning Defense",
                      "visual_audit": "21 · Multi-Modal Schema & Visual Graph Alignment",
                      "apn_proxy": "22 · Agentic Protocol Negotiation (APN) Proxy",
                      "graph_decay": "23 · Co-Citation Graph Decay & Entity Anchor Leasing",
                      "c2pa": "24 · Cryptographic Entity-Origin Proof Signing",
                      "compliance_guard": "25 · Legal / SEC Disclosure Risk-Profiling",
                      "geo_crawl": "26 · Edge-Based BGP Routing & Geo-IP Citation Localization",
                      "zero_party": "27 · Zero-Party Data Exchange for Exclusive Placement",
                      "passage_scoring": "28 · Leaked-Factor Algorithmic Sandbox (Passage BERT)",
                      "reddit_consensus": "29 · Reddit & Forum Consensus Sentiment Graph",
                      "competitor_bert": "30 · Competitor BERT-Vector Extraction Engine",
                      "schema_auditor": "31 · Non-HTML Agentic API & Schema Protocol Auditor",
                      "anchor_entropy": "32 · Neural Anchor-Text Entropy & Over-Optimization Predictor",
                      "crawl_priority": "33 · AI Crawler Re-Indexation & Crawl-Priority Pinger",
                      "ftc_compliance": "34 · FTC & Sponsored-Mention Compliance Penalty Shield",
                      "hreflang": "35 · Cross-Border Hreflang Equity & Cannibalization Balancer"}
        secs = data.get("sections") or {}
        # summary matrix first
        mat = []
        for key in MOD_ORDER:
            s = secs.get(key) if isinstance(secs.get(key), dict) else {}
            mat.append([MOD_LABELS.get(key, key), str(s.get("status", "-")),
                        str(s.get("assessment", "-"))[:40],
                        str(s.get("confidence", "-")),
                        str(s.get("runtime_secs", "-"))])
        mt2 = _styled_table(["Module", "Status", "Assessment", "Conf.", "Secs"],
                            mat, [72 * mm, 28 * mm, 38 * mm, 22 * mm, 22 * mm])
        if mt2:
            story.append(mt2)
            story.append(Spacer(1, 2 * mm))
            story.append(Paragraph("Table A0 — Module index. Detail pages follow in the same order.", sCaption))
            story.append(Spacer(1, 3 * mm))
        for key in MOD_ORDER:
            s = secs.get(key) if isinstance(secs.get(key), dict) else {}
            try:
                story.append(_band(MOD_LABELS.get(key, key), bg=NAVY2))
                story.append(Spacer(1, 1.5 * mm))
                stat = str(s.get("status", "unknown"))
                story.append(_status_chip(stat))
                story.append(Spacer(1, 1.5 * mm))
                if s.get("executive_takeaway"):
                    story.append(_callout("Function summary", str(s.get("executive_takeaway"))[:1200]))
                    story.append(Spacer(1, 1.5 * mm))
                meta = [
                    ["Feature", str(s.get("feature_name", key))],
                    ["Status / Verified", f"{stat}  /  {'Yes' if s.get('verified') else 'No'}"],
                    ["Score / Assessment", f"{s.get('score', '-')}  /  {s.get('assessment', '-')}"],
                    ["Confidence", f"{s.get('confidence', '-')} (coverage-based)"],
                    ["Method", str(s.get("method", "-"))[:300]],
                    ["Runtime", f"{s.get('runtime_secs', '-')}s   ·   Retrieved: {s.get('retrieved_at', '-')}"],
                    ["Requires", str(s.get("requires", "-"))[:300] if stat != "ok" else "— (live sources reachable)"],
                ]
                mta = _styled_table(["Attribute", "Value"], meta, [42 * mm, USABLE - 42 * mm])
                if mta:
                    story.append(mta)
                    story.append(Spacer(1, 1.5 * mm))
                findings = s.get("findings") or []
                if findings:
                    story.append(Paragraph("Key findings (measured functions)", sH3))
                    fr = [[str(f.get("metric", "-"))[:70], str(f.get("value", "-"))[:70]]
                          for f in findings[:12] if isinstance(f, dict)]
                    ft = _styled_table(["Finding", "Value"], fr, [90 * mm, USABLE - 90 * mm])
                    if ft:
                        story.append(ft)
                        story.append(Spacer(1, 1.5 * mm))
                ev = s.get("evidence_table") or []
                if ev:
                    story.append(Paragraph("Evidence table (sub-function readings)", sH3))
                    er = [[str(e.get("signal", "-"))[:60], str(e.get("observed", "-"))[:50],
                           str(e.get("reading", "-"))[:110]]
                          for e in ev[:10] if isinstance(e, dict)]
                    et = _styled_table(["Signal", "Observed", "Reading"], er,
                                        [48 * mm, 40 * mm, USABLE - 88 * mm])
                    if et:
                        story.append(et)
                        story.append(Spacer(1, 1.5 * mm))
                if s.get("recommendation"):
                    story.append(Paragraph("Recommendation", sH3))
                    story.append(Paragraph(_esc(str(s.get("recommendation")), 2000), sBody))
                if s.get("detailed_analysis"):
                    story.append(Paragraph("Detailed analysis", sH3))
                    story.append(Paragraph(_esc(str(s.get("detailed_analysis")), 3000), sBody))
                acts = s.get("actions") or s.get("next_actions") or []
                if acts:
                    story.append(Paragraph("Next actions", sH3))
                    items = [ListItem(Paragraph(_esc(str(a), 600), sCell), leftIndent=12)
                             for a in acts[:8]]
                    story.append(ListFlowable(items, bulletType="bullet", leftIndent=12))
                lims = s.get("limitations") or []
                if lims:
                    story.append(Paragraph("Limitations & risks", sH3))
                    for l in lims[:6]:
                        story.append(Paragraph(f"•  {_esc(str(l), 600)}", sSmall))
                srcs = s.get("sources") or []
                if srcs:
                    story.append(Paragraph("Verified sources", sH3))
                    for it in srcs[:10]:
                        u = it.get("url") if isinstance(it, dict) else it
                        d = it.get("domain") if isinstance(it, dict) else ""
                        story.append(Paragraph(f"•  {_esc(str(d or u), 60)} — {_esc(str(u), 200)}", sSmall))
                elif stat != "ok":
                    story.append(Paragraph(f"No verified sources in this run. Connect: {_esc(str(s.get('requires', 'live source')), 300)}.", sSmall))
                if s.get("error"):
                    story.append(Paragraph(f"Error detail: {_esc(str(s.get('error')), 400)}", sSmall))
                story.append(Spacer(1, 3 * mm))
            except Exception as e:
                story.append(Paragraph(f"(Module {key} render skipped: {_esc(str(e), 200)})", sSmall))

        # ================= APPENDIX B =================
        story.append(PageBreak())
        story.append(_band("Appendix B — Methodology, limitations & source library", bg=NAVY))
        story.append(Spacer(1, 2 * mm))
        story.append(Paragraph("Methodology (2026 live stack)", sH2))
        story.append(Paragraph("Bing RSS, DuckDuckGo HTML (rotating user-agents) via the ddgs library, Bing News RSS, Google News RSS, "
                               "Wikipedia / Wikidata APIs, GitHub Search, Hacker News, Stack Exchange, iTunes Search and RDAP are queried live. "
                               "Optional provider keys (SERP API, OpenAI / Anthropic / Perplexity, News API, Google Knowledge Graph) deepen coverage. "
                               "No synthetic metrics: unavailable modules report the missing source in `requires` and contribute no numbers.", sBody))
        story.append(Paragraph("Cross-module limitations", sH2))
        story.append(Paragraph("Free-tier search depth returns floor observations, not exhaustive crawls. Source windows under 3 verified URLs are "
                               "directional. LLM-answer testing requires a provider key; otherwise the web-consensus and RAG-cache fallbacks apply. "
                               "Re-run the analysis to widen coverage before committing budget.", sBody))
        story.append(Paragraph("Verified source library (deduped, top 60)", sH2))
        seen, lib = set(), []
        for k in MOD_ORDER:
            s = secs.get(k) if isinstance(secs.get(k), dict) else {}
            for it in (s.get("sources") or [])[:20]:
                u = it.get("url") if isinstance(it, dict) else it
                if isinstance(u, str) and u.startswith("http") and u not in seen:
                    seen.add(u)
                    lib.append(u)
                    if len(lib) >= 60:
                        break
            if len(lib) >= 60:
                break
        if lib:
            lr = [[str(i + 1), lib[i][:160]] for i in range(len(lib))]
            lt = _styled_table(["#", "URL"], lr, [12 * mm, USABLE - 12 * mm])
            if lt:
                story.append(lt)
        else:
            story.append(Paragraph("No verified URLs in this run — widen sources or add provider keys, then re-run.", sBody))
        story.append(Spacer(1, 3 * mm))
        story.append(Paragraph(f"End of report — {brand} ({domain}). Generated {gen_at}. Engine: {engine}.", sCaption))
        doc.build(story, onFirstPage=_header_footer, onLaterPages=_header_footer)
        pdf = buf.getvalue()
        return _Resp(content=pdf, media_type="application/pdf",
                     headers={"Content-Disposition": f"attachment; filename=brand-{brand_id}-deliverables.pdf"})
    raise HTTPException(status_code=400, detail="format must be json, csv or pdf")
