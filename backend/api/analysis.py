"""Analysis engine — thin orchestrator (monolith split v2026.3).

Feature implementations live in backend/modules/{llm,pr,kg,technical,risk}.py
(shared helpers in backend/modules/common.py). This module keeps the runner,
progress tracking, deliverables/PDF assembly and HTTP endpoints, and re-exports
feature_* callables for backward compatibility (registry + tests import here).
"""
from backend.modules.common import *  # noqa: F401,F403
from backend.modules.llm import (  # noqa: F401
    feature_llm_perception, feature_vector_mapping, feature_rag_repair,
    feature_consensus, feature_data_pr, feature_simulation,
    feature_rag_defense, feature_passage_scoring, feature_competitor_bert,
)
from backend.modules.pr import (  # noqa: F401
    feature_pr_hooks, feature_podcast_video, feature_transcription,
    feature_satellite, feature_zero_party,
)
from backend.modules.kg import (  # noqa: F401
    feature_unlinked_citations, feature_github_citations, feature_kg_arbitrage,
    feature_visual_audit, feature_graph_decay, feature_c2pa,
    feature_reddit_consensus, feature_schema_auditor,
)
from backend.modules.technical import (  # noqa: F401
    feature_aeo, feature_dead_equity, feature_compliance_guard,
    feature_geo_crawl, feature_apn_proxy, feature_crawl_priority,
    feature_hreflang,
)
from backend.modules.risk import (  # noqa: F401
    feature_link_poisoning, feature_pbn_detector, feature_revenue_sim,
    feature_negative_seo, feature_anchor_entropy, feature_ftc_compliance,
)
from backend.modules.registry import MODULE_TIMEOUTS  # noqa: F401
from backend.modules.base import run_module_guarded  # noqa: F401
from backend.api.auth import tenant_context
from backend.services import job_queue, storage

router = APIRouter()


def _require_brand_tenant(db: Session, brand_id: int, context) -> Brand:
    brand = db.query(Brand).filter(
        Brand.id == brand_id,
        Brand.tenant_id == context.tenant_id,
    ).first()
    if not brand:
        raise HTTPException(status_code=404, detail="Brand not found")
    return brand


def stamp_evidence_contract(section: dict, key: str) -> dict:
    """Attach one uniform evidence contract to every stored module section.

    Nothing here invents a value: absent metrics stay None and unavailable
    states stay unavailable. The contract only normalizes shape and provenance.
    """
    if not isinstance(section, dict):
        return section
    status = str(section.get("status") or section.get("data_status") or "unavailable").lower()
    if status not in {"ok", "verified", "completed"}:
        status = "unavailable" if status == "no_data" else ("error" if status in {"error", "failed"} else "unavailable")
    section["status"] = status
    section["data_status"] = status
    sources = section.get("sources") or []
    if not isinstance(sources, list):
        sources = []
    source_urls = [s.get("url") for s in sources if isinstance(s, dict) and isinstance(s.get("url"), str)]
    source_urls += [s for s in sources if isinstance(s, str) and s.startswith("http")]
    confidence = section.get("confidence")
    if not isinstance(confidence, (int, float)) or isinstance(confidence, bool):
        confidence = 0.0
    if status != "ok":
        confidence = 0.0
    score = section.get("score")
    section["score"] = score if isinstance(score, (int, float)) and not isinstance(score, bool) else None
    limitations = section.get("limitations") or []
    if not isinstance(limitations, list):
        limitations = [str(limitations)]
    section["evidence"] = {
        "contract_version": "2026.4.2",
        "key": key,
        "status": status,
        "verified": bool(status == "ok" and section.get("verified") and source_urls),
        "value": section["score"],
        "source_url": source_urls[0] if source_urls else None,
        "source_domain": extract_domain(source_urls[0]) if source_urls else None,
        "sources": sources,
        "retrieved_at": section.get("retrieved_at") or None,
        "method": section.get("method") or None,
        "provider": section.get("provider") or None,
        "confidence": round(float(confidence), 2),
        "limitations": limitations,
    }
    return section


class AnalysisRequest(BaseModel):
    brand_id: int
    analysis_type: str = "full"


async def run_full_analysis(
    brand_id: int,
    db: Session,
    job_id: str | None = None,
    cancel_check=None,
):
    brand = db.query(Brand).filter(Brand.id == brand_id).first()
    if not brand:
        return {"error": "Brand not found"}

    domain = brand.domain or ""
    _reset_progress(brand_id)
    global _source_title_cache
    _source_title_cache = {}
    results = {
        "brand": brand.name,
        "domain": domain,
        "category": (brand.primary_categories or ["technology"])[0] if brand.primary_categories else "technology",
        "started_at": _now_utc(),
        "completed_at": None,
        "sections": {},
        "status": "running",
        "job_id": job_id,
    }

    async with httpx.AsyncClient(timeout=30, follow_redirects=True, verify=True) as client:
        ddg_features = [
            ("llm_perception", feature_llm_perception),
            ("unlinked_citations", feature_unlinked_citations),
            ("consensus", feature_consensus),
            ("rag_repair", feature_rag_repair),
            ("vector_mapping", feature_vector_mapping),
        ]
        instant_features = [
            ("pr_hooks", feature_pr_hooks),
            ("link_poisoning", feature_link_poisoning),
            ("podcast_video", feature_podcast_video),
            ("aeo", feature_aeo),
            ("pbn_detector", feature_pbn_detector),
            ("revenue_sim", feature_revenue_sim),
            ("dead_equity", feature_dead_equity),
            ("negative_seo", feature_negative_seo),
            ("github_citations", feature_github_citations),
            ("transcription", feature_transcription),
            ("kg_arbitrage", feature_kg_arbitrage),
            ("data_pr", feature_data_pr),
            ("simulation", feature_simulation),
            ("satellite", feature_satellite),
            ("rag_defense", feature_rag_defense),
            ("visual_audit", feature_visual_audit),
            ("apn_proxy", feature_apn_proxy),
            ("graph_decay", feature_graph_decay),
            ("c2pa", feature_c2pa),
            ("compliance_guard", feature_compliance_guard),
            ("geo_crawl", feature_geo_crawl),
            ("zero_party", feature_zero_party),
            ("passage_scoring", feature_passage_scoring),
            ("reddit_consensus", feature_reddit_consensus),
            ("competitor_bert", feature_competitor_bert),
            ("schema_auditor", feature_schema_auditor),
            ("anchor_entropy", feature_anchor_entropy),
            ("crawl_priority", feature_crawl_priority),
            ("ftc_compliance", feature_ftc_compliance),
            ("hreflang", feature_hreflang),
        ]

        features = ddg_features + instant_features

        MODULE_LABELS = {
            "llm_perception": "LLM Co-Mention & Perception Auditing",
            "pr_hooks": "Predictive Digital PR & Trend Hook Engine",
            "unlinked_citations": "Unlinked Citation & Co-Occurrence Converter",
            "link_poisoning": "Algorithmic Link Poisoning & Anomaly Radar",
            "podcast_video": "Podcast & Video Citation Finder",
            "vector_mapping": "Vector Co-Location & Embedding Mapping",
            "rag_repair": "RAG Hallucination & Citation Repair",
            "consensus": "Third-Party Consensus Engine",
            "aeo": "Agentic Commerce Protocol Placement (GEO/AEO)",
            "pbn_detector": "Synthetic Network & Footprint De-Anonymizer",
            "revenue_sim": "Share-of-Search Revenue Simulator",
            "dead_equity": "Edge-Redirect & Dead-Equity Salvage",
            "negative_seo": "Negative SEO Counter-Measure Deployment",
            "github_citations": "GitHub Citation Harvester",
            "transcription": "Audio & Video Semantic Transcription Monitor",
            "kg_arbitrage": "Knowledge Graph & Wikidata Triple Arbitrage",
            "data_pr": "Anonymized Telemetry Data-PR Engine",
            "simulation": "Multi-Agent Off-Page Simulation Sandbox",
            "satellite": "Satellite Entity M&A & Partnership Radar",
            "rag_defense": "Reverse RAG-Cache Poisoning Defense",
            "visual_audit": "Multi-Modal Schema & Visual Graph Alignment",
            "apn_proxy": "Agentic Protocol Negotiation (APN) Proxy",
            "graph_decay": "Co-Citation Graph Decay & Anchor Leasing",
            "c2pa": "Cryptographic Entity-Origin Proof Signing",
            "compliance_guard": "Legal / SEC Disclosure Risk Profiling",
            "geo_crawl": "Geo-IP Citation Localization",
            "zero_party": "Zero-Party Data Exchange",
            "passage_scoring": "Passage-Level BERT Evaluator",
            "reddit_consensus": "Reddit & Forum Consensus Graph",
            "competitor_bert": "Competitor BERT-Vector Extraction",
            "schema_auditor": "Agentic API & Schema Protocol Auditor",
            "anchor_entropy": "Anchor-Text Entropy Boundary Predictor",
            "crawl_priority": "AI Crawler Re-Indexation Pinger",
            "ftc_compliance": "FTC & Sponsored-Mention Penalty Shield",
            "hreflang": "Cross-Border Hreflang Equity Balancer",
        }

        import time as _time

        async def run_feature(key, func):
            from backend.modules.base import breaker_allows, breaker_record
            _mstart = _time.time()
            _timeout = MODULE_TIMEOUTS.get(key, MODULE_TIMEOUT_SECS)
            if not breaker_allows(key):
                return key, {"feature_name": key, "status": "unavailable", "data_status": "unavailable",
                         "requires": "Live data source", "verified": False, "score": None,
                         "assessment": "circuit_open",
                         "recommendation": f"{MODULE_LABELS.get(key, key)} skipped: circuit open after 3 consecutive failures (5-min cooldown).",
                         "detailed_analysis": "Registry circuit-breaker open. No live call attempted; no data fabricated.",
                         "runtime_secs": 0.0}
            for _attempt in range(2):  # 1 retry with backoff
                try:
                    r = await asyncio.wait_for(func(brand, domain, client, db), timeout=_timeout)
                    r["runtime_secs"] = round(_time.time() - _mstart, 1)
                    r.setdefault("provider", r.get("method") or "free-tier")
                    _ok = str(r.get("status", "")).lower() in {"ok", "verified"}
                    breaker_record(key, _ok)
                    return key, r
                except asyncio.TimeoutError:
                    if _attempt == 0:
                        breaker_record(key, False)
                        await asyncio.sleep(1)
                        continue
                    r = {"feature_name": key, "status": "unavailable", "data_status": "unavailable",
                         "requires": "Live data source", "verified": False, "score": None,
                         "assessment": "no data",
                         "recommendation": f"{MODULE_LABELS.get(key, key)} exceeded {_timeout}s without returning live data. This is a real-time module; it reported no results rather than fabricating any.",
                         "detailed_analysis": f"No live data was produced within {_timeout}s for \"{MODULE_LABELS.get(key, key)}\". No numbers were fabricated — the module surfaced only what it could fetch in real time.",
                          "runtime_secs": round(_time.time() - _mstart, 1)}
                    breaker_record(key, False)
                    return key, r
                except Exception as e:
                    import traceback
                    from backend.modules.base import breaker_record as _br
                    _br(key, False)
                    r = {"error": str(e), "feature_name": key, "traceback": traceback.format_exc(),
                         "assessment": "error", "status": "error", "verified": False,
                         "recommendation": f"Feature encountered an error: {str(e)[:200]}",
                         "detailed_analysis": f"Error occurred during {key} analysis: {str(e)[:500]}.",
                         "runtime_secs": round(_time.time() - _mstart, 1)}
                    return key, r
            r = {"feature_name": key, "status": "unavailable", "data_status": "unavailable",
                 "requires": "Live data source", "verified": False, "score": None,
                 "assessment": "no data",
                 "recommendation": f"{MODULE_LABELS.get(key, key)} did not return live data.",
                 "detailed_analysis": "Retries exhausted; no numbers fabricated.",
                 "runtime_secs": round(_time.time() - _mstart, 1)}
            return key, r

        _run_start = _time.time()
        done_count = 0
        total = len(features)
        _update_progress(brand_id, status="running", total_modules=total, modules={}, job_id=job_id,
                         message="Collecting live evidence")

        BATCH_SIZE = 14
        for i in range(0, len(features), BATCH_SIZE):
            if brand_id in _cancelled_brands or (cancel_check and cancel_check()):
                _update_progress(brand_id, status="cancelled", message="Analysis cancelled by the workspace")
                return {"status": "cancelled", "brand_id": brand_id, "job_id": job_id}
            batch = features[i:i + BATCH_SIZE]
            batch_keys = [key for key, _func in batch]
            for key in batch_keys:
                mods = dict(_progress.get(brand_id, {}).get("modules", {}))
                mods[key] = {"status": "active", "runtime_secs": 0, "label": MODULE_LABELS.get(key, key)}
                _update_progress(brand_id, modules=mods)
            _update_progress(brand_id, current_module=batch[0][0], current_module_label=MODULE_LABELS.get(batch[0][0], batch[0][0]), module_index=done_count)
            tasks = [run_feature(key, func) for key, func in batch]
            batch_results = await asyncio.gather(*tasks)
            for key, result in batch_results:
                results["sections"][key] = result
                mods = dict(_progress.get(brand_id, {}).get("modules", {}))
                mods[key] = {"status": "done" if "error" not in result else "error",
                             "runtime_secs": result.get("runtime_secs"), "label": MODULE_LABELS.get(key, key)}
                _update_progress(brand_id, modules=mods)
            done_count += len(batch)
            elapsed = _time.time() - _run_start
            per_done = elapsed / done_count if done_count else 0
            eta = per_done * (total - done_count)
            _update_progress(brand_id, current_module=batch[0][0], current_module_label=MODULE_LABELS.get(batch[0][0], batch[0][0]),
                             module_index=done_count, elapsed_secs=round(elapsed, 1), eta_secs=round(eta, 1),
                             avg_per_module_secs=round(per_done, 1))
            if i + BATCH_SIZE < len(features):
                await asyncio.sleep(0.1)

        _update_progress(brand_id, status="completed", module_index=total, elapsed_secs=round(_time.time() - _run_start, 1),
                         eta_secs=0, current_module="", current_module_label="")

    results["completed_at"] = _now_utc()

    # ---- Enrich each section: verified sources, key findings, actions ----
    brand_name = results.get("brand", "")
    brand_domain = results.get("domain", "")
    brand_category = results.get("category", "technology")
    for key, section in results["sections"].items():
        if not isinstance(section, dict):
            continue

        # 1. Collect every real URL surfaced by the module, keeping only
        #    sources relevant to THIS brand.
        src_seen, raw_urls = set(), []

        def _collect(v):
            if isinstance(v, str):
                if v.startswith("http") and v not in src_seen:
                    src_seen.add(v)
                    raw_urls.append(v)
            elif isinstance(v, list):
                for it in v:
                    _collect(it)
            elif isinstance(v, dict):
                for kk, vv in v.items():
                    if kk in ("url", "href", "link", "wikipedia_url", "profile_url", "source_url") and isinstance(vv, str) and vv.startswith("http") and vv not in src_seen:
                        src_seen.add(vv)
                        raw_urls.append(vv)
                    else:
                        _collect(vv)

        _collect(section)
        cleaned = [normalize_search_url(u) for u in raw_urls if _source_keepable(normalize_search_url(u), brand_name, brand_domain, brand_category)]
        verified_srcs = []
        for u in dict.fromkeys(cleaned):
            low = u.lower()
            url_proven = (brand_domain and brand_domain in low) or (_brand_tokens(brand_name) and any(t in low for t in _brand_tokens(brand_name)))
            if url_proven or _title_matches(u, brand_name, brand_category):
                verified_srcs.append(u)
        if len(verified_srcs) < 2 and str(section.get("status", "")).lower() not in {"unavailable", "error"}:
            try:
                fallback_queries = [f'"{brand_name}"', f'"{brand_name}" {brand_category}', f'site:{brand_domain}']
                for q in fallback_queries[:1]:
                    res = await search_web(q, brand_name=brand_name, num=6)
                    if not is_verified(res):
                        continue
                    section["source_fallback_method"] = f"search_web relevance-verified fallback via {getattr(res, 'provider', 'provider unknown')}"
                    for r in res.value:
                        u = normalize_search_url(r.get("url", ""))
                        if not u or u in src_seen or not u.startswith("http"):
                            continue
                        low = u.lower()
                        url_proven = (brand_domain and brand_domain in low) or (_brand_tokens(brand_name) and any(t in low for t in _brand_tokens(brand_name)))
                        if url_proven or _title_matches(u, brand_name, brand_category):
                            verified_srcs.append(u)
                            src_seen.add(u)
            except Exception:
                pass
        source_rows = []
        try:
            from backend.services.source_verification import verify_source
            for u in verified_srcs[:5]:
                verified = await verify_source(client, u, brand_name, brand_domain)
                if verified.get("verified"):
                    source_rows.append({
                        "url": u,
                        "domain": extract_domain(u),
                        **verified,
                    })
        except Exception:
            source_rows = []
        section["sources"] = source_rows

        # 2. Key findings: every measured number + counted list signals (up to 12).
        #    Nothing is graded on invented thresholds — values are reported raw.
        _SKIP_KEYS = {"runtime_secs", "total_queries_tested", "simulation_runs",
                      "module_index", "brand_id", "total_modules"}
        findings = []
        numeric_fields = [(k, v) for k, v in section.items()
                          if isinstance(v, (int, float)) and not isinstance(v, bool)
                          and k not in _SKIP_KEYS]
        for k, v in numeric_fields[:12]:
            label = k.replace("_", " ").title()
            unit = "%" if (k.endswith("_pct") or k.endswith("_percent") or k.endswith("_percentage")) and abs(v) <= 100 else ""
            findings.append({"metric": label, "value": f"{round(v, 2)}{unit}", "unit": unit or None})
        # Counted list signals (e.g. hooks, opportunities, references surfaced).
        for k, v in section.items():
            if len(findings) >= 12:
                break
            if isinstance(v, list) and k not in _SKIP_KEYS and not k.startswith("_"):
                label = k.replace("_", " ").title()
                findings.append({"metric": f"{label} (count)", "value": str(len(v))})
        if not findings:
            findings.append({"metric": "Module status", "value": str(section.get("assessment", "analyzed")).title()})
        section["findings"] = findings

        # 2b. Evidence table: each finding + what it literally means. Directional
        #     language is used ONLY where semantics are certain (zero-count =
        #     none detected in the live window). No invented benchmarks.
        def _reading(metric_key: str, raw_value) -> str:
            mk = metric_key.lower()
            if section.get("status") == "unavailable":
                return "Not measurable — live source unavailable (see requires field)."
            if isinstance(raw_value, (int, float)) and raw_value == 0 and any(
                    w in mk for w in ("toxic", "suspicious", "broken", "error", "risk", "penalt")):
                return "Zero instances detected in the live window — nothing flagged."
            if "count" in mk and isinstance(raw_value, str) and raw_value.strip() == "0":
                return "No live instances surfaced in this run's search window."
            return "Observed live at retrieval time (see retrieved_at) — raw measured value, not modeled."

        evidence = []
        for k, v in numeric_fields[:12]:
            if isinstance(v, bool):
                continue
            evidence.append({"signal": k.replace("_", " ").title(),
                             "observed": round(v, 3) if isinstance(v, float) else v,
                             "reading": _reading(k, v)})
        section["evidence_table"] = evidence[:12]

        # 2c. Limitations derived from this section's own real conditions.
        limitations: list[str] = []
        if section.get("status") == "unavailable":
            limitations.append(f"Blocked: {section.get('requires', 'live source not configured')}.")
            if section.get("reason"):
                limitations.append(str(section.get("reason"))[:220])
        else:
            nsrc = len(section.get("sources") or [])
            if nsrc < 3:
                limitations.append(
                    f"Thin source window ({nsrc} verified URLs) — treat as directional; "
                    "re-run to widen coverage before acting.")
            method_tag_lim = str(section.get("method") or "")
            if ("bing" in method_tag_lim or "duckduckgo" in method_tag_lim or "ddgs" in method_tag_lim) \
                    and "serpapi" not in method_tag_lim:
                limitations.append(
                    "Free-tier search depth (no SERP API key): result counts are floor "
                    "observations, not exhaustive crawls.")
            nulls = [k for k in ("avg_sentiment", "citation_rate", "revenue_projection")
                     if k in section and section[k] is None]
            if nulls:
                limitations.append(
                    f"Not measurable without an LLM provider key: {', '.join(nulls)}. "
                    "Reported as null, never estimated.")
            try:
                if float(section.get("runtime_secs") or 0) > 60:
                    limitations.append("Long runtime reflects live-web latency, not cached data.")
            except Exception:
                pass
        section["limitations"] = limitations

        # 2d. Deterministic confidence from observable coverage (formula disclosed
        #     in methodology; no hidden scoring).
        if section.get("status") in ("unavailable", "error"):
            confidence = 0.0
        else:
            confidence = 0.6
            nsrc_c = len(section.get("sources") or [])
            if nsrc_c >= 2:
                confidence += 0.1
            if nsrc_c >= 5:
                confidence += 0.1
            if any(p in str(section.get("method") or "") for p in ("serpapi", "ahrefs", "wikidata", "rdap")):
                confidence += 0.05
            confidence = round(min(confidence, 0.95), 2)
            if nsrc_c == 0:
                confidence = min(confidence, 0.5)
                limitations.append("No verifiable URL was attached to this module in this run — confidence capped at 0.5.")
        section["confidence"] = confidence

        # 3. Prioritized next steps (P1 = do first) + backward-compatible actions.
        rec = section.get("recommendation")
        steps: list[str] = []
        if isinstance(rec, str) and rec:
            steps = [s.strip() for s in rec.split(".") if len(s.strip()) > 25][:8]
            if not steps:
                steps = [rec.strip()[:300]]
        next_steps = []
        if section.get("status") == "unavailable" and section.get("requires"):
            next_steps.append({"step": f"Configure {section.get('requires')} to unlock this module "
                                       "with live data (until then it stays honestly unavailable).",
                               "priority": "P1"})
        for i, s in enumerate(steps):
            prio = "P1" if i < 2 else ("P2" if i < 5 else "P3")
            next_steps.append({"step": s, "priority": prio})
        section["next_steps"] = next_steps[:9]
        section["actions"] = steps[:8]

        # 3b. Executive takeaway: plain-language verdict built ONLY from measured fields.
        fname = str(section.get("feature_name") or key)
        method_tag = str(section.get("method") or "live_signal_collection")
        rt = section.get("retrieved_at") or results.get("completed_at", "")
        rts = section.get("runtime_secs", "?")
        nsrc_t = len(section.get("sources") or [])
        if section.get("status") == "unavailable":
            section["executive_takeaway"] = (
                f"{fname} for {brand_name} could not run ({section.get('requires', 'no live source')}). "
                f"No numbers were fabricated — {str(section.get('reason') or section.get('detailed_analysis') or 'source unavailable')[:200]}"
            )
        elif section.get("status") == "error":
            section["executive_takeaway"] = (
                f"{fname} for {brand_name} errored during the live run "
                f"({str(section.get('error', 'unknown error'))[:160]}). Re-run to retry; "
                "nothing was estimated in its place.")
        else:
            top = ""
            if findings:
                top = f" Headline measurement: {findings[0].get('metric')} = {findings[0].get('value')}."
            section["executive_takeaway"] = (
                f"{fname} for {brand_name}: {section.get('assessment', 'analyzed')}. "
                f"Measured live in {rts}s via {method_tag.replace('_', ' ')} "
                f"({nsrc_t} verified sources, retrieved {rt}).{top} "
                f"Confidence {confidence} (coverage-based, see methodology)."
            )

        # 4. Full methodology: collection + verification + confidence formula + limits.
        meas = []
        for item in (section.get("findings", []) or [])[:6]:
            if isinstance(item, dict):
                meas.append(f"{item.get('metric', 'metric')}={item.get('value', 'n/a')}")
        meas_txt = "; ".join(meas) or "no numeric metric measured"
        lim_txt = " ".join(limitations) if limitations else "No blocking limitations observed in this run."
        section["methodology"] = (
            f"{fname}: (1) Collection — live signals for {brand_name} gathered in real time via "
            f"{method_tag.replace('_', ' ')} at {rt} (runtime {rts}s). Measured: {meas_txt}. "
            f"(2) Verification — every reported URL passed brand-relevance gating and is listed under "
            f"sources ({nsrc_t} verified); modules lacking a live source report 'unavailable' instead of "
            f"fabricating numbers. (3) Confidence {confidence} = base 0.6 +0.1 (2+ sources) +0.1 (5+ sources) "
            f"+0.05 (premium provider), capped 0.95; 0.0 when unavailable/error. "
            f"(4) Limitations — {lim_txt}"
        )

    for _key, _section in list(results["sections"].items()):
        stamp_evidence_contract(_section, _key)

    results["status"] = "completed"
    sections = results["sections"]

    # ---- v2026.3 governance enforcement (risk slider actually blocks tactics) ----
    try:
        from backend.services.governance import risk_config_for, gate_tactics, anchor_warnings, filter_outreach
        from backend.services.brand_config import brand_config_for as _bcf_gov
        _bcfg = _bcf_gov(brand_id)
        _gov = risk_config_for({"governance": {
            "risk_score": (_bcfg.get("risk_score", 30) if isinstance(_bcfg, dict) else 30),
            "max_outreach_per_day": (_bcfg.get("max_outreach_per_day", 10) if isinstance(_bcfg, dict) else 10),
            "blocked_domains": (_bcfg.get("blocked_domains", []) if isinstance(_bcfg, dict) else []),
            "blocked_topics": (_bcfg.get("blocked_topics", []) if isinstance(_bcfg, dict) else []),
        }})
        _tactics = ["expired_domain", "pbn", "guest_post", "digital_pr", "unlinked_outreach",
                    "podcast_pitch", "data_study"]
        _gate = gate_tactics(_tactics, _gov["risk_score"])
        _anchor_sec = sections.get("anchor_entropy", {}) if isinstance(sections.get("anchor_entropy"), dict) else {}
        _warns = anchor_warnings(float(_anchor_sec.get("commercial_ratio", 0) or 0),
                                 float(_anchor_sec.get("top_domain_share", 0) or 0))
        # Filter PR outreach drafts pre-send
        _pr_sec = sections.get("pr_hooks", {})
        if isinstance(_pr_sec, dict) and isinstance(_pr_sec.get("hooks"), list):
            try:
                _pr_sec["hooks"] = filter_outreach(
                    [{"outlet": h.get("target_outlet", ""), "topic": h.get("hook", ""), **h}
                     for h in _pr_sec["hooks"]], _gov)[:20]
            except Exception:
                pass
        results["governance"] = {"config": _gov, "tactic_gate": _gate,
                                 "anchor_warnings": _warns,
                                 "policy": "risk<40 blocks expired/PBN/paid; outreach capped + blocked domains/topics enforced."}
    except Exception as _e:
        results["governance"] = {"status": "error", "reason": str(_e)[:200]}

    # ---- Composite score: average ONLY the metrics that were actually measured ----
    def _num(section, key):
        if not isinstance(section, dict):
            return None
        if section.get("status") == "unavailable":
            return None
        v = section.get(key)
        return v if isinstance(v, (int, float)) and not isinstance(v, bool) else None

    _UNIT_SCALE_KEYS = {"citation_rate", "conversion_rate", "avg_sentiment",
                        "share_of_search_branded_query", "normalized_entropy"}
    _raw_parts = [
        ("citation_rate", _num(sections.get("llm_perception"), "citation_rate")),
        ("conversion_rate", _num(sections.get("unlinked_citations"), "conversion_rate")),
        ("health_score", _num(sections.get("link_poisoning"), "health_score")),
        ("avg_sentiment", _num(sections.get("consensus"), "avg_sentiment")),
        ("aeo_score", _num(sections.get("aeo"), "aeo_score")),
        ("share_of_search_branded_query", _num(sections.get("revenue_sim"), "share_of_search_branded_query")),
        ("normalized_entropy", _num(sections.get("anchor_entropy"), "normalized_entropy")),
        ("triple_coverage_pct", _num(sections.get("kg_arbitrage"), "triple_coverage_pct")),
        ("schema_score", _num(sections.get("schema_auditor"), "schema_score")),
        ("crawl_priority_score", _num(sections.get("crawl_priority"), "crawl_priority_score")),
    ]
    score_parts = []
    for _name, _v in _raw_parts:
        if _v is None:
            continue
        score_parts.append(_v * 100 if _name in _UNIT_SCALE_KEYS and abs(_v) <= 1.5 else _v)
    overall_score = round(sum(score_parts) / len(score_parts), 1) if score_parts else None
    _score_normalization = (
        "All composite inputs are normalized to 0-100 before averaging. "
        "0-1 signals (rates, sentiment, entropy, share) are multiplied by 100; raw fields remain unmodified."
    )

    def _val(key, metric, default=None):
        s = sections.get(key, {})
        if not isinstance(s, dict) or s.get("status") == "unavailable":
            return default
        return s.get(metric, default)

    # Grade + coverage transparency (2026-09 fix: grade was always null and
    # scores with different denominators looked comparable when they are not).
    def _grade(score):
        if score is None:
            return None
        if score >= 80:
            return "A"
        if score >= 65:
            return "B"
        if score >= 50:
            return "C"
        if score >= 35:
            return "D"
        return "F"

    _n_ok = len([s for s in sections.values() if isinstance(s, dict) and s.get("status") == "ok"])
    _n_un = len([s for s in sections.values() if isinstance(s, dict) and s.get("status") == "unavailable"])
    _n_er = len([s for s in sections.values() if isinstance(s, dict) and s.get("status") == "error"])
    # ---- v2026.3 Entity Authority (replaces DA-clone hero) + explainable vector + proxy SoV ----
    try:
        from backend.services.entity_authority import compute_entity_authority
        from backend.services.vector_explain import vector_index as _vi
        _kg = _val("kg_arbitrage", "triple_coverage_pct")
        _kg01 = (_kg / 100.0) if isinstance(_kg, (int, float)) else None
        _aeo = _val("aeo", "aeo_score")
        _aeo01 = (_aeo / 100.0) if isinstance(_aeo, (int, float)) and _aeo <= 100 else (_aeo if isinstance(_aeo, (int, float)) else None)
        _cit = _val("llm_perception", "citation_rate")
        _vec = _val("vector_mapping", "avg_cosine_similarity")
        _sameas = None
        try:
            _sameas_n = len(((sections.get("kg_arbitrage", {}) or {}).get("sameas") or []))
            _sameas = min(1.0, _sameas_n / 5.0) if _sameas_n else None
        except Exception:
            pass
        _entity = compute_entity_authority({"kg_coverage": _kg01, "sameas": _sameas,
                                            "citation_rate": _cit, "aeo": _aeo01, "vector": _vec})
        try:
            _vec_expl = _vi(str((_val("vector_mapping", "brand_corpus") or brand_name))[:2000],
                            str((_val("vector_mapping", "seed_corpus") or brand_category))[:2000],
                            [c.get("name") for c in ((_bcfg.get("competitors", []) or []) if isinstance(_bcfg, dict) else []) if isinstance(c, dict)][:4])
        except Exception:
            _vec_expl = {"index_0_100": results["summary"].get("topical_vector_distance_index") if "summary" in results else None}
    except Exception:
        _entity, _vec_expl = {"entity_authority_0_100": overall_score, "grade": _grade(overall_score),
                              "verdict": "Fallback: legacy composite (entity inputs unavailable).",
                              "formula": "fallback", "inputs_used": {}, "inputs_missing": ["all"]}, {}
    results["summary"] = {
        "overall_score": overall_score,
        # v2026.3: hero metric renamed — Entity Authority with sub-scores, not a DA clone.
        "entity_authority": _entity.get("entity_authority_0_100"),
        "entity_grade": _entity.get("grade"),
        "entity_verdict": _entity.get("verdict"),
        "entity_inputs": _entity.get("inputs_used"),
        "entity_missing": _entity.get("inputs_missing"),
        "vector_explain": _vec_expl,
        "grade": _grade(overall_score),
        # Fixed 10-metric denominator so scores stay comparable: null metrics
        # are excluded from the average but counted here for transparency.
        "score_metrics_used": len(score_parts),
        "score_metrics_total": 10,
        "score_coverage_note": (
            f"Average of {len(score_parts)}/10 fixed score metrics actually measured. "
            f"Unmeasured metrics contribute nothing (never zero-filled or fabricated)."
        ),
        "score_normalization_note": _score_normalization,
        "total_mentions": _val("unlinked_citations", "total_mentions_found"),
        "unlinked_opportunities": _val("unlinked_citations", "unlinked_count"),
        "backlink_health": _val("link_poisoning", "health_score"),
        "toxic_backlinks": _val("link_poisoning", "toxic_count"),
        "rag_citation_rate": _val("llm_perception", "citation_rate"),
        "kg_coverage": _val("kg_arbitrage", "triple_coverage_pct"),
        "vector_similarity": _val("vector_mapping", "avg_cosine_similarity"),
        "sentiment": _val("consensus", "avg_sentiment"),
        "pbn_risk": _val("pbn_detector", "suspicious_count"),
        "anchor_entropy": _val("anchor_entropy", "normalized_entropy"),
        "llm_citation_rate": _val("llm_perception", "citation_rate"),
        "aeo_score": _val("aeo", "aeo_score"),
        "share_of_search": _val("revenue_sim", "share_of_search_branded_query"),
        "pr_hooks_generated": _val("pr_hooks", "hook_count"),
        "podcast_opportunities": _val("podcast_video", "opportunity_count"),
        "github_references": _val("github_citations", "github_references"),
        # ---- Output 1 (Boardroom) depth: Topical Vector Distance Index 0-100 ----
        # Converts avg competitor cosine similarity into a spatial authority score:
        # 100 = maximally co-located with market seed nodes, 0 = isolated.
        # Null-safe: None when vector_mapping is unavailable (never zero-filled).
        "topical_vector_distance_index": (
            round(_val("vector_mapping", "avg_cosine_similarity") * 100, 1)
            if isinstance(_val("vector_mapping", "avg_cosine_similarity"), (int, float)) else None
        ),
        # ---- Output 1 (Boardroom) depth: LLM Citation Share-of-Voice matrix ----
        # Brand citation rate vs each tracked competitor from live LLM answers.
        # v2026.3: free proxy_sov_free always computed alongside keyed matrix.
        "llm_citation_sov": (
            {"brand": _val("llm_perception", "citation_rate"),
             "note": "Brand citation rate across live LLM answers; competitor comparison "
                     "requires per-competitor LLM polling (enable OPENAI/PERPLEXITY key)."}
            if _val("llm_perception", "citation_rate") is not None else None
        ),
        "proxy_sov_free": None,  # filled by extended modules below (real searches, labeled proxy)
        "features_analyzed": len(features),
        "modules_unavailable": _n_un,
        "modules_ok": _n_ok,
        "modules_error": _n_er,
        "confidence_avg": (
            round(sum(s.get("confidence", 0) for s in sections.values()
                      if isinstance(s, dict) and s.get("status") == "ok")
                  / max(len([s for s in sections.values()
                             if isinstance(s, dict) and s.get("status") == "ok"]), 1), 3)
        ),
        "generated_at": results.get("completed_at"),
        "engine": settings.APP_VERSION,
        "realtime_note": "Live on-demand audit: every metric was collected live during this run (see per-module retrieved_at). "
                         "Search-result disk cache is 7-day TTL for provider reliability; re-run refreshes stale legs. "
                         "Continuously-monitored tracking requires SCHEDULE_ENABLED=true re-runs. "
                         "Nothing is cached long-term or projected except explicitly labeled projections.",
    }

    # ---- v2026.3 extended modules 36-42 (best-effort, never fail the core 35) ----
    try:
        from backend.modules.extended import EXTENDED as _EXT
        from backend.services.brand_config import brand_config_for as _bcf
        _bcfg2 = _bcf(brand_id)
        for _fn in _EXT:
            try:
                _mod = await asyncio.wait_for(_fn(brand_id, _bcfg2 or {}), timeout=75)
                _k = _mod.get("key", _fn.__name__)
                if not isinstance(_mod, dict):
                    continue
                _mod.setdefault("feature_name", _k)
                _mod.setdefault("retrieved_at", _now_utc())
                _mod.setdefault("method", "extended module live probe")
                _mod.setdefault("sources", [])
                _mod.setdefault("findings", [])
                _mod.setdefault("limitations", [])
                _mod.setdefault("confidence", 0.5 if str(_mod.get("status", "")).lower() == "ok" else 0.0)
                _mod.setdefault("executive_takeaway", str(_mod.get("assessment") or _mod.get("recommendation") or "Extended module measured live; open evidence for raw payload."))
                _mod.setdefault("methodology", "Extended module: live probe executed after the core 35 modules. Confidence is coverage-based; limitations list missing sources.")
                _score = _mod.get("score")
                _mod["score"] = _score if isinstance(_score, (int, float)) and not isinstance(_score, bool) else None
                stamp_evidence_contract(_mod, _k)
                # store under sections so Appendix A + progress stay uniform
                results["sections"][_k] = _mod
                if _k == "proxy_sov" and _mod.get("status") == "ok":
                    results["summary"]["proxy_sov_free"] = _mod.get("metrics")
            except Exception:
                continue
        _all_sections = results["sections"]
        results["summary"]["features_analyzed"] = len(_all_sections)
        results["summary"]["modules_ok"] = len([s for s in _all_sections.values() if isinstance(s, dict) and s.get("status") == "ok"])
        results["summary"]["modules_unavailable"] = len([s for s in _all_sections.values() if isinstance(s, dict) and s.get("status") == "unavailable"])
        results["summary"]["modules_error"] = len([s for s in _all_sections.values() if isinstance(s, dict) and s.get("status") == "error"])
        results["summary"]["extended_modules"] = len(_EXT)
    except Exception:
        pass

    os.makedirs("data/analysis_results", exist_ok=True)
    _latest = f"data/analysis_results/{brand_id}_latest.json"
    # v2026.3 run-over-run snapshots: archive previous latest before overwrite (cap 10).
    try:
        if storage.exists(_latest):
            import shutil as _sh
            _snap_dir = f"data/run_snapshots/{brand_id}"
            os.makedirs(_snap_dir, exist_ok=True)
            _stamp = (results.get("completed_at") or _now_utc()).replace(":", "-")
            _old = storage.get_json(_latest)
            storage.put_json(os.path.join(_snap_dir, f"{_stamp}.json"), _old)
            _snaps = sorted(storage.list_keys(_snap_dir))
            for _old in _snaps[:-10]:
                storage.delete(_old)
    except Exception:
        pass
    storage.put_json(_latest, results)

    # v2026.3 regression alerts: KG drop / error spike vs previous snapshot -> webhooks.
    try:
        from backend.api.multi_brand import fire_alerts as _fire
        _summ = results.get("summary", {}) if isinstance(results.get("summary"), dict) else {}
        _regs = []
        try:
            _snap_dir = f"data/run_snapshots/{brand_id}"
            if os.path.isdir(_snap_dir) and sorted(os.listdir(_snap_dir)):
                _prev = json.load(open(os.path.join(_snap_dir, sorted(os.listdir(_snap_dir))[-1]),
                                       encoding="utf-8", errors="replace"))
                _ps = _prev.get("summary", {}) if isinstance(_prev.get("summary"), dict) else {}
                if isinstance(_ps.get("kg_coverage"), (int, float)) and isinstance(_summ.get("kg_coverage"), (int, float)):
                    if _summ["kg_coverage"] < _ps["kg_coverage"] - 10:
                        _regs.append(f"KG coverage regression {_ps['kg_coverage']} -> {_summ['kg_coverage']}")
                if isinstance(_ps.get("modules_error"), int) and isinstance(_summ.get("modules_error"), int):
                    if _summ["modules_error"] > _ps["modules_error"]:
                        _regs.append(f"module errors up {_ps['modules_error']} -> {_summ['modules_error']}")
        except Exception:
            pass
        await _fire(brand_id, {"overall_score": _summ.get("overall_score"),
                               "entity_authority": _summ.get("entity_authority"),
                               "regressions": _regs})
    except Exception:
        pass

    return results


@router.post("/run")
async def run_analysis(req: AnalysisRequest, db: Session = Depends(get_db), context=Depends(tenant_context)):
    """Blocking run — deprecated. Prefer POST /run-async (non-blocking, poll /progress/{brand_id}).

    Blocking 60-180s holds a Render/worker connection and can hit proxy timeouts.
    This endpoint is kept for scripts/CI only; UI must use /run-async.
    """
    from fastapi.responses import JSONResponse
    _require_brand_tenant(db, req.brand_id, context)
    results = await run_full_analysis(req.brand_id, db)
    if "error" in results:
        raise HTTPException(status_code=400, detail=results["error"])
    resp = JSONResponse(content=results)
    resp.headers["X-Deprecated"] = "POST /api/v1/analysis/run is deprecated; use POST /api/v1/analysis/run-async + GET /api/v1/analysis/progress/{brand_id}"
    resp.headers["Sunset"] = "2026-12-31"
    return resp


# ---- Non-blocking background jobs (fixes blocking POST /run) ----
# run-async returns immediately with job_id; poll /progress/{brand_id} or /job/{job_id}.
# Uses asyncio tasks (no Redis required). For multi-worker scale, plug Celery/Redis here.
_jobs: dict[str, dict] = {}
_cancelled_brands: set[int] = set()


def _job_id_for(brand_id: int) -> str:
    import uuid
    return f"{brand_id}-{uuid.uuid4().hex[:8]}"


async def _run_job(job_id: str, brand_id: int):
    from backend.core.database import SessionLocal
    _jobs[job_id] = {"job_id": job_id, "brand_id": brand_id, "status": "running",
                     "started_at": _now_utc(), "error": None}
    db = SessionLocal()
    try:
        results = await run_full_analysis(brand_id, db, job_id=job_id)
        status = "cancelled" if results.get("status") == "cancelled" else "completed"
        _jobs[job_id].update({"status": status, "completed_at": _now_utc(),
                              "overall_score": (results.get("summary") or {}).get("overall_score")})
        job_queue.set_job(job_id, _jobs[job_id])
    except Exception as e:  # noqa: BLE001
        _jobs[job_id].update({"status": "failed", "completed_at": _now_utc(), "error": str(e)[:500]})
        job_queue.set_job(job_id, _jobs[job_id])
        try:
            _update_progress(brand_id, status="failed")
        except Exception:
            pass
    finally:
        try:
            db.close()
        except Exception:
            pass


@router.post("/run-async")
async def run_analysis_async(req: AnalysisRequest, db: Session = Depends(get_db), context=Depends(tenant_context)):
    _require_brand_tenant(db, req.brand_id, context)
    job_id = _job_id_for(req.brand_id)
    _cancelled_brands.discard(req.brand_id)
    job_queue.clear_cancellation(req.brand_id)
    _update_progress(req.brand_id, status="queued", current_module="queued",
                     current_module_label="Queued — background worker starting", job_id=job_id)
    if not job_queue.enqueue_analysis(job_id, req.brand_id):
        asyncio.create_task(_run_job(job_id, req.brand_id))
    return {"job_id": job_id, "brand_id": req.brand_id, "status": "queued",
            "poll": f"/api/v1/analysis/progress/{req.brand_id}", "job": f"/api/v1/analysis/job/{job_id}"}


@router.post("/cancel/{brand_id}")
def cancel_analysis(brand_id: int, db: Session = Depends(get_db), context=Depends(tenant_context)):
    _require_brand_tenant(db, brand_id, context)
    _cancelled_brands.add(brand_id)
    job_queue.cancel_brand(brand_id)
    _update_progress(brand_id, status="cancelled", message="Cancellation requested")
    return {"status": "cancelled", "brand_id": brand_id}


@router.get("/job/{job_id}")
def get_job(job_id: str, db: Session = Depends(get_db), context=Depends(tenant_context)):
    job = job_queue.get_job(job_id) or _jobs.get(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    _require_brand_tenant(db, int(job["brand_id"]), context)
    return job


@router.get("/provider-status")
def get_provider_status():
    """Which providers are configured (booleans only — never leaks secrets)."""
    try:
        from backend.services.providers import provider_status
        from config.settings import settings as _s
        status = provider_status()
        return {"providers": status,
                "configured": _s.configured_providers,
                "strict_single_token": bool(getattr(_s, "STRICT_SINGLE_TOKEN_BRANDS", True)),
                "retrieved_at": _now_utc()}
    except Exception as e:  # noqa: BLE001
        raise HTTPException(status_code=500, detail=str(e)[:300])


from backend.services.deliverables_builder import build_deliverables  # noqa: F401
from backend.services.analysis_export import export_results as _export_results


@router.get("/export/{brand_id}")
def export_results(brand_id: int, format: str = "json", db: Session = Depends(get_db), context=Depends(tenant_context)):
    """Export latest results as json / csv / pdf (delegated to services.analysis_export)."""
    _require_brand_tenant(db, brand_id, context)
    return _export_results(brand_id, format)


@router.get("/deliverables/{brand_id}")
def get_deliverables(brand_id: int, db: Session = Depends(get_db), context=Depends(tenant_context)):
    """Composed Tool Outputs (all 5 deliverables) as JSON for the UI layer."""
    _require_brand_tenant(db, brand_id, context)
    path = f"data/analysis_results/{brand_id}_latest.json"
    if not storage.exists(path):
        raise HTTPException(status_code=404, detail="No analysis yet. POST /run first.")
    data = storage.get_json(path)
    return build_deliverables(data)


@router.get("/progress/{brand_id}")
def get_analysis_progress(brand_id: int, db: Session = Depends(get_db), context=Depends(tenant_context)):
    _require_brand_tenant(db, brand_id, context)
    if brand_id in _progress:
        return _progress[brand_id]
    if os.path.exists(_progress_path(brand_id)):
        try:
            with open(_progress_path(brand_id), "r", encoding="utf-8", errors="replace") as f:
                return json.load(f)
        except Exception:
            pass
    return {"status": "idle", "brand_id": brand_id, "module_index": 0, "total_modules": 35}


@router.get("/results/{brand_id}")
def get_analysis_results(brand_id: int, db: Session = Depends(get_db), context=Depends(tenant_context)):
    _require_brand_tenant(db, brand_id, context)
    path = f"data/analysis_results/{brand_id}_latest.json"
    if not storage.exists(path):
        return {"status": "no_results", "message": "No analysis yet."}
    return storage.get_json(path)


def _run_row(brand_id: int, run_id: str, path: str, kind: str) -> dict:
    try:
        data = storage.get_json(path)
    except Exception:
        data = {}
    summary = data.get("summary", {}) if isinstance(data.get("summary"), dict) else {}
    return {
        "job_id": run_id,
        "id": run_id,
        "brand_id": brand_id,
        "brand_name": data.get("brand") or data.get("brand_name"),
        "status": data.get("status") or ("completed" if summary else "unknown"),
        "created_at": data.get("completed_at") or data.get("started_at"),
        "score": summary.get("overall_score"),
        "entity_authority": summary.get("entity_authority"),
        "modules": len(data.get("sections", {}) or {}),
        "kind": kind,
    }


@router.get("/runs")
def list_analysis_runs(brand_id: int | None = None, db: Session = Depends(get_db), context=Depends(tenant_context)):
    """List latest + archived run snapshots for the Runs & Deltas surface."""
    rows: list[dict] = []
    brand_ids: list[int] = []
    if brand_id:
        _require_brand_tenant(db, brand_id, context)
        brand_ids = [brand_id]
    else:
        root = "data/run_snapshots"
        if os.path.isdir(root):
            for name in os.listdir(root):
                if name.isdigit():
                    bid = int(name)
                    if db.query(Brand).filter(
                        Brand.id == bid,
                        Brand.tenant_id == context.tenant_id,
                    ).first():
                        brand_ids.append(bid)
        results_dir = "data/analysis_results"
        if os.path.isdir(results_dir):
            for name in os.listdir(results_dir):
                if name.endswith("_latest.json") and name[:-12].isdigit():
                    bid = int(name[:-12])
                    if bid not in brand_ids and db.query(Brand).filter(
                        Brand.id == bid,
                        Brand.tenant_id == context.tenant_id,
                    ).first():
                        brand_ids.append(bid)
    for bid in brand_ids:
        latest = f"data/analysis_results/{bid}_latest.json"
        if os.path.exists(latest):
            rows.append(_run_row(bid, f"{bid}:latest", latest, "latest"))
        snap_dir = f"data/run_snapshots/{bid}"
        if os.path.isdir(snap_dir):
            for name in sorted(os.listdir(snap_dir), reverse=True):
                if not name.endswith(".json"):
                    continue
                stem = name[:-5]
                rows.append(_run_row(bid, f"{bid}:{stem}", os.path.join(snap_dir, name), "snapshot"))
    rows.sort(key=lambda r: str(r.get("created_at") or ""), reverse=True)
    return rows[:50]


@router.get("/runs/{run_id}")
def get_analysis_run(run_id: str, db: Session = Depends(get_db), context=Depends(tenant_context)):
    """Inspect one snapshot by opaque run id (brand_id:latest / brand_id:stamp)."""
    if ":" not in run_id:
        raise HTTPException(status_code=400, detail="run_id must be brand_id:snapshot")
    bid_raw, name = run_id.split(":", 1)
    if not bid_raw.isdigit():
        raise HTTPException(status_code=400, detail="run_id brand must be numeric")
    bid = int(bid_raw)
    _require_brand_tenant(db, bid, context)
    if name == "latest":
        path = f"data/analysis_results/{bid}_latest.json"
    else:
        safe_name = os.path.basename(name)
        path = os.path.join("data/run_snapshots", str(bid), f"{safe_name}.json")
    if not storage.exists(path):
        raise HTTPException(status_code=404, detail="Run not found")
    data = storage.get_json(path)
    summary = data.get("summary", {}) if isinstance(data.get("summary"), dict) else {}
    return {
        "job_id": run_id,
        "brand_id": bid,
        "status": data.get("status") or "completed",
        "started_at": data.get("started_at"),
        "completed_at": data.get("completed_at"),
        "score": summary.get("overall_score"),
        "summary": summary,
        "sections": data.get("sections", {}),
        "artifacts": {
            "pdf": f"/api/v1/analysis/export/{bid}?format=pdf",
            "csv": f"/api/v1/analysis/export/{bid}?format=csv",
            "json": f"/api/v1/analysis/export/{bid}?format=json",
        },
    }


@router.get("/status/{brand_id}")
def get_analysis_status(brand_id: int, db: Session = Depends(get_db), context=Depends(tenant_context)):
    _require_brand_tenant(db, brand_id, context)
    path = f"data/analysis_results/{brand_id}_latest.json"
    if not storage.exists(path):
        return {"status": "idle"}
    data = storage.get_json(path)
    return {"status": data.get("status", "unknown"), "started_at": data.get("started_at"), "completed_at": data.get("completed_at")}
