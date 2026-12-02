export const APP = {
  name: 'VANTAGE',
  fullName: 'VANTAGE - Entity-First Off-Page Intelligence',
  shortName: 'VANTAGE',
  acronym: 'Verified Authority & Narrative Tracking for AI-Generated Entities',
  version: '2026.4.1',
  coreModules: 35,
  extendedModules: 7,
  sections: 42,
  routers: 50,
  tagline: 'Entity-first off-page intelligence across search, AI answers, PR, knowledge graphs and risk.',
  rule: 'Real data only. Nothing is fabricated.',
};

export const NAV_SECTIONS: Array<{
  label: string;
  items: Array<{ to: string; label: string; icon: string; hint: string }>;
}> = [
  {
    label: 'Command',
    items: [
      { to: '/overview', label: 'Overview', icon: 'LayoutDashboard', hint: 'Executive score, deltas, risks and next actions' },
      { to: '/ai-visibility', label: 'AI Visibility', icon: 'Sparkles', hint: 'AI Overviews, citations, share of model, sentiment' },
      { to: '/entity', label: 'Entity & Knowledge Graph', icon: 'Network', hint: 'Wikidata, sameAs, spokespeople and author authority' },
    ],
  },
  {
    label: 'Intelligence',
    items: [
      { to: '/pr-mentions', label: 'PR & Mentions', icon: 'PenTool', hint: 'PR hooks, unlinked mentions, podcasts, source ROI' },
      { to: '/risk', label: 'Risk & Compliance', icon: 'ShieldAlert', hint: 'Toxic links, negative SEO, FTC and disclosure risk' },
      { to: '/technical', label: 'Technical & GEO', icon: 'Server', hint: 'GEO/AEO, hreflang, geo citations, bot governance' },
      { to: '/modules', label: 'Module Explorer', icon: 'Boxes', hint: 'Search, filter and inspect all 42 sections' },
      { to: '/runs', label: 'Runs & Deltas', icon: 'History', hint: 'Analysis history, progress, snapshots and diffs' },
    ],
  },
  {
    label: 'Workflow',
    items: [
      { to: '/run', label: 'New Analysis', icon: 'Play', hint: 'Intake, autofill, governance and a full run' },
      { to: '/actions', label: 'Action Center', icon: 'ListChecks', hint: 'Assign, track and close recommendations' },
      { to: '/reports', label: 'Report Builder', icon: 'FileText', hint: 'PDF, CSV, JSON and scheduled delivery' },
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

export const DEFAULT_BRAND_KEY = 'vantage-brand-id';
export const THEME_KEY = 'openseo-theme';
export const ACTION_STORAGE_KEY = 'vantage-actions';
export const SETTINGS_STORAGE_KEY = 'vantage-settings';
