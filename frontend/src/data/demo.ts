// Clearly-labelled illustrative sample used ONLY by the /demo route.
// It is never presented as a verified run and is never merged into real results.
// Real dashboards keep the "real data only" contract; this exists so a first-time
// visitor (recruiter, hiring manager, evaluator) can see the product shape in 5s.

export const DEMO_LABEL = 'Illustrative sample — not a live measurement, not verified data';

export const DEMO_BRAND = {
  name: 'Northwind Analytics (sample)',
  domain: 'northwind.example',
};

export const DEMO_SUMMARY = {
  overall_score: 71,
  entity_authority: 64,
  llm_citation_rate: 38,
  unlinked_opportunities: 23,
  toxic_backlinks: 4,
  modules_ok: 29,
  modules_unavailable: 9,
  confidence_avg: 0.78,
};

export interface DemoPriority {
  key: string;
  title: string;
  why: string;
  owner: string;
  tone: 'good' | 'warn' | 'bad' | 'info';
}

export const DEMO_PRIORITIES: DemoPriority[] = [
  {
    key: 'unlinked_citations',
    title: 'Convert 23 unlinked brand mentions into equity',
    why: 'Sample surface showing the unlinked-citation converter module with a source list.',
    owner: 'SEO lead',
    tone: 'warn',
  },
  {
    key: 'entity_kg',
    title: 'Close 3 sameAs / Wikidata gaps',
    why: 'Sample entity-consensus gap that limits knowledge-graph confidence.',
    owner: 'Entity owner',
    tone: 'bad',
  },
  {
    key: 'aio_citations',
    title: 'Lift AI Overview citation coverage on 5 prompts',
    why: 'Sample prompt-coverage gap across AI answer engines.',
    owner: 'Content + PR',
    tone: 'info',
  },
];

export const DEMO_MODULES: Array<{ key: string; name: string; tier: 'Core' | 'Extended'; status: string; score: number | null }> = [
  { key: 'llm_perception', name: 'LLM Co-Mention & Perception Auditing', tier: 'Core', status: 'ok', score: 68 },
  { key: 'pr_hooks', name: 'Predictive Digital PR & Trend Hook Engine', tier: 'Core', status: 'ok', score: 74 },
  { key: 'unlinked_citations', name: 'Unlinked Citation & Co-Occurrence Converter', tier: 'Core', status: 'ok', score: 52 },
  { key: 'pbn_detector', name: 'Algorithmic Link Poisoning & Anomaly Radar', tier: 'Core', status: 'ok', score: 81 },
  { key: 'kg_arbitrage', name: 'Knowledge Graph & Wikidata Triple Arbitrage', tier: 'Core', status: 'unavailable', score: null },
  { key: 'consensus', name: 'Third-Party Consensus Engine', tier: 'Core', status: 'ok', score: 66 },
  { key: 'rag_defense', name: 'Reverse RAG-Cache Poisoning Defense', tier: 'Core', status: 'ok', score: 59 },
  { key: 'aio_tracker', name: 'AI Overview / AIO Citation Tracker', tier: 'Extended', status: 'ok', score: 61 },
  { key: 'prompt_tracking', name: 'Daily Prompt Tracking + Sentiment', tier: 'Extended', status: 'ok', score: 57 },
  { key: 'ugc_depth', name: 'UGC Depth (Reddit/LinkedIn/YouTube/Reviews)', tier: 'Extended', status: 'ok', score: 63 },
  { key: 'author_graph', name: 'E-E-A-T Author Entity Graph', tier: 'Extended', status: 'ok', score: 70 },
  { key: 'llms_audit', name: 'AI Bot Crawler Governance Dashboard', tier: 'Extended', status: 'unavailable', score: null },
];

export const DEMO_DELTAS = [
  { metric: 'Overall authority', before: 64, after: 71, delta: 7 },
  { metric: 'Entity authority', before: 58, after: 64, delta: 6 },
  { metric: 'Citation rate', before: 31, after: 38, delta: 7 },
  { metric: 'Toxic links', before: 7, after: 4, delta: -3 },
];

export const DEMO_SOURCES = [
  { domain: 'en.wikipedia.org', title: 'Sample knowledge-base entry', url: 'https://en.wikipedia.org/wiki/Main_Page' },
  { domain: 'developers.google.com', title: 'Sample search documentation', url: 'https://developers.google.com/search' },
  { domain: 'www.wikidata.org', title: 'Sample entity record', url: 'https://www.wikidata.org/' },
];
