# VANTAGE - Entity-First Off-Page Intelligence

**Verified Authority & Narrative Tracking for AI-Generated Entities**

**Deployment status:** The hosted URL is intentionally not presented as live without a current automated availability check.

**v2026.4.1** | **42 sections** | **35 core + 7 extended modules** | **52 API routers** | **Real data only**

VANTAGE is a full-stack, entity-first off-page SEO and AI visibility platform. It audits how search engines, LLMs, RAG systems, newsrooms, knowledge graphs and AI answer engines perceive, cite and trust a brand - and turns those findings into owned, evidence-backed work.

> **Core rule:** every reported metric is collected live from a real public source. Missing data is shown as `unavailable` with a reason. Nothing is fabricated, zero-filled or silently estimated.

---

## Table of Contents

1. [What Changed in v2026.4.1](#what-changed-in-v202641)
2. [Why VANTAGE](#why-vantage)
3. [Product Surfaces](#product-surfaces)
4. [The 42 Sections](#the-42-sections)
5. [Archived Real-World Audit - The Hindu](#archived-real-world-audit---the-hindu)
6. [Architecture](#architecture)
7. [Quick Start](#quick-start)
8. [Configuration](#configuration)
9. [API Reference](#api-reference)
10. [Security & Governance](#security--governance)
11. [Data Integrity Guarantees](#data-integrity-guarantees)
12. [Testing & CI](#testing--ci)
13. [Deployment](#deployment)
14. [Project Structure](#project-structure)
15. [Roadmap](#roadmap)
16. [License](#license)

---

## What Changed in v2026.4.1

### Latest enterprise UX and workflow updates

- Reorganized the persistent shell around a task-first information architecture: **Overview → Analyze → Evidence → Act → Report**, with Workspace tools separated from the core workflow.
- Simplified the top bar to the active brand, command palette and primary analysis action. The role preview moved to Settings so production navigation does not imply server-enforced RBAC.
- Added a focus-managed mobile navigation drawer with Escape handling, focus trap, focus restoration and body scroll lock.
- Added focus trapping/restoration to confirmation dialogs and keyboard interaction to tabs.
- Added live `role="status"` / `role="alert"` announcements for loading and error states.
- Rebuilt Module Explorer as a master-detail interface with tier, search and evidence-status filters.
- Added a measured **Now / Next / Later** decision hierarchy to Overview.
- Converted the long Run/Intake form into a resumable four-step setup flow: Brand identity, Technical, Listening and Governance.
- Added server-backed intake drafts and a real server cancellation endpoint for background analysis runs.
- Expanded Action Center workflow states to include `blocked` and `waiting`, plus bulk status updates and visible save feedback.
- Reduced visual noise by removing gradient text from ordinary headings and limiting glass effects to surfaces that benefit from layering.
- Added tabular numerals, optical sizing and a clearer 12/14/16/20/28/40 px typography scale.
- Added `"type": "module"` to the frontend package to remove the PostCSS/Vite module-type warning.

### Enterprise UI and routing

- Replaced the single-scroll `ToolApp` monolith with a routed React SPA and persistent app shell.
- Added dedicated surfaces for Overview, AI Visibility, Entity Graph, PR & Mentions, Risk & Compliance, Technical & GEO, Runs & Deltas, Module Explorer, Deliverables, Action Center, Report Builder, Integrations, Settings and Admin.
- Added canonical routes plus a `/app/*` alias for deployments that mount the SPA under `/app`.
- Added role views for Executive, SEO Lead, PR/Comms, Risk/Compliance and Workspace Admin. The local role preview lives in Settings and explicitly does not replace server authorization.
- Added a global command palette (`Ctrl/Cmd + K`) with keyboard navigation and a module/page jump list.
- Added breadcrumb + context bar (active brand, freshness, live/fallback status) and an error boundary with route-level code splitting.
- Added shared UI primitives: KPI cards, score rings, data tables, status pills, empty/unavailable states, toasts, theme toggle, tabs, pagination, modal, confirm dialog, tooltip, copy button, skeleton loaders, freshness/provenance chips and evidence drawer.
- Added OS-following theme with explicit light/dark override, plus a workspace density toggle.

### Evidence-first reporting

- Every module exposes status, confidence, provider, retrieval time, methodology, limitations, sources and raw evidence.
- Added a uniform evidence contract (`stamp_evidence_contract`) so every section carries the same evidence object; `ok` is only claimed when a verified source is attached, and confidence collapses to `0` otherwise.
- Added a reusable Evidence Drawer for module-level source inspection, with focus trap and focus restore.
- Added freshness and provenance chips, a mention-vs-citation split, and an explicit divergence tile that shows `unavailable` instead of guessing.
- Added a Risk & Compliance citation-integrity card (RAG hallucination / cache-poisoning exposure) and a Technical & GEO `llms.txt` verdict that states plainly that Google does not use `llms.txt`.
- Dashboard KPIs now bind to real result fields, including `overall_score`, `entity_authority`, `unlinked_opportunities`, `toxic_backlinks`, `proxy_sov_free`, `modules_ok` and `modules_unavailable`.
- Removed synthesized values: no `authors.length * 12` authority, no hardcoded counts, no fake success toasts, no parallel indexed arrays.

### Run history and deltas

- Added `GET /api/v1/analysis/runs?brand_id={id}` for snapshot listing.
- Added `GET /api/v1/analysis/runs/{brand_id}:latest` and snapshot detail retrieval.
- Run pages poll by `brand_id`, not job id, and preserve previous-run diffs.

### Persistent Action Center

- Added a server-backed Action Center API:
  - `GET /api/v1/actions/{brand_id}`
  - `POST /api/v1/actions/{brand_id}`
  - `PATCH /api/v1/actions/{brand_id}/{action_id}`
  - `DELETE /api/v1/actions/{brand_id}/{action_id}`
  - `GET /api/v1/actions/{brand_id}/export?format=jira|asana|slack`
- Actions persist per brand, support owner/priority/due/status, and export to Jira CSV, Asana CSV or a Slack digest.
- Action create/update/delete events are written to the audit log.

### Backend identity and hardening

- Unified product identity under VANTAGE and version `2026.4.1`.
- Added `/api/v1/meta` with name, version, section count, router count, search chain and product rule.
- Added `/api/v1/admin/posture` returning auth/RBAC, CORS, vault and version posture as JSON.
- Added production fail-closed auth with OIDC/JWKS validation and tenant-scoped authorization.
- Added tenant tables and tenant IDs on brands, with tenant-scoped brand, intake, analysis, draft and scheduled-report access.
- Added PostgreSQL pool configuration, Alembic migration support, Redis queue/cancellation adapters, and a separate worker entry point.
- Added local/S3 object storage for analysis snapshots and a Redis-backed rate-limit backend.
- Added explicit `/live` and `/ready` endpoints and optional OpenTelemetry tracing.
- Analysis progress now carries `job_id`, `message`, computed `percent`, `total_modules` and `module_index`; extended modules are enriched with the same evidence contract and real ok/unavailable/error counts.
- Composite scores are normalized to 0-100 with a `score_normalization_note`; percent units are applied only to `_pct`/`_percent` fields, and zero-source runs are capped at 0.5 confidence with an explicit limitation.
- Added security headers: CSP, HSTS over HTTPS, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` and `Cross-Origin-Opener-Policy`.

### Enterprise ops, demo and accessibility (audit implementation)

- Added an enterprise ops router under `/api/v1/enterprise`: `provider-probes` (config-only by default, `live=1` for real reachability checks), `audit-log` and Prometheus-style `metrics`.
- Admin now renders a live audit-log viewer; Integrations uses real provider probes with a "Run live probe" action (credentials are never sent, quota is never consumed).
- Added a labelled sample workspace at `/demo` plus a shared first-run brand gate that previews each dashboard's KPIs and links to the sample run.
- Rewrote the command palette for accessibility: real `dialog`/`listbox`/`option` roles, combobox semantics, focus trap, Escape close, focus restore and scroll-into-view.
- Global search is now a button trigger (no hidden `aria-hidden` input); role-preview navigation comes from a single source of truth; the shell is organized around Overview / Analyze / Evidence / Act / Report with path-prefix stage matching.
- Removed uncited research statistics in favour of a reusable `Footnote` / `MethodologyNote` component and plain-language methodology copy.
- Added in-app per-IP rate limiting (`RATE_LIMIT_ENABLED`, disabled by default) plus `.env.example` entries.
- Split frontend monoliths: `Deliverables.tsx` and `IntakeForm.tsx` are thin orchestrators over `pages/deliverables/*` and `pages/intake/*` (public imports unchanged).
- Split backend monoliths: `analysis.py` delegates to `services/deliverables_builder.py` + `services/analysis_export.py`; `website_scraper.py` keeps the router/model and imports `services/website_scraper_core.py`.
- Added OpenAPI type generation: `npm run gen:types` writes `openapi.json` + `src/types/openapi.d.ts`, wired through `lib/typed.ts` (`PathResponse`).
- Repo hygiene: runtime `data/*` is untracked; `data/.gitkeep` is kept. The Docker image builds the SPA from `frontend/dist`, so no legacy `static/` directory is required.
- Fixed `/` so OpenAPI generation works (no `response_class=None`).

### CI and release quality

- CI now runs both backend and frontend gates:
  - Version lock
  - Anti-fabrication static audit
  - Enterprise UI integrity gate (claim/implementation drift + AA contrast)
  - Lean-import audit
  - Python 3.11 syntax and f-string compatibility gates
  - Meta contract gate (backend identity == frontend fallback)
  - Backend tests
  - Frontend strict TypeScript check
  - Frontend production build
  - Frontend unit tests (Vitest)
  - Frontend WCAG 2.2 AA browser test
  - Python dependency audit and Bandit SAST
  - npm audit and CycloneDX SBOM
  - Secret scanning, container scanning and baseline DAST
- Version lock now validates `2026.4.1` across `README.md`, `config/settings.py` and `frontend/package.json`.
- Action Center, security-header, tenant-isolation, credential-vault, OIDC, cache-provenance, source-verification and storage regression tests added.

---

## Why VANTAGE

Traditional off-page SEO measures one signal at a time, often with demo data. Modern authority is decided by entities:

- Google Knowledge Graph and Wikidata
- LLM citations across ChatGPT, Claude, Perplexity and Gemini
- AI Overviews, RAG and answer-engine surfaces
- Newsrooms, podcasts, video and transcripts
- GitHub, Hacker News, Stack Exchange and forums
- Reddit and UGC consensus
- Technical AI-readiness surfaces such as `llms.txt`, schema, robots and bot governance

VANTAGE audits all 42 surfaces in one run and reports only what it can verify.

---

## Product Surfaces

| Surface | What it does |
| --- | --- |
| Overview | Executive score, entity authority, risk signals, biggest wins and priority fixes |
| AI Visibility | AIO/proxy SoV, LLM perception, prompt coverage, sentiment and source evidence |
| Entity Graph | Wikidata triple coverage, schema/sameAs readiness, author authority and spokespeople |
| PR & Mentions | PR hooks, unlinked citations, podcast/video opportunities and data PR |
| Risk & Compliance | Toxic links, PBN signals, negative SEO, FTC disclosure and bot governance |
| Technical & GEO | GEO/AEO readiness, hreflang, geo citations and crawler governance |
| Runs & Deltas | Snapshot history, score movement and latest-vs-previous comparison |
| Module Explorer | Search/filter all 42 sections; open evidence drawer for raw proof |
| Action Center | Own, prioritize and export remediation tasks; CSV/Jira/Asana/Slack |
| Report Builder | PDF, CSV, JSON and scheduled-report delivery |
| Integrations | Provider health, key posture and search fallback chain |
| Settings | Theme, defaults, workspace and data policy |
| Admin & Governance | Auth/RBAC readiness, tenant/billing posture, audit checklist and audit log |
| Demo (`/demo`) | Labelled sample workspace so evaluators can explore before running an analysis |

---

## The 42 Sections

Each module returns `ok` or `unavailable`, plus assessment, metrics, verified sources, recommendations, confidence and methodology.

<details>
<summary><strong>Show 35 core modules</strong></summary>

| # | Module | What it measures |
| --- | --- | --- |
| 1 | LLM Co-Mention & Perception | LLM mention accuracy + cited URL verification |
| 2 | Predictive Digital PR | 14-day news scan -> PR hooks with outlet/priority/draft |
| 3 | Unlinked Citation Converter | Pages mentioning you without linking |
| 4 | Link Poisoning Radar | Anomalous backlink patterns |
| 5 | Podcast & Video Finder | RSS feeds and YouTube citing your brand |
| 6 | Vector Co-Location | TF-IDF/cosine brand co-location |
| 7 | RAG Hallucination Repair | Verifies RAG citations |
| 8 | Third-Party Consensus | Sentiment and co-mentions |
| 9 | Agentic Commerce (GEO/AEO) | `llms.txt`, robots AI directives and schema |
| 10 | Synthetic Network De-Anonymizer | PBN signals + RDAP |
| 11 | Share-of-Search Simulator | Real SERP share + labeled scenarios |
| 12 | Edge-Redirect Salvage | Outbound link and redirect health |
| 13 | Negative SEO Counter-Measure | Risk terms such as scam/fraud/lawsuit |
| 14 | GitHub Citation Harvester | GitHub, Stack Overflow and HN references |
| 15 | Transcription Monitor | Podcast/transcript mentions |
| 16 | Knowledge Graph Arbitrage | Wikidata coverage + competitor monitor |
| 17 | Telemetry Data-PR | Honest unavailable until integration exists |
| 18 | Multi-Agent Simulation | Baseline + clearly labeled projections |
| 19 | Satellite Entity Radar | Sub-properties to claim |
| 20 | RAG-Cache Poisoning Defense | Stale or wrong AI citations |
| 21 | Visual Graph Alignment | Structured data + OG images |
| 22 | APN Proxy | `/api`, `/graphql` and `/openapi.json` probes |
| 23 | Co-Citation Graph Decay | Temporal decay |
| 24 | C2PA Proof Signing | SRI/C2PA signals |
| 25 | Legal/SEC Risk | Compliance pages and mentions |
| 26 | Geo-IP Localization | Region citations + hreflang |
| 27 | Zero-Party Data | `/data` and `/research` endpoints |
| 28 | Passage BERT Evaluator | Content metrics on top pages |
| 29 | Reddit & Forum Consensus | Reddit/HN/Quora, entity-gated |
| 30 | Competitor BERT Vectors | Phrase extraction vs competitors |
| 31 | Agentic API Auditor | Agent protocol scan |
| 32 | Anchor Entropy Predictor | Shannon entropy + SpamBrain gauge |
| 33 | AI Crawler Pinger | robots/sitemap/IndexNow/AI-bot probe |
| 34 | FTC Penalty Shield | Sponsored mentions + disclosure checks |
| 35 | Hreflang Equity Balancer | Hreflang + cannibalization risk |

</details>

<details>
<summary><strong>Show extended modules 36-42</strong></summary>

| # | Module | What it measures |
| --- | --- | --- |
| 36 | AI Bot Crawler Governance | `llms.txt`/robots/ai.txt/ai-plugin + governance score |
| 37 | Daily Prompt Tracking | Fixed prompts, citation rate, SoV and sentiment |
| 38 | Knowledge Graph Ops | sameAs -> Wikidata -> Wikipedia -> KG chain |
| 39 | UGC Depth | Reddit/LinkedIn/YouTube/G2/Trustpilot aggregation |
| 40 | Image + Video Backlinks | Logo usage without attribution |
| 41 | E-E-A-T Author Graph | SME authority score |
| 42 | Proxy Share-of-Voice | 10-prompt SERP proxy SoV (`proxy_sov_free`) |

</details>

---

## Archived Real-World Audit - The Hindu

**Archived 14 Sep 2026 sample (v2026.3):** 42 sections, **39 ok / 3 honest-unavailable / 0 errors**, Entity Authority **68.3 (B)**, snapshot and diff preserved. This is a historical sample, not a current live deployment claim.

Verified URL examples: `thehindu.com/llms.txt`, `thehindu.com/sitemap.xml`, `enewspapers.co.in`, `youtube.com/c/TheHinduOfficial`, Wikidata `Q926175` (87.5% triple coverage, 44 sitelinks).

The screenshot gallery under `docs/screenshots/` captures the original live audit flow. The routed VANTAGE shell preserves those views under Overview, Runs and Deliverables.

---

## Architecture

```mermaid
flowchart LR
  UI[React SPA<br/>routed VANTAGE shell] -->|/api/v1/*| API[FastAPI<br/>52 routers]
  API --> MOD[42 guarded sections<br/>35 core + 7 extended]
  MOD --> SRC[Search chain<br/>SerpAPI -> cache -> Brave -> Bing -> ddgs]
  SRC --> FREE[News, Wikipedia, Wikidata, GitHub, HN, Stack Exchange, iTunes, RDAP]
  API --> MCP[MCP server]
  API --> DB[(SQLite WAL<br/>or Postgres)]
  API --> FILES[Evidence snapshots<br/>run history + exports]
```

**Safety layers:**

- `WRONG_ENTITY_LEXICON` + `_entity_ok()` gate every citation.
- Own-domain and subdomains are treated as the audited brand.
- Honesty layer returns `unavailable` when keys, providers or evidence are missing.
- Projections are explicitly labeled as projections.
- No synthetic fallback values are accepted by CI.

---

## Quick Start

### 1. Backend

```bash
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate

pip install -r requirements-base.txt
python scripts/init_db.py
python main.py
```

API: `http://localhost:8000`

Docs: `http://localhost:8000/docs`

Health: `http://localhost:8000/health`

### 2. Frontend development

```bash
cd frontend
npm install
npm run dev
```

Vite serves the SPA on its local dev port and proxies API calls as configured.

Run the frontend unit tests:

```bash
cd frontend
npm test
```

With the API running, open `/demo` to explore a labelled sample workspace (illustrative data only, never merged into real results).

### 3. Production build

```bash
cd frontend
npm ci
npx tsc -p tsconfig.json --noEmit
npm run build
cd ..
python main.py
```

The FastAPI app serves the built SPA from `frontend/dist` when present. The Docker image builds that directory in a Node stage and does not require a legacy `static/` directory.

---

## Configuration

Copy `config/.env.example` to `.env` and add real credentials. `.env` is gitignored.

Missing keys never break the app; the related module reports `unavailable` with a reason.

| Provider / feature | Env vars | Fallback |
| --- | --- | --- |
| SerpAPI | `SERPAPI_KEY` | 7-day cache -> Brave -> Bing Web -> Bing RSS -> `ddgs` |
| Brave Search | `BRAVE_SEARCH_API_KEY` | Bing Web / Bing RSS / `ddgs` |
| Bing Web Search | `BING_SEARCH_API_KEY` | Bing RSS / `ddgs` |
| News | `NEWS_API_KEY` | Bing/Google News RSS |
| LLMs | `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `PERPLEXITY_API_KEY` | `unavailable` |
| Google Knowledge Graph / CSE | `GOOGLE_API_KEY`, `GOOGLE_CSE_ID` | Wikipedia / Wikidata |
| Search Console / GA4 | `GSC_CREDENTIALS_FILE`, `GA4_PROPERTY_ID` | `unavailable` |
| Ahrefs / Moz / Majestic | `AHREFS_API_KEY`, `MOZ_*`, `MAJESTIC_API_KEY` | RDAP only |
| Transcripts | `WHISPER_MODEL_SIZE` | Transcript-first pipeline; lean install |

### Production security flags

| Setting | Default | Production guidance |
| --- | --- | --- |
| `SECRET_KEY` | `change-me-in-production` | Set a strong 16+ char secret |
| `FRONTEND_ORIGINS` | `*` | Restrict to known origins |
| `DEPLOYMENT_MODE` | `local` | Set `production` to fail closed for all protected API calls |
| `REQUIRE_AUTH` | `false` | Explicitly set `true` in non-local deployments |
| `CREDENTIALS_FERNET_KEY` | empty | Required for credential-vault writes |
| `RATE_LIMIT_ENABLED` | `false` | Set `true` to enable in-app per-IP limiting (`RATE_LIMIT_WINDOW_SECONDS`, `RATE_LIMIT_MAX_REQUESTS`) |
| `OIDC_ISSUER` / `OIDC_AUDIENCE` / `OIDC_JWKS_URL` | empty | Configure provider-signed access token validation |
| `JOB_QUEUE_BACKEND` | `memory` | Use `redis` with a separate worker for durable jobs |
| `STORAGE_BACKEND` | `local` | Use `s3` with `S3_BUCKET` and `S3_PREFIX` |

Generate a vault key:

```bash
python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
```

### Intake and autofill depth

| Area | Fields |
| --- | --- |
| Entity schema | KG MID, Wikidata ID, Crunchbase, Wikipedia, messaging, taxonomy, categories, seed keywords |
| Spokesperson matrix | Bio, credentials, expertise, quotes, socials, KG MID / Wikidata ID, department, SME flag |
| Technical APIs | `sc-domain:` property, GA4 ID, bot-crawl API, link-graph providers |
| Listening streams | News, search, forums, podcasts, video and transcripts |
| Governance | Risk tolerance, tactics, blocked domains/topics, max outreach/day, FTC/SEC rules |

Autofill accepts any live URL and deep-crawls home, sitemap, about/team/author pages, then enriches with Wikidata/Wikipedia, bylines, TF-IDF keywords and competitors. Every field remains editable.

---

## API Reference

Interactive docs: `/docs`

Product metadata: `/api/v1/meta`

Provider health: `/api/v1/provider-status`

| Area | Prefix |
| --- | --- |
| Brands / Intake | `/api/v1/brands`, `/api/v1/intake` |
| Analysis | `/api/v1/analysis` |
| Run history | `/api/v1/analysis/runs` |
| Scraper | `/api/v1/scraper` |
| Action Center | `/api/v1/actions` |
| AIO / zero-click / transcripts | `/api/v1/aio-tracker`, `/zero-click`, `/transcripts` |
| LLM / sentiment / sources | `/api/v1/llms-audit`, `/sentiment`, `/source-influence` |
| Technical / GEO | `/api/v1/cwv`, `/geo-lift`, `/scheduled-reports` |
| Billing / governance | `/api/v1/billing`, `/api/v1/bot-governance` |
| Enterprise ops | `/api/v1/enterprise` (provider probes, audit log, metrics) |

### Key calls

```http
POST /api/v1/analysis/run-async
Content-Type: application/json

{ "brand_id": 15 }
```

```http
GET /api/v1/analysis/progress/{brand_id}
POST /api/v1/analysis/cancel/{brand_id}
GET /api/v1/analysis/results/{brand_id}
GET /api/v1/analysis/runs?brand_id=15
GET /api/v1/analysis/runs/15:latest
GET /api/v1/analysis/export/15?format=pdf
```

```http
GET    /api/v1/actions/15
POST   /api/v1/actions/15
PATCH  /api/v1/actions/15/{action_id}
DELETE /api/v1/actions/15/{action_id}
GET    /api/v1/actions/15/export?format=jira|asana|slack
```

```http
POST /api/v1/intake/drafts
GET  /api/v1/intake/drafts/{draft_id}
```

```http
GET /api/v1/enterprise/provider-probes          # configured providers only (no network)
GET /api/v1/enterprise/provider-probes?live=1   # real reachability + latency, no credentials sent
GET /api/v1/enterprise/audit-log?limit=25
GET /api/v1/enterprise/metrics                  # Prometheus text exposition
```

`run` remains available but is deprecated; use `run-async` for non-blocking execution.

---

## Security & Governance

Implemented in the application:

- JWT utilities and role hierarchy: `viewer < analyst < manager < admin`
- Production fail-closed auth through `DEPLOYMENT_MODE=production`
- OIDC/JWKS access-token validation with issuer/audience checks
- Tenant-scoped brand, intake, analysis, draft and scheduled-report access
- Fernet-encrypted credential vault for provider keys
- Default-secret guards for credential writes and tenant mutation
- Audit logging for sensitive actions, including Action Center changes
- Security headers on application responses
- API docs excluded from CSP so Swagger/ReDoc remain usable
- CORS origin configuration through `FRONTEND_ORIGINS`
- Redis-backed queue, cancellation and per-IP rate-limit adapters
- PostgreSQL/Alembic configuration and tenant-isolation migration
- Local/S3 object-storage adapter for analysis snapshots
- Explicit `/live` and `/ready` endpoints
- WCAG 2.2 AA browser automation, SBOM, SAST, secret, container and DAST gates
- Live provider reachability probes that never transmit credentials

Recommended for production:

- Strong `SECRET_KEY` and `CREDENTIALS_FERNET_KEY`
- `REQUIRE_AUTH=true`
- Restricted `FRONTEND_ORIGINS`
- HTTPS termination and HSTS at the edge
- SSO / SAML / OIDC at the identity provider
- Rate limiting at the reverse proxy or gateway
- Audit-log retention and PII-redaction policy
- Secret rotation and least-privilege provider keys

---

## Data Integrity Guarantees

1. Every metric is live-collected from a public source.
2. No random, demo or synthetic values are accepted by CI.
3. Missing credentials produce `unavailable` with a reason.
4. Wrong-entity results are rejected.
5. Domain attribution is checked before citations are accepted.
6. Every linked URL is real and clickable.
7. Revenue/simulation projections are labeled.
8. Navigation junk is scrubbed from extracted entities.
9. No static DA/competitor tables are used.
10. File handling is UTF-8 safe and never 500s on bad input.

Run the static integrity gate:

```bash
python scripts/anti_fabrication_check.py
```

---

## Testing & CI

Local checks:

```bash
python scripts/check_version_lock.py
python scripts/check_meta_contract.py
python scripts/anti_fabrication_check.py
python scripts/ui_integrity_check.py
python scripts/lean_import_check.py
python scripts/py311_compat_scan.py
python scripts/py311_fstring_scan.py
python -m pytest -q

cd frontend
npx tsc -p tsconfig.json --noEmit
npm run build
npm test
```

Current local status: **41 passed, 4 deselected** (backend) and **14 passed** (frontend). The deselected tests are the live-network suite, reserved for nightly runs.

CI (`.github/workflows/ci.yml`) runs:

- Backend import check
- Anti-fabrication, enterprise UI integrity, lean-import and Python 3.11 gates
- Version lock and meta contract gates
- Backend tests (`not live`)
- Frontend `npm ci`
- Strict TypeScript check
- Vite production build
- Frontend unit tests (Vitest)

Security CI (`.github/workflows/security.yml`) runs:

- Python dependency audit and Bandit SAST
- npm audit and CycloneDX SBOM generation
- Gitleaks secret scanning
- Trivy container scanning
- OWASP ZAP baseline DAST
- Playwright WCAG 2.2 AA automated checks

---

## Deployment

### Docker / Render

The repository includes `Dockerfile` and `render.yaml`.

- Liveness check: `/live`
- Readiness check: `/ready`
- PostgreSQL primary database
- Redis queue and rate-limit backend
- Separate worker service for durable analysis jobs
- S3-compatible object storage is optional for snapshots
- Required production env: `DEPLOYMENT_MODE=production`, `SECRET_KEY`, `FRONTEND_ORIGINS`, `OIDC_*`
- Required credential vault key: `CREDENTIALS_FERNET_KEY`
- The README does not claim a hosted URL is live unless an automated availability check confirms it.

The Docker Compose stack runs the web app, worker, PostgreSQL and Redis. The Render blueprint provisions the web app, worker, Redis and PostgreSQL.

### Data and artifacts

The following are runtime-generated and gitignored (only `data/.gitkeep` is tracked):

- `offpage_seo.db`, `search_cache.db`
- `data/analysis_results/`, `data/run_snapshots/`
- `data/analysis_progress/`
- `data/actions.json`
- `data/audit_log.jsonl`
- `data/brand_configs*.json`
- `data/credentials.vault`
- `frontend/openapi.json` (regenerate with `npm run gen:types`)
- logs and temporary files

---

## Project Structure

```text
VANTAGE/
├── main.py                      FastAPI app, metadata, security headers, SPA serving
├── mcp_server.py                MCP server entry point
├── Dockerfile / render.yaml      Deployment
├── alembic.ini / alembic/        PostgreSQL/SQLite migrations
├── config/
│   ├── settings.py              App/version/provider configuration
│   └── .env.example             Environment template
├── backend/
│   ├── modules/                 35 core + 7 extended modules
│   ├── api/                     Analysis, intake, scraper, actions, enterprise ops + P0 routers
│   └── services/                Search, governance, entity, verification, vault,
│                                rate_limit, job_queue, storage, readiness,
│                                telemetry, source_verification, network,
│                                deliverables_builder, analysis_export,
│                                website_scraper_core
├── frontend/
│   ├── src/
│   │   ├── App.tsx              Routed SPA + /app alias + role guard
│   │   ├── components/          AppShell, UI primitives, command palette, BrandGate, Footnote
│   │   ├── config/app.ts        Product identity, nav, roles, settings keys and version
│   │   ├── config/evidence.ts   Evidence/analysis result types and status helpers
│   │   ├── context/             Metadata, brands, selection, toasts, theme, settings, role
│   │   ├── data/demo.ts         Labelled sample-workspace fixtures
│   │   ├── lib/                 http client, formatting and typed API helpers (typed.ts)
│   │   ├── pages/               Overview, AI Visibility, Entity, Risk, Demo, etc.
│   │   ├── pages/deliverables/  Split deliverable sections (ExecSummary, Output1-5, Appendix)
│   │   ├── pages/intake/        Split intake steps (Core, Technical, Listening, Governance)
│   │   ├── types/               OpenAPI-generated schema types (openapi.d.ts, api.ts)
│   │   └── services/api.ts      Analysis and intake API calls (fetch-based)
│   ├── public/favicon.svg       Favicon + OG/Twitter meta
│   ├── public/sw.js             Offline report and asset cache
│   ├── tests/a11y.spec.ts       Playwright WCAG 2.2 AA test
│   ├── openapi.json             Generated API schema (npm run gen:types)
│   ├── package.json
│   ├── vitest.config.ts
│   └── vite.config.ts
├── data/                        Runtime snapshots and vault (only .gitkeep tracked)
├── scripts/
│   ├── job_worker.py            Durable Redis analysis worker
│   └── init, verification and CI gates
├── tests/                       Backend, API, enterprise-ops and security tests
└── .github/workflows/           CI, security and nightly live checks
```

---

## Roadmap

**Shipped in v2026.4.1**

- Routed enterprise VANTAGE UI with command palette, breadcrumbs and Settings-hosted role preview
- Uniform evidence contract, freshness/provenance chips and honest `unavailable` states
- Citation-integrity (RAG) and `llms.txt` verdict surfaces
- Real-data dashboards and evidence drawer
- Role views and workspace settings
- Persistent Action Center with tracker exports
- Task-first shell navigation, mobile focus management and accessible modal/tab behavior
- Master-detail Module Explorer with evidence-status filtering
- Guided Run/Intake setup with server-backed drafts
- Server cancellation endpoint for background analysis runs
- Now / Next / Later decision hierarchy on Overview
- Blocked / waiting Action Center states, bulk updates and save feedback
- Run history API, snapshot diff and progress contract (`job_id`/`percent`)
- Admin posture endpoint and optional auth-gate middleware
- Security headers and frontend/UI CI gates
- Version-lock and test-suite hardening
- Enterprise ops router: provider probes, audit log, Prometheus metrics
- Audit-log viewer in Admin; live provider probes in Integrations
- Labelled `/demo` sample workspace and shared first-run brand gates
- Accessible command palette (roles, combobox, focus trap/restore)
- In-app per-IP rate limiting (env-gated, disabled by default)
- Monolith decomposition (Deliverables/Intake; analysis/website_scraper services)
- OpenAPI type generation wired into the typed API client
- Meta contract gate + frontend Vitest suite in CI

**Next**

- SSO / SAML / OIDC and enforced RBAC
- Live Jira / Asana / Slack OAuth connectors
- Entity-graph visualization
- Postgres + Celery scale-out
- LLM cross-engine hallucination matrix
- Redis-backed distributed rate limiting for multi-instance deploys

Contributions: fork -> branch -> PR. The real-data-only rule is enforced by CI.

---

## License

Apache-2.0. See `LICENSE`. The real-data-only rule survives licensing.
