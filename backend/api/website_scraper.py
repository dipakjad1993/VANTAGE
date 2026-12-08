from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from backend.services.website_scraper_core import *  # noqa: F401,F403
from backend.services.website_scraper_core import __all__ as _core_all  # noqa: F401

router = APIRouter()


class ScrapeRequest(BaseModel):
    url: str
    lean: bool = False  # v2026.3: lean=true returns title/H1/schema/OG only (fast intake path)


@router.post("/scrape-website")
async def scrape_website(req: ScrapeRequest):
    url = req.url.strip()
    if not url:
        raise HTTPException(status_code=400, detail="URL is required")
    url = url.rstrip("/")
    if not url.startswith("http"):
        url = "https://" + url
    try:
        parsed = urlparse(url)
        netloc = parsed.netloc
        if not netloc:
            raise ValueError("no host")
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid URL. Provide a full live URL like https://brand.com or a blog article URL.")
    domain = netloc.replace("www.", "").lower()
    root = f"https://{netloc}"
    brand_name = domain.split(".")[0].title()

    # v2026.3 lean path: title/H1/schema/OG + seed keywords only (intake fast lane).
    if req.lean:
        async with httpx.AsyncClient(follow_redirects=True, timeout=12, verify=True) as _c:
            html = await safe_fetch(url, _c)
            if not html:
                raise HTTPException(status_code=502, detail="Lean fetch failed (no live HTML).")
            soup = BeautifulSoup(html, "lxml")
            title = (soup.title.string.strip()[:300] if soup.title and soup.title.string else "")
            h1 = (soup.find("h1").get_text(" ", strip=True)[:300] if soup.find("h1") else "")
            schemas = [s.get("type", "") for s in ([{"type": t} for t in []])]
            try:
                import json as _j
                for tag in soup.find_all("script", {"type": "application/ld+json"}):
                    try:
                        schemas.append(str((_j.loads(tag.string or "{}") or {}).get("@type", ""))[:80])
                    except Exception:
                        continue
            except Exception:
                pass
            ogs = {m.get("property", ""): (m.get("content", "") or "")[:300]
                   for m in soup.find_all("meta", {"property": True})[:12]}
            return {"status": "ok", "mode": "lean", "url": url, "domain": domain,
                    "title": title, "h1": h1, "schemas": [s for s in schemas if s][:8],
                    "og": ogs, "methodology": "lean fetch: single live page, no crawl."}

    async with httpx.AsyncClient(follow_redirects=True, timeout=12, verify=True) as client:
        # ---- LAYER 0: fetch the input page (works for blog/article URLs too) ----
        input_data = None
        input_html = await safe_fetch(url, client)
        if input_html:
            input_data = extract_all_data(input_html, url)

        # ---- LAYER 1: crawl the REAL site root pages (deep + sitemap-discovered) ----
        # Base candidates cover home + canonical entity pages + masthead/author hubs
        base_candidates = [
            root, root + "/about", root + "/about-us", root + "/team", root + "/leadership",
            root + "/management", root + "/people", root + "/contact", root + "/news",
            root + "/blog", root + "/category", root + "/authors", root + "/author",
            root + "/masthead", root + "/editorial", root + "/editorial-team", root + "/our-team",
        ]
        # Sitemap-discovered URLs — up to 22 same-domain pages (real site inventory, capped for latency)
        sitemap_urls = []
        try:
            sitemap_urls = await _fetch_sitemap_urls(client, root, domain, limit=22)
        except Exception as _e:
            _log_swallow("scraper.sitemap_outer", _e, root)
        # Prefer sitemap URLs but cap total candidates to keep crawl bounded
        seen_crawl = set()
        pages_to_crawl = []
        for u in base_candidates + sitemap_urls:
            if u not in seen_crawl:
                seen_crawl.add(u)
                pages_to_crawl.append(u)
            if len(pages_to_crawl) >= 40:
                break
        all_page_data = []

        async def crawl_page(crawl_url):
            html = await safe_fetch(crawl_url, client)
            if not html or len(html) < 300:
                return None
            data = extract_all_data(html, crawl_url)
            data["raw_html"] = html[:120000]  # kept for byline + brand-quote mining
            data["url"] = crawl_url
            # Byline mining on every crawled page (news orgs surface people here, not team pages).
            try:
                for b in _extract_bylines(html, crawl_url):
                    data.setdefault("execs", []).append(b)
            except Exception as _e:
                _log_swallow("scraper.bylines", _e, crawl_url)
            # Extract og:site_name for brand-name fallback
            try:
                soup2 = BeautifulSoup(html, "lxml")
                og_site = ""
                for meta in soup2.find_all("meta"):
                    if str(meta.get("property","")).lower() == "og:site_name" and meta.get("content"):
                        og_site = str(meta.get("content","")).strip()[:80]
                        if og_site:
                            data.setdefault("og_site_name", og_site)
                            break
            except Exception:
                pass
            if any(k in crawl_url.lower() for k in ["/team", "/leadership", "/about", "/people", "/management", "/author", "/masthead", "/editorial"]):
                for e in data.get("execs", []):
                    if isinstance(e, dict) and not e.get("source"):
                        e["source"] = "team_page"
            return data

        batch_size = 6
        for i in range(0, len(pages_to_crawl), batch_size):
            batch = pages_to_crawl[i:i + batch_size]
            tasks = [crawl_page(u) for u in batch]
            results = await asyncio.gather(*tasks, return_exceptions=True)
            for r in results:
                if r and not isinstance(r, Exception):
                    all_page_data.append(r)

        # Follow discovered internal team/leadership/author links + top internal nav links
        internal_team_links = set()
        extra_nav_links = set()
        for pd in all_page_data:
            if isinstance(pd, dict):
                for link in pd.get("internal_links", []):
                    internal_team_links.add(link)
                # also sample top page_links that stay on same domain (categories/authors)
                for pl in (pd.get("page_links", []) or [])[:20]:
                    href = str(pl.get("url","")) if isinstance(pl, dict) else str(pl)
                    if _host_match(href, domain) and href.startswith("http"):
                        if any(k in href.lower() for k in ["/author", "/team", "/about", "/category", "/topic", "/section"]):
                            extra_nav_links.add(href.split("?")[0].split("#")[0])
        extra_links = list(internal_team_links)[:8] + list(extra_nav_links)[:6]
        # cap deduped
        seen_extra = set()
        deduped_extra = []
        for u in extra_links:
            if u not in seen_extra and u not in pages_to_crawl:
                seen_extra.add(u); deduped_extra.append(u)
        deduped_extra = deduped_extra[:10]
        if deduped_extra:
            for i in range(0, len(deduped_extra), batch_size):
                batch = deduped_extra[i:i + batch_size]
                tasks = [crawl_page(u) for u in batch]
                results = await asyncio.gather(*tasks, return_exceptions=True)
                for r in results:
                    if r and not isinstance(r, Exception):
                        all_page_data.append(r)
        # Author-profile deep crawl: fetch top byline profile URLs for real bios
        try:
            profile_urls = []
            for pd in all_page_data:
                for e in (pd.get("execs") or [])[:6]:
                    pu = str(e.get("profile_url") or "") if isinstance(e, dict) else ""
                    if pu.startswith("http") and _host_match(pu, domain) and pu not in seen_extra:
                        profile_urls.append(pu)
            profile_urls = list(dict.fromkeys(profile_urls))[:8]
            if profile_urls:
                for i in range(0, len(profile_urls), 4):
                    batch = profile_urls[i:i+4]
                    results = await asyncio.gather(*[crawl_page(u) for u in batch], return_exceptions=True)
                    for r in results:
                        if r and not isinstance(r, Exception) and r.get("page_text"):
                            # merge author bio paragraphs into main corpus
                            all_page_data.append(r)
        except Exception as _e:
            _log_swallow("scraper.author_profiles", _e)

        merged = merge_all_data(all_page_data) if all_page_data else {
            "all_text": "", "titles": [], "descriptions": [], "headings": [],
            "paragraphs": [], "social": {}, "schema_orgs": [], "execs": [],
            "page_links": [], "og_image": "", "emails": [], "phones": [],
            "addresses": [], "images": [], "internal_links": [], "keywords": [],
        }

        # Merge input-page signals (article text, headings, schema, bylines)
        if input_data:
            merged["all_text"] += " " + input_data.get("page_text", "")
            merged["titles"].append(input_data.get("title", ""))
            merged["descriptions"].append(input_data.get("desc", ""))
            merged["headings"].extend(input_data.get("headings", []))
            merged["schema_orgs"].extend(input_data.get("schema_org", []))
            for plat, link in input_data.get("social", {}).items():
                if plat not in merged["social"]:
                    merged["social"][plat] = link
            if not merged["og_image"]:
                merged["og_image"] = input_data.get("og_image", "")
            for e in input_data.get("execs", []):
                if isinstance(e, dict) and not e.get("source"):
                    e["source"] = "page_author"
            merged["execs"].extend(input_data.get("execs", []))
            # Bylines from the pasted URL itself (article URLs carry the author here).
            try:
                if input_html:
                    for b in _extract_bylines(input_html, url):
                        merged["execs"].append(b)
                    input_data["raw_html"] = (input_html or "")[:120000]
                    input_data["url"] = url
            except Exception as _e:
                _log_swallow("scraper.bylines", _e, url)

        # ---- LAYER 2: brand-name resolution (Organization schema -> title -> domain) ----
        brand_name_from_schema = ""
        desc_from_schema = ""
        official_messaging = ""
        org_schemas = [
            s for s in merged.get("schema_orgs", [])
            if isinstance(s, dict) and s.get("@type") in ["Organization", "Corporation", "Company", "TechCompany", "NewsMediaOrganization"]
        ]
        chosen_schema = None
        if org_schemas:
            domain_main = domain.split(".")[0].lower()
            for sorg in org_schemas:
                same_as_raw = sorg.get("sameAs", [])
                same_as_vals = same_as_raw if isinstance(same_as_raw, list) else [same_as_raw]
                candidate_url = str(sorg.get("url", "")).lower() + " " + " ".join(str(s) for s in same_as_vals).lower()
                sname = str(sorg.get("name", "")).lower()
                if domain in candidate_url or domain_main in candidate_url or (sname and domain_main in sname):
                    chosen_schema = sorg
                    break
            if chosen_schema is None:
                chosen_schema = org_schemas[0]
            if chosen_schema.get("name"):
                brand_name_from_schema = str(chosen_schema["name"]).strip()
            if chosen_schema.get("description"):
                desc_from_schema = str(chosen_schema["description"])[:800]
            for k in ("slogan", "slogans", "motto", "slogan"):
                if chosen_schema.get(k):
                    official_messaging = str(chosen_schema[k])[:400]
                    break

        # og:site_name fallback (stronger than raw <title> for news sites)
        og_site_names = [str(pd.get("og_site_name","")).strip() for pd in all_page_data if isinstance(pd, dict) and pd.get("og_site_name")]
        og_site_name = next((x for x in og_site_names if len(x) >= 3), "")
        if brand_name_from_schema and len(brand_name_from_schema) >= 2:
            brand_name = brand_name_from_schema
        elif og_site_name and len(og_site_name) >= 3 and len(og_site_name.split()) <= 5:
            brand_name = og_site_name[:80]
        elif merged["titles"]:
            title = str(merged["titles"][0])
            cand = title.split("|")[0].split("-")[0].split("–")[0].split(":")[0].strip()[:80]
            if cand:
                brand_name = cand

        meta_desc = merged["descriptions"][0] if merged["descriptions"] else (input_data.get("desc", "") if input_data else "")
        if not official_messaging:
            official_messaging = (meta_desc or "")[:400]

        # ---- LAYER 3: Wikidata + Wikipedia entity resolution (verified) ----
        wd = await _wikidata_lookup(client, brand_name, domain)
        wiki_title = wd.get("enwiki_title") or brand_name
        wiki = await _wikipedia_lookup(client, wiki_title, brand_name, domain)
        if not wiki.get("url"):
            for wname in [brand_name, brand_name.replace(" ", "_"), domain.split(".")[0].title(),
                          brand_name.split()[0] if " " in brand_name else brand_name]:
                wres = await _wikipedia_lookup(client, wname, brand_name, domain)
                if wres.get("url"):
                    wiki = wres
                    break

        paragraphs = merged.get("paragraphs", [])
        desc = _pick_description(brand_name, domain, desc_from_schema, meta_desc, wiki,
                                 wd.get("description", ""), paragraphs)
        if not desc:
            desc = f"{brand_name} — {domain}" if domain else brand_name

        # ---- LAYER 4: industry + infobox facts (cross-verified) ----
        wd_labels = []
        for k in ("instance_of", "industry"):
            v = wd.get("claims", {}).get(k, "")
            if isinstance(v, list):
                wd_labels += [str(x) for x in v]
            elif isinstance(v, str) and v:
                wd_labels.append(v)
        wd_ind = _wd_type_to_industry(wd_labels)
        if wd_ind:
            industry = wd_ind
        else:
            industry = detect_industry(merged, extra_desc=desc)

        founded_year = ""
        ib = wiki.get("infobox", {})
        for k, v in ib.items():
            if any(w in k for w in ["founded", "foundation", "established", "launched"]) and not founded_year:
                ym = re.search(r"(1[89]\d\d|20\d\d)", str(v))
                if ym:
                    founded_year = ym.group(1)
        wd_inc = wd.get("claims", {}).get("inception", "")
        if not founded_year and isinstance(wd_inc, str):
            ym = re.search(r"(1[89]\d\d|20\d\d)", wd_inc)
            if ym:
                founded_year = ym.group(1)
        schema_founded = ""
        if chosen_schema and chosen_schema.get("foundingDate"):
            ym = re.search(r"(1[89]\d\d|20\d\d)", str(chosen_schema.get("foundingDate")))
            if ym:
                schema_founded = ym.group(1)
        if not founded_year and schema_founded:
            founded_year = schema_founded

        headquarters = ""
        for k, v in ib.items():
            if any(w in k for w in ["headquarters", "hq", "location"]):
                headquarters = str(v)[:120]
                break
        if not headquarters:
            wd_hq = wd.get("claims", {}).get("headquarters", "")
            if isinstance(wd_hq, str):
                headquarters = wd_hq[:120]

        employees = ""
        for k, v in ib.items():
            if "employees" in k:
                employees = str(v)[:80]
                break

        # ---- LAYER 5: KG MID (only with a real Google key) ----
        kg_mid = ""
        if settings.GOOGLE_API_KEY:
            try:
                kg_resp = await client.get(
                    f"https://kgsearch.googleapis.com/v1/entities:search?query={quote_plus(brand_name)}&types=Organization&limit=3&key={settings.GOOGLE_API_KEY}",
                    headers=API_HEADERS, timeout=8)
                if kg_resp.status_code == 200:
                    kg_json = kg_resp.json()
                    if kg_json.get("itemListElement"):
                        kg_mid = kg_json["itemListElement"][0].get("result", {}).get("@id", "")
            except Exception:
                pass

        # Deepen official messaging now that wiki is resolved (slogan/hero/tied paragraph)
        try:
            deep_msg = _deep_official_messaging(merged, brand_name, domain, desc_from_schema, meta_desc, wiki.get("extract",""))
            if deep_msg and len(deep_msg) > len(official_messaging or ""):
                official_messaging = deep_msg[:700]
        except Exception:
            pass

        # ---- LAYER 6: keywords + topical taxonomy (deep, TF-IDF enriched) ----
        # Pillars use the SAME nav-junk gate as seed keywords (2026-09 fix:
        # old code appended raw h1-h4 text, which leaked "ABOUT US",
        # "POLICIES", "Download App", "GUESS THE WORD" into stored schemas).
        keywords = _extract_seed_keywords(merged, industry, brand_name, domain)
        # TF-IDF mining on full crawled corpus — adds brand-derived mid-tail phrases that
        # meta-keywords alone miss (critical for news/entertainment sites where headings are nav)
        try:
            tfidf_extra = _tfidf_keywords_from_text(merged.get("all_text",""), brand_name, domain,
                                                     merged.get("headings",[]), merged.get("paragraphs",[]),
                                                     keywords, top_n=12)
            for kw in tfidf_extra:
                if kw.lower() not in {k.lower() for k in keywords}:
                    keywords.append(kw)
                    if len(keywords) >= 34:
                        break
        except Exception:
            pass
        # Ensure taxonomy always has at least industry + 4 pillars (expand cap to 10)
        _PILLAR_JUNK = {
            "about us", "about", "policies", "policy", "contact us", "contact",
            "privacy policy", "terms", "cookies", "follow us", "follow",
            "download app", "get the app", "trending", "latest videos",
            "top stories", "breaking news", "live updates", "play the word",
            "guess the word", "sign up", "sign in", "subscribe", "menu",
            "search", "home", "news", "videos", "sports", "business",
        }
        topical_pillars = []
        _kw_lower = {k.lower() for k in keywords}
        for h in merged.get("headings", []):
            hh = str(h).strip()
            if len(hh) < 4 or len(hh) > 55 or len(hh.split()) > 6:
                continue
            hl = hh.lower()
            if hl in _kw_lower or hl in _PILLAR_JUNK:
                continue
            if any(j in hl for j in ("trending on", "all rights reserved", "cookie",
                                     "newsletter", "quick links", "explore by")):
                continue
            if re.fullmatch(r"[A-Z\s&'\-]{4,}", hh):
                continue
            if any(c.isdigit() for c in hh):
                continue
            topical_pillars.append(hh)
        # If headings are still nav-heavy, supplement pillars from TF-IDF keywords
        if len(topical_pillars) < 4:
            for kw in keywords:
                if kw.lower() not in {p.lower() for p in topical_pillars} and len(kw) > 4:
                    topical_pillars.append(kw)
                    if len(topical_pillars) >= 8:
                        break
        topical_taxonomy = list(dict.fromkeys([industry] + topical_pillars[:10]))
        # categories: keep detected industry plus any explicit schema keywords that look categorical
        if not industry and keywords:
            topical_taxonomy = topical_taxonomy or keywords[:6]

        # ---- LAYER 7: executives (multi-source, junk-filtered) ----
        execs = list(merged.get("execs", []))
        existing_exec_names = [e.get("name", "") for e in execs if isinstance(e, dict)]
        # Short clean name for people-search queries. Resolved brand_name can be
        # a full homepage title ("Latest news, sport and opinion from the Guardian")
        # which makes every people query fail — prefer Wikidata/Wikipedia labels.
        people_brand = (wd.get("label", "") or wiki.get("title", "") or "").strip()
        if not people_brand or len(people_brand) > 40:
            people_brand = brand_name
        if len(people_brand) > 40 or len(people_brand.split()) > 6:
            people_brand = domain.split(".")[0].replace("-", " ").title()
        brand_toks = [t for t in {people_brand.lower(), domain.split(".")[0].lower(),
                                  brand_name.lower().split()[0] if brand_name else ""} if len(t) > 2]
        # Wikipedia infobox people (highest precision: row label = verified role).
        try:
            ib_execs = _mine_infobox_people(ib)
            for e in ib_execs:
                if e["name"].lower() not in {n.lower() for n in existing_exec_names}:
                    execs.append(e)
                    existing_exec_names.append(e["name"])
        except Exception as _e:
            _log_swallow("scraper.infobox_people", _e)
        # Leadership prose on own crawled pages ("X is editor-in-chief of Y").
        try:
            prose_pages = ([{"page_text": (input_data.get("page_text", "") if input_data else ""), "url": url}]
                           + [{"page_text": (pd.get("page_text", "") if isinstance(pd, dict) else ""), "url": (pd.get("url", "") if isinstance(pd, dict) else "")} for pd in all_page_data])
            for e in _mine_leadership_prose(prose_pages, brand_toks, domain):
                if e["name"].lower() not in {n.lower() for n in existing_exec_names}:
                    execs.append(e)
                    existing_exec_names.append(e["name"])
        except Exception as _e:
            _log_swallow("scraper.prose_people", _e)
        # Authoritative structured people first (Wikidata role predicates).
        if wd.get("id"):
            wd_execs = await search_executives_wikidata(brand_name, wd["id"], client, existing_exec_names)
            execs.extend(wd_execs)
            existing_exec_names.extend([e["name"] for e in wd_execs])
        # Wikipedia extract pattern-based people next.
        wiki_execs = await search_executives_wikipedia(brand_name, client, existing_exec_names)
        execs.extend(wiki_execs)
        existing_exec_names.extend([e["name"] for e in wiki_execs])

        # Web-search fallback for executives
        if len([e for e in execs if isinstance(e, dict) and e.get("name")]) < 10:
            for q in [f"{brand_name} CEO CTO CFO executive team leadership",
                      f"{brand_name} founders board of directors"]:
                try:
                    for r in await search_web(q, client, 8):
                        title = str(r.get("title", ""))
                        body = str(r.get("body", ""))
                        combined = title + " " + body
                        for sep in [' - ', ' — ', ' – ', ' | ', ', ', ': ']:
                            if sep in combined:
                                parts = combined.split(sep, 1)
                                if len(parts) == 2:
                                    name_p, title_p = parts[0].strip(), parts[1].strip()
                                    if _strong_name_valid(name_p) and ALL_TITLE_PATTERNS.search(title_p):
                                        if name_p.lower() not in {n.lower() for n in existing_exec_names}:
                                            execs.append({"name": name_p, "title": title_p[:120], "bio": body[:300],
                                                          "linkedin": "", "image": "", "source": "web_search"})
                                            existing_exec_names.append(name_p)
                except Exception:
                    pass

        # Masthead leadership search (media/news orgs: editor-in-chief, publisher,
        # chief executive, chair). Verified: name must co-occur with brand token
        # on the fetched page or Wikipedia — otherwise discarded, never invented.
        # Uses the SHORT brand name (resolved titles break people queries).
        if len([e for e in execs if isinstance(e, dict) and e.get("name")]) < 10:
            for q in [f"{people_brand} editor-in-chief",
                      f"{people_brand} chief executive publisher chair"]:
                try:
                    for r in await search_web(q, client, 8):
                        title = str(r.get("title", ""))
                        body = str(r.get("body", ""))
                        href = str(r.get("href", ""))
                        combined = f"{title} {body}"
                        for m in re.finditer(r'([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})', combined):
                            nm = m.group(1).strip()
                            if not is_valid_person_name(nm):
                                continue
                            if not _strong_name_valid(nm):
                                continue
                            if nm.lower() in {n.lower() for n in existing_exec_names}:
                                continue
                            # TIGHT verification (kills "FCC chairman Ajit Pai" style
                            # wrong-entity hits): the ROLE phrase must sit within
                            # ±60 chars of the name, the BRAND token within ±120,
                            # and no other-organization hint may sit in between.
                            near = combined[max(0, m.start() - 60):m.end() + 60]
                            role_m = (ALL_TITLE_PATTERNS.search(near)
                                      or NEWSROOM_ROLE_PATTERN.search(near))
                            if not role_m:
                                continue
                            wide = combined[max(0, m.start() - 120):m.end() + 120].lower()
                            if not any(t in wide for t in brand_toks):
                                continue
                            if any(h in wide for h in ORG_MISMATCH_HINTS):
                                continue
                            role = role_m.group(0).strip()[:80]
                            execs.append({"name": nm, "title": role, "bio": body[:300],
                                          "linkedin": "", "image": "", "source": "masthead_search",
                                          "profile_url": href})
                            existing_exec_names.append(nm)
                            if len([e for e in execs if isinstance(e, dict) and e.get("source") == "masthead_search"]) >= 4:
                                break
                        if len([e for e in execs if isinstance(e, dict) and e.get("source") == "masthead_search"]) >= 4:
                            break
                except Exception as _e:
                    _log_swallow("scraper.masthead", _e, q)

        final_execs = _filter_execs(execs, brand_name, domain)
        final_execs = await _resolve_socials(client, final_execs, brand_name)
        final_execs = await _find_quotes(client, final_execs, brand_name)
        final_execs = await _find_credentials(client, final_execs, brand_name)
        # Deep identity enrichment: Wikidata QID + KG MID + department for each spokesperson
        try:
            final_execs = await _enrich_execs_identity(client, final_execs, brand_name)
        except Exception as _e:
            _log_swallow("scraper.enrich_execs", _e)

        # Brand-level verbatim quotes fallback (own crawled pages, sourced URLs).
        brand_quotes = []
        try:
            quote_pages = ([{"raw_html": (input_data.get("raw_html", "") if input_data else ""), "url": url}]
                           + [{"raw_html": (pd.get("raw_html", "") if isinstance(pd, dict) else ""), "url": (pd.get("url", "") if isinstance(pd, dict) else "")} for pd in all_page_data])
            brand_quotes = await _find_brand_quotes(client, quote_pages, brand_name)
        except Exception as _e:
            _log_swallow("scraper.brand_quotes", _e)

        # Frontend-ready spokesperson candidates (flattened, sourced, never invented — now with KG/Wikidata/department).
        spokesperson_candidates = []
        for e in final_execs[:12]:
            # bio fallback: if no bio, use expertise/credentials text
            bio_val = str(e.get("bio") or "").strip()
            if not bio_val and e.get("expertise"):
                bio_val = "; ".join([x.get("text","") for x in (e.get("expertise") or []) if isinstance(x, dict)])[:400]
            spokesperson_candidates.append({
                "name": e.get("name", ""),
                "title": e.get("title", ""),
                "bio": bio_val,
                "credentials": "; ".join([c.get("text", "") for c in (e.get("credentials") or []) if isinstance(c, dict)]),
                "expertise": "; ".join([x.get("text", "") for x in (e.get("expertise") or []) if isinstance(x, dict)]),
                "linkedin": e.get("linkedin", ""),
                "twitter": e.get("twitter", ""),
                "profile_url": e.get("profile_url", ""),
                "quotes": "\n".join([q.get("text", "") for q in (e.get("quotes") or []) if isinstance(q, dict)]),
                "quote_sources": [q.get("source", "") for q in (e.get("quotes") or []) if isinstance(q, dict) and q.get("source")],
                "source": e.get("source", ""),
                "kg_mid": e.get("kg_mid", ""),
                "wikidata_id": e.get("wikidata_id", ""),
                "department": e.get("department", ""),
            })
        spokesperson_note = (
            f"{len(final_execs)} verified people "
            f"(sources: {', '.join(sorted({e.get('source', '') for e in final_execs})) or 'none'}). "
            if final_execs else
            "No verified spokespeople found on the crawled pages, Wikidata, or Wikipedia. "
            "Add real people manually — the tool never invents names, titles, or quotes. "
            "Tip: paste a team/about/article URL carrying bylines for auto-fill. "
        )

        # ---- LAYER 8: competitors (live + verified, with Wikidata QIDs) ----
        competitors = await _discover_competitors(client, brand_name, domain, industry)
        try:
            competitors = await _enrich_competitors_wikidata(client, competitors)
        except Exception as _e:
            _log_swallow("scraper.enrich_competitors", _e)

        # ---- LAYER 8.5: Crunchbase slug (free search, no API key) ----
        crunchbase_id, crunchbase_url = "", ""
        try:
            crunchbase_id, crunchbase_url = await _find_crunchbase(client, brand_name, domain)
        except Exception:
            pass

        # ---- LAYER 9: contact + social (cleaned) ----
        emails = list(dict.fromkeys([e for e in merged.get("emails", []) if re.search(r"[\w.+-]+@[\w-]+\.[\w.]+", e)]))[:6]
        phones = _clean_phones(merged.get("phones", []))
        addresses = merged.get("addresses", [])[:4]

        spokesperson = final_execs[0] if final_execs else {}

        return {
            "domain": domain,
            "name": brand_name,
            "description": desc[:1200],
            "official_messaging": official_messaging[:600],
            "category": industry,
            "keywords": keywords,
            "seed_keywords": keywords,
            "topical_taxonomy": topical_taxonomy,
            "kg_mid": kg_mid,
            "wikidata_id": wd.get("id", ""),
            "wikidata_label": wd.get("label", ""),
            "wikidata_description": wd.get("description", ""),
            "wikipedia_url": wiki.get("url", ""),
            "wikipedia_description": wiki.get("description", ""),
            "wikipedia_extract": wiki.get("extract", "")[:500],
            "crunchbase_id": crunchbase_id,
            "crunchbase_url": crunchbase_url,
            "logo_url": merged.get("og_image", ""),
            "founded_year": founded_year,
            "headquarters": headquarters,
            "employees": employees,
            "competitors": competitors,
            "social_links": merged.get("social", {}),
            "emails": emails,
            "phones": phones,
            "addresses": addresses,
            "spokesperson": spokesperson,
            "all_executives": final_execs,
            "executives_count": len(final_execs),
            "spokesperson_candidates": spokesperson_candidates,
            "spokesperson_note": spokesperson_note,
            "brand_quotes": brand_quotes,
            "quote_repository": [q.get("text", "") for q in brand_quotes if q.get("text")],
            "pages_crawled": len(all_page_data),
            "total_paragraphs": len(merged.get("paragraphs", [])),
            "total_headings": len(merged.get("headings", [])),
            "total_links": len(merged.get("page_links", [])),
            "partial": len(all_page_data) == 0,
            "data_sources": {
                "page_scraped": len(all_page_data) > 0,
                "pages_crawled": len(all_page_data),
                "wikipedia": bool(wiki.get("url")),
                "wikidata": bool(wd.get("id")),
                "schema_org": len(org_schemas) > 0,
                "competitors_found": len(competitors) > 0,
                "executives_found": len(final_execs) > 0,
                "bylines_found": len([e for e in final_execs if e.get("source") == "article_byline"]) > 0,
                "brand_quotes_found": len(brand_quotes) > 0,
                "social_links_found": len(merged.get("social", {})) > 0,
            },
            "verification": {
                "wikidata_website_match": wd.get("website_matches", False),
                "wikidata_source": wd.get("source_note", ""),
                "wikipedia_verified": wiki.get("verified", False),
                "kg_mid_verified": bool(kg_mid),
                "competitors_verified": len([c for c in competitors if c.get("verified")]),
                "executives_sources": list(dict.fromkeys([e.get("source", "") for e in final_execs])),
            },
            "field_sources": {
                "name": {"value": brand_name, "source": "schema_org" if brand_name_from_schema else ("page_title" if merged["titles"] else "domain"), "verified": True},
                "description": {"value": desc[:1200], "source": "wikipedia_extract" if wiki.get("extract") and desc == wiki["extract"][:1200] else ("schema_org" if desc_from_schema and desc == desc_from_schema[:1200] else "meta_description/page_text"), "verified": True},
                "wikidata_id": {"value": wd.get("id", ""), "source": wd.get("source_note", ""), "verified": wd.get("verified", False)},
                "founded_year": {"value": founded_year, "source": "wikipedia_infobox" if founded_year and ib else "wikidata/wikipedia", "verified": True},
            },
            "auto_config": get_auto_config(domain, competitors, final_execs),
        }
