export const APP = {
  name: 'VANTAGE',
  fullName: 'VANTAGE - Entity-First Off-Page Intelligence',
  shortName: 'VANTAGE',
  acronym: 'Verified Authority & Narrative Tracking for AI-Generated Entities',
  version: '2026.4.1',
  coreModules: 35,
  extendedModules: 7,
  sections: 42,
  routers: 52,
  tagline: 'Entity-first off-page intelligence across search, AI answers, PR, knowledge graphs and risk.',
  rule: 'Real data only. Nothing is fabricated.',
} as const;

export type RoleKey = 'all' | 'exec' | 'seo' | 'pr' | 'compliance' | 'admin';

export const ROLE_VIEWS: Record<RoleKey, { label: string; paths: string[]; serverRole: string }> = {
  all: { label: 'Full workspace', paths: [], serverRole: 'admin' },
  exec: { label: 'Executive', paths: ['/overview', '/ai-visibility', '/entity', '/runs', '/reports', '/actions', '/deliverables'], serverRole: 'viewer' },
  seo: { label: 'SEO lead', paths: ['/overview', '/run', '/ai-visibility', '/entity', '/pr-mentions', '/risk', '/technical', '/runs', '/modules', '/deliverables', '/actions', '/reports'], serverRole: 'analyst' },
  pr: { label: 'PR & comms', paths: ['/overview', '/run', '/ai-visibility', '/entity', '/pr-mentions', '/runs', '/deliverables', '/actions', '/reports'], serverRole: 'analyst' },
  compliance: { label: 'Risk & compliance', paths: ['/overview', '/run', '/risk', '/technical', '/runs', '/modules', '/deliverables', '/actions', '/reports'], serverRole: 'manager' },
  admin: { label: 'Workspace admin', paths: [], serverRole: 'admin' },
};

export const ADMIN_ROLES = [
  { key: 'admin', label: 'Admin', description: 'Full workspace, tenant and provider configuration.' },
  { key: 'manager', label: 'Manager', description: 'Approve actions, schedule reports and manage team queues.' },
  { key: 'analyst', label: 'Analyst', description: 'Run analysis, inspect evidence and create actions.' },
  { key: 'viewer', label: 'Executive / Client viewer', description: 'Read-only dashboards, exports and reports.' },
  { key: 'compliance', label: 'Legal / Compliance', description: 'Risk, disclosure and governance views.' },
] as const;

export const ENGINES = [
  { key: 'all', label: 'All engines', note: 'Blended view — open a single engine for details.' },
  { key: 'chatgpt', label: 'ChatGPT', note: 'Cites more sources; official documentation weighs heavily in 2026.' },
  { key: 'gemini', label: 'Gemini', note: 'Cites fewer sources; mentions and citations diverge sharply.' },
  { key: 'perplexity', label: 'Perplexity', note: 'Source lists are volatile and community-heavy.' },
  { key: 'claude', label: 'Claude', note: 'Relies more on reference and vendor sources.' },
  { key: 'ai_overviews', label: 'Google AI Overviews', note: 'Video and community sources dominate; overlap with organic rank is low.' },
] as const;

export type Density = 'comfortable' | 'compact' | 'dense';

export const DENSITIES: Array<{ key: Density; label: string }> = [
  { key: 'comfortable', label: 'Comfortable' },
  { key: 'compact', label: 'Compact' },
  { key: 'dense', label: 'Dense' },
];

// One verb per stage, one destination per stage. Children highlight their
// parent via prefix match in AppShell so a module/run detail never loses place.
export const WORKFLOW_STEPS = [
  { key: 'analyze', label: 'Analyze', to: '/run', match: ['/run'] },
  { key: 'evidence', label: 'Evidence', to: '/modules', match: ['/modules', '/runs', '/ai-visibility', '/entity', '/pr-mentions', '/risk', '/technical'] },
  { key: 'act', label: 'Act', to: '/actions', match: ['/actions'] },
  { key: 'report', label: 'Report', to: '/reports', match: ['/reports', '/deliverables'] },
] as const;

export const NAV_SECTIONS: Array<{
  label: string;
  items: Array<{ to: string; label: string; icon: string; hint: string }>;
}> = [
  {
    label: 'Command',
    items: [
      { to: '/overview', label: 'Overview', icon: 'LayoutDashboard', hint: 'Executive score, deltas, risks and next actions' },
    ],
  },
  {
    label: 'Analyze',
    items: [
      { to: '/run', label: 'New analysis', icon: 'Play', hint: 'Register an entity, configure scope and run the full engine' },
    ],
  },
  {
    label: 'Evidence',
    items: [
      { to: '/ai-visibility', label: 'AI Visibility', icon: 'Sparkles', hint: 'AI Overviews, citations, share of model, sentiment' },
      { to: '/entity', label: 'Entity & Knowledge Graph', icon: 'Network', hint: 'Wikidata, sameAs, spokespeople and author authority' },
      { to: '/pr-mentions', label: 'PR & Mentions', icon: 'PenTool', hint: 'PR hooks, unlinked mentions, podcasts, source ROI' },
      { to: '/risk', label: 'Risk & Compliance', icon: 'ShieldAlert', hint: 'Toxic links, negative SEO, citation integrity and disclosure risk' },
      { to: '/technical', label: 'Technical & GEO', icon: 'Server', hint: 'GEO/AEO, hreflang, geo citations, bot governance' },
      { to: '/modules', label: 'Module Explorer', icon: 'Boxes', hint: 'Search, filter and inspect all 42 sections' },
      { to: '/runs', label: 'Runs & Deltas', icon: 'History', hint: 'Analysis history, progress, snapshots and diffs' },
    ],
  },
  {
    label: 'Act',
    items: [
      { to: '/actions', label: 'Action Center', icon: 'ListChecks', hint: 'Assign, track and close recommendations' },
    ],
  },
  {
    label: 'Report',
    items: [
      { to: '/reports', label: 'Reports', icon: 'FileText', hint: 'Preview, deliverables, PDF/CSV/JSON and scheduled delivery' },
    ],
  },
  {
    label: 'Workspace',
    items: [
      { to: '/integrations', label: 'Integrations', icon: 'Plug', hint: 'Provider health, keys and fallback chain' },
      { to: '/settings', label: 'Settings', icon: 'Settings', hint: 'Theme, defaults, workspace and data policy' },
      { to: '/admin', label: 'Admin & Governance', icon: 'ShieldCheck', hint: 'Auth readiness, RBAC, audit and security posture' },
    ],
  },
];

export const ROUTE_LABELS: Record<string, string> = Object.fromEntries(
  NAV_SECTIONS.flatMap((s) => s.items.map((i) => [i.to, i.label])),
);

/** Which workflow stage a path belongs to (parent-prefix aware). */
export function stageForPath(pathname: string): string | null {
  const clean = pathname.replace(/\/+$/, '') || '/';
  for (const step of WORKFLOW_STEPS) {
    if (step.match.some((base) => clean === base || clean.startsWith(`${base}/`))) return step.key;
  }
  return null;
}

/** Clear-the-blank-space copy used by the shared onboarding surface. */
export const ONBOARDING = {
  title: 'No brand selected',
  message: 'Register a brand entity, run one analysis, then every dashboard in VANTAGE populates with live, source-verified data.',
  cta: 'Register a brand & run analysis',
} as const;

export const DEFAULT_BRAND_KEY = 'vantage-brand-id';
export const THEME_KEY = 'vantage-theme';
export const ROLE_KEY = 'vantage-role';
export const ACTION_STORAGE_KEY = 'vantage-actions';
export const SETTINGS_STORAGE_KEY = 'vantage-settings';

export const PROVENANCE_COPY = 'Source, method, retrieval time, confidence. If we cannot verify it, you will see why.';
