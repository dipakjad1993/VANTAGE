"""Deliverables assembly for the 5 Tool Outputs (real data only).

Split out of backend/api/analysis.py so the HTTP layer stays thin. This module
is pure: it reads the latest analysis dict and copies measured fields, never
estimating or inventing a value.
"""
from __future__ import annotations


def _dsec(data: dict, key: str) -> dict:
    s = (data.get("sections") or {}).get(key)
    return s if isinstance(s, dict) else {}


def _dok(s: dict) -> bool:
    return isinstance(s, dict) and s.get("status") == "ok"


def _dsrc(s: dict, n: int = 12) -> list[str]:
    out = []
    for it in (s.get("sources") or [])[:n]:
        u = it.get("url") if isinstance(it, dict) else it
        if isinstance(u, str) and u.startswith("http"):
            out.append(u)
    return out


def _drows(items, *keys, limit: int = 12) -> list[dict]:
    """Project list-of-dicts to plain rows with only real values (drop empties)."""
    rows = []
    for it in (items or [])[:limit]:
        if not isinstance(it, dict):
            continue
        row = {k: it.get(k) for k in keys if it.get(k) not in (None, "", [], {})}
        if row:
            rows.append(row)
    return rows


def build_deliverables(data: dict) -> dict:
    """Compose the 5 Tool Outputs from the latest live analysis (real data only).

    Every number/URL below is copied from measured module fields. Unavailable
    modules surface as explicit no-data blocks with the required key — nothing
    is estimated or invented at this layer either.
    """
    brand = data.get("brand", "")
    domain = data.get("domain", "")
    summary = data.get("summary") or {}
    sec = lambda k: _dsec(data, k)  # noqa: E731

    sim, llm, vec = sec("revenue_sim"), sec("llm_perception"), sec("vector_mapping")
    cons = sec("consensus")
    sov_mode = "llm" if _dok(llm) else ("consensus-fallback" if _dok(cons) else "unavailable")
    avg_cos = vec.get("avg_cosine_similarity")
    vector_index = round(avg_cos * 100, 1) if isinstance(avg_cos, (int, float)) else None

    pr, unl, pod = sec("pr_hooks"), sec("unlinked_citations"), sec("podcast_video")
    dead, neg, gh = sec("dead_equity"), sec("negative_seo"), sec("github_citations")
    broken = dead.get("broken_links") or []
    atom_paths = []
    for b in broken:
        if isinstance(b, dict) and isinstance(b.get("url"), str):
            try:
                from urllib.parse import urlparse as _up
                p = _up(b["url"]).path or "/"
                if p not in atom_paths:
                    atom_paths.append(p)
            except Exception:
                pass
    worker_lines = [f"    '{p}': '/',  // TODO: point at the semantically closest live 2026 URL"
                    for p in atom_paths[:20]]
    worker_script = ("addEventListener('fetch', (e) => {\n  const u = new URL(e.request.url);\n"
                     "  const map = {\n" + ("\n".join(worker_lines) if worker_lines else "    // no broken outbound links found in this run") + "\n  };\n"
                     "  const t = map[u.pathname];\n"
                     "  if (t) return e.respondWith(Response.redirect(new URL(t, u.origin).toString(), 301));\n"
                     "  return e.respondWith(fetch(e.request));\n});")
    anti_headers = (f"# Deploy at the CDN edge on scraped / parameterised URLs for {domain or 'the brand domain'}\n"
                    "X-Robots-Tag: noindex, nofollow\n"
                    f"Link: <https://{domain or 'brand.com'}/>; rel=\"canonical\"")
    gh_attribution = (f"<!-- Attribution for {brand or 'the brand'} ({domain or 'brand domain'}) -->\n"
                      f"[{brand or 'Brand'}](https://{domain or 'brand.com'}) — {str(sec('unlinked_citations').get('executive_takeaway') or data.get('brand', ''))[:160]}\n")
    manifest = {
        "@context": "https://schema.org",
        "@type": "Organization",
        "name": brand, "url": f"https://{domain}" if domain else "",
        "sameAs": _dsrc(sec("knowledge_graph") if "knowledge_graph" in (data.get("sections") or {}) else sec("kg_arbitrage"), 8),
        "knowsAbout": [k for k in [sec("kg_arbitrage").get("wikidata_label")] if k],
    }

    anchor, ftc, pbn = sec("anchor_entropy"), sec("ftc_compliance"), sec("pbn_detector")
    rag, ragd = sec("rag_repair"), sec("rag_defense")
    rag_mode = "llm" if _dok(rag) else ("cache-fallback" if _dok(ragd) else "unavailable")

    kg, hre, schema, aeo = sec("kg_arbitrage"), sec("hreflang"), sec("schema_auditor"), sec("aeo")
    comp_mon = []
    for c in (kg.get("competitor_monitor") or [])[:5]:
        if isinstance(c, dict):
            comp_mon.append({"name": c.get("name"), "domain": c.get("domain"),
                             "wikidata_id": c.get("wikidata_id"),
                             "triples_present": len(c.get("present_triples") or {}) if isinstance(c.get("present_triples"), dict) else c.get("present_triples")})

    return {
        "brand": brand, "domain": domain,
        "generated_at": data.get("completed_at"), "started_at": data.get("started_at"),
        "overall_score": summary.get("overall_score"),
        "modules_ok": summary.get("modules_ok"), "modules_unavailable": summary.get("modules_unavailable"),
        "modules_error": summary.get("modules_error"), "confidence_avg": summary.get("confidence_avg"),
        "outputs": [
            {"id": 1, "title": "The C-Suite Executive Dashboard (Boardroom View)", "blocks": [
                {"title": "Share of Search Revenue Attributor",
                 "takeaway": sim.get("executive_takeaway"), "confidence": sim.get("confidence"),
                 "limitations": sim.get("limitations") or [],
                 "metrics": {"branded_share": sim.get("share_of_search_branded_query"),
                             "category_share": sim.get("share_of_search_category_query"),
                             "revenue_projection": sim.get("revenue_projection"),
                             "revenue_note": sim.get("revenue_projection_note")},
                 "branded_top": _drows(sim.get("branded_results"), "title", "url", limit=5),
                 "category_top": _drows(sim.get("category_results"), "title", "url", limit=5),
                 "sources": _dsrc(sim)},
                {"title": "LLM Citation Share-of-Voice Matrix", "mode": sov_mode,
                 "takeaway": (llm.get("executive_takeaway") if sov_mode == "llm" else cons.get("executive_takeaway")),
                 "confidence": (llm.get("confidence") if sov_mode == "llm" else cons.get("confidence")),
                 "limitations": ((llm.get("limitations") or []) if sov_mode == "llm" else (cons.get("limitations") or [])),
                 "llm": {"citation_rate": llm.get("citation_rate"), "answered": llm.get("answered"),
                         "total_questions": llm.get("total_questions"), "answers": _drows(llm.get("llm_answers"), "question", "model", limit=5)} if sov_mode == "llm" else None,
                 "consensus_fallback": {"overall_sentiment": cons.get("overall_sentiment_score"),
                                        "distribution": cons.get("sentiment_distribution"),
                                        "mentions_count": len(cons.get("mentions") or []),
                                        "sentiment_available": cons.get("sentiment_available")} if sov_mode == "consensus-fallback" else None,
                 "requires": llm.get("requires") if sov_mode == "unavailable" else None,
                 "sources": _dsrc(llm) if sov_mode == "llm" else _dsrc(cons)},
                {"title": "Topical Vector Distance Index (0-100)",
                 "takeaway": vec.get("executive_takeaway"), "confidence": vec.get("confidence"),
                 "limitations": vec.get("limitations") or [],
                 "metrics": {"avg_cosine_similarity": avg_cos, "vector_index_0_100": vector_index,
                             "brand_texts": vec.get("brand_texts_embedded"), "competitors": vec.get("competitors_embedded")},
                 "competitors": [{"competitor": r.get("competitor"),
                                  "cosine": r.get("cosine_similarity"),
                                  "index_0_100": round(r.get("cosine_similarity") * 100, 1) if isinstance(r.get("cosine_similarity"), (int, float)) else None}
                                 for r in (vec.get("competitor_distances") or [])[:6] if isinstance(r, dict)],
                 "sources": _dsrc(vec)}]},
            {"id": 2, "title": "Human-in-the-Loop Action & Outreach Queues", "blocks": [
                {"title": "Predictive PR & Data-Hook Pitches",
                 "takeaway": pr.get("executive_takeaway"), "confidence": pr.get("confidence"),
                 "limitations": pr.get("limitations") or [],
                 "metrics": {"hook_count": pr.get("hook_count"), "articles_scanned": pr.get("total_articles_scanned"),
                             "brand_mentions": pr.get("brand_mentions_in_news")},
                 "hooks": [{"title": h.get("title"), "angle": h.get("angle"), "target_outlet": h.get("target_outlet"),
                            "source_url": h.get("source_url"), "source_articles": (h.get("source_articles") or [])[:5],
                            "verified": h.get("verified")} for h in (pr.get("hooks") or [])[:8] if isinstance(h, dict)],
                 "sources": _dsrc(pr)},
                {"title": "Unlinked Mention & Citation Conversion Deck",
                 "takeaway": unl.get("executive_takeaway"), "confidence": unl.get("confidence"),
                 "limitations": unl.get("limitations") or [],
                 "metrics": {"total_mentions": unl.get("total_mentions_found"), "unlinked": unl.get("unlinked_count"),
                             "examined": unl.get("examined"), "conversion_rate": unl.get("conversion_rate")},
                 "unlinked_items": [{"url": m.get("url"), "title": m.get("title"), "domain": m.get("domain"),
                                     "snippet": (m.get("snippet") or "")[:220], "relevance": m.get("relevance_score")}
                                    for m in (unl.get("mentions") or []) if isinstance(m, dict) and m.get("links_to_brand") is False][:10],
                 "sources": _dsrc(unl)},
                {"title": "Podcast & Video Transcript Pitch Packs",
                 "takeaway": pod.get("executive_takeaway"), "confidence": pod.get("confidence"),
                 "limitations": pod.get("limitations") or [],
                 "metrics": {"opportunities": pod.get("opportunity_count"), "platforms": pod.get("platforms"),
                             "unique_platforms": pod.get("unique_platforms")},
                 "items": _drows(pod.get("mentions"), "url", "title", "domain", "snippet", limit=10),
                 "sources": _dsrc(pod)}]},
            {"id": 3, "title": "Edge-Network & Technical Execution Rules", "blocks": [
                {"title": "Serverless Edge Redirect Payloads",
                 "takeaway": dead.get("executive_takeaway"), "confidence": dead.get("confidence"),
                 "limitations": dead.get("limitations") or [],
                 "metrics": {"broken": dead.get("broken_count"), "healthy": dead.get("healthy_count"),
                             "redirects": dead.get("redirect_count"), "checked": dead.get("outbound_links_checked")},
                 "broken_links": _drows(dead.get("broken_links"), "url", "text", "status", limit=10),
                 "redirected_links": _drows(dead.get("redirected_links"), "url", "final_url", "status", limit=10),
                 "worker_script": worker_script,
                 "worker_note": "Generated from the REAL broken paths above. Replace each '/' target with the semantically closest live URL before deploying to Cloudflare Workers / Fastly VCL.",
                 "sources": _dsrc(dead)},
                {"title": "Active Anti-Scrape & Canonical Shield Headers",
                 "takeaway": neg.get("executive_takeaway"), "confidence": neg.get("confidence"),
                 "limitations": neg.get("limitations") or [],
                 "metrics": {"negative_mentions": neg.get("negative_mention_count"), "risk_terms": neg.get("risk_terms")},
                 "sample_mentions": _drows(neg.get("negative_mentions"), "url", "title", limit=6),
                 "headers_snippet": anti_headers,
                 "sources": _dsrc(neg)},
                {"title": "Developer Ecosystem Pull-Requests",
                 "takeaway": gh.get("executive_takeaway"), "confidence": gh.get("confidence"),
                 "limitations": gh.get("limitations") or [],
                 "metrics": {"github_references": gh.get("github_references")},
                 "items": _drows(gh.get("references"), "url", "title", "domain", "snippet", limit=10),
                 "attribution_markdown": gh_attribution, "jsonld_schema": manifest,
                 "sources": _dsrc(gh)}]},
            {"id": 4, "title": "Algorithmic Defense & Compliance Risk Register", "blocks": [
                {"title": "Neural Anchor Entropy & Over-Optimization Radar",
                 "takeaway": anchor.get("executive_takeaway"), "confidence": anchor.get("confidence"),
                 "limitations": anchor.get("limitations") or [],
                 "metrics": {"entropy": anchor.get("entropy"), "normalized_entropy": anchor.get("normalized_entropy"),
                             "total_anchors": anchor.get("total_anchors"), "unique_anchors": anchor.get("unique_anchors"),
                             "branded_pct": anchor.get("branded_pct")},
                 "top_anchors": _drows(anchor.get("top_anchors"), "anchor", "count", limit=10),
                 "sources": _dsrc(anchor)},
                {"title": "FTC & Sponsored-Link Compliance Alerts",
                 "takeaway": ftc.get("executive_takeaway"), "confidence": ftc.get("confidence"),
                 "limitations": ftc.get("limitations") or [],
                 "metrics": {"sponsored_total": ftc.get("total_sponsored_content"),
                             "issues_total": ftc.get("total_compliance_issues"), "ftc_score": ftc.get("ftc_score")},
                 "sponsored": [{"url": m.get("url"), "title": m.get("title"), "domain": m.get("domain"),
                                "has_disclosure": m.get("has_disclosure")} for m in (ftc.get("sponsored_mentions") or [])[:10] if isinstance(m, dict)],
                 "issues": _drows(ftc.get("compliance_issues"), "url", "title", limit=10),
                 "disclosure_pages": ftc.get("disclosure_pages") or [],
                 "sources": _dsrc(ftc)},
                {"title": "Synthetic Network & PBN Forensic Red-Flags",
                 "takeaway": pbn.get("executive_takeaway"), "confidence": pbn.get("confidence"),
                 "limitations": pbn.get("limitations") or [],
                 "metrics": {"suspicious": pbn.get("suspicious_count"), "backlinks_total": pbn.get("total_backlinks"),
                             "sponsored": pbn.get("sponsored_count"), "ugc": pbn.get("ugc_count"),
                             "generic_anchors": pbn.get("generic_anchor_count")},
                 "registration_footprint": pbn.get("registration_footprint") or {},
                 "repeated_domains": pbn.get("repeated_source_domains") or [],
                 "sources": _dsrc(pbn)},
                {"title": "RAG Hallucination & Cache-Purge Alerts", "mode": rag_mode,
                 "takeaway": (rag.get("executive_takeaway") if rag_mode == "llm" else ragd.get("executive_takeaway")),
                 "confidence": (rag.get("confidence") if rag_mode == "llm" else ragd.get("confidence")),
                 "limitations": ((rag.get("limitations") or []) if rag_mode == "llm" else (ragd.get("limitations") or [])),
                 "cache_fallback": {"freshness_rate": ragd.get("freshness_rate"),
                                    "stale_detected": ragd.get("stale_caches_detected"),
                                    "checked": ragd.get("total_results_checked"),
                                    "indicators": ragd.get("stale_indicators_used"),
                                    "sample_tests": _drows(ragd.get("cache_tests"), "query", "result_count", "stale_count", limit=6)} if rag_mode == "cache-fallback" else None,
                 "requires": rag.get("requires") if rag_mode == "unavailable" else None,
                 "sources": _dsrc(rag) if rag_mode == "llm" else _dsrc(ragd)}]},
            {"id": 5, "title": "Global Entity & Knowledge Graph Blueprint", "blocks": [
                {"title": "Wikidata & Triple Gap Report",
                 "takeaway": kg.get("executive_takeaway"), "confidence": kg.get("confidence"),
                 "limitations": kg.get("limitations") or [],
                 "metrics": {"coverage_pct": kg.get("triple_coverage_pct"), "wikidata_id": kg.get("wikidata_id"),
                             "label": kg.get("wikidata_label"), "sitelinks": kg.get("sitelinks")},
                 "wikipedia": {"url": kg.get("wikipedia_url"), "extract": (kg.get("wikipedia_extract") or "")[:600]},
                 "present_triples": kg.get("present_triples") or {},
                 "missing_triples": _drows(kg.get("missing_triples"), "property", "label", limit=10),
                 "competitor_monitor": comp_mon,
                 "sources": _dsrc(kg)},
                {"title": "Multi-Regional Hreflang Equity Balancer",
                 "takeaway": hre.get("executive_takeaway"), "confidence": hre.get("confidence"),
                 "limitations": hre.get("limitations") or [],
                 "metrics": {"tags": hre.get("hreflang_tags"), "cannibalization_risk": hre.get("cannibalization_risk"),
                             "readiness": hre.get("international_readiness_score")},
                 "versions": hre.get("international_versions") or [], "links": hre.get("international_links") or [],
                 "sources": _dsrc(hre)},
                {"title": "Machine-to-Machine (AEO) Protocol Manifest",
                 "takeaway": aeo.get("executive_takeaway"), "confidence": aeo.get("confidence"),
                 "limitations": aeo.get("limitations") or [],
                 "metrics": {"aeo_score": aeo.get("aeo_score"), "schema_score": schema.get("schema_score"),
                             "jsonld": schema.get("jsonld_count"), "opengraph": schema.get("opengraph_count"),
                             "twitter_cards": schema.get("twitter_card_count")},
                 "probes": {"llms_txt": aeo.get("llms_txt"), "robots_txt": aeo.get("robots_txt"),
                            "sitemap": aeo.get("sitemap"), "ai_plugin_json": aeo.get("ai_plugin_json"),
                            "ai_bot_directives": aeo.get("ai_bot_directives")},
                 "schema_checks": _drows(schema.get("schema_checks"), "type", "schema_type", "count", limit=6),
                 "endpoints": _drows(schema.get("machine_readable_endpoints"), "path", "status", "content_type", limit=8),
                 "manifest": manifest,
                 "sources": _dsrc(aeo) + _dsrc(schema)}]},
        ],
    }
