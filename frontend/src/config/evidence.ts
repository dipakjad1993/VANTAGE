export type EvidenceStatus = 'ok' | 'unavailable' | 'error';

export interface EvidenceSource {
  url: string;
  domain?: string;
  title?: string;
  retrieved_at?: string;
}

export interface EvidenceFinding {
  metric: string;
  value: unknown;
  unit?: string;
}

export interface EvidenceLimitation {
  reason: string;
  impact?: string;
}

/** Single contract every rendered metric must satisfy. */
export interface Evidence {
  key: string;
  label?: string;
  value?: unknown;
  status: EvidenceStatus;
  verified: boolean;
  method?: string;
  provider?: string;
  source_url?: string;
  source_domain?: string;
  sources: EvidenceSource[];
  findings: EvidenceFinding[];
  retrieved_at?: string;
  confidence: number;
  limitations: EvidenceLimitation[];
  assessment?: string;
  methodology?: string;
  recommendation?: string;
}

export interface ModuleSection {
  feature_name?: string;
  status?: string;
  data_status?: string;
  verified?: boolean;
  score?: number | null;
  assessment?: string;
  executive_takeaway?: string;
  recommendation?: string;
  method?: string;
  provider?: string;
  retrieved_at?: string;
  confidence?: number;
  requires?: string;
  reason?: string;
  sources?: Array<string | EvidenceSource>;
  findings?: EvidenceFinding[];
  limitations?: Array<string | EvidenceLimitation>;
  evidence_table?: Array<Record<string, unknown>>;
  methodology?: string;
  next_steps?: Array<{ step: string; priority?: string }>;
  [key: string]: unknown;
}

export interface AnalysisResult {
  status?: string;
  started_at?: string;
  completed_at?: string;
  brand?: string;
  domain?: string;
  summary?: {
    overall_score?: number | null;
    entity_authority?: number | null;
    grade?: string;
    features_analyzed?: number;
    modules_ok?: number;
    modules_unavailable?: number;
    modules_error?: number;
    confidence_avg?: number;
    llm_citation_rate?: number | null;
    unlinked_opportunities?: number | null;
    toxic_backlinks?: number | null;
    pbn_risk?: number | null;
    proxy_sov_free?: { proxy_sov?: number; [key: string]: unknown };
    [key: string]: unknown;
  };
  sections?: Record<string, ModuleSection>;
  [key: string]: unknown;
}

export function isEvidenceLike(value: unknown): value is ModuleSection {
  return Boolean(value && typeof value === 'object' && 'status' in value);
}

export function sourceUrls(section: ModuleSection | undefined | null): string[] {
  if (!section || !Array.isArray(section.sources)) return [];
  const seen = new Set<string>();
  for (const raw of section.sources) {
    const url = typeof raw === 'string' ? raw : raw?.url;
    if (typeof url === 'string' && /^https?:\/\//i.test(url)) seen.add(url);
  }
  return Array.from(seen);
}

export function statusOf(section: ModuleSection | undefined | null): EvidenceStatus {
  const status = String(section?.status ?? section?.data_status ?? 'unavailable').toLowerCase();
  if (status === 'ok' || status === 'verified' || status === 'completed') return 'ok';
  if (status === 'error' || status === 'failed') return 'error';
  return 'unavailable';
}

export function freshnessLabel(iso: string | undefined | null): { label: string; stale: boolean } {
  if (!iso) return { label: 'Not verified', stale: true };
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return { label: 'Not verified', stale: true };
  const hours = (Date.now() - time) / 3_600_000;
  if (hours < 0) return { label: 'just now', stale: false };
  if (hours < 1) return { label: `${Math.max(1, Math.round(hours * 60))}m ago`, stale: false };
  if (hours < 24) return { label: `${Math.round(hours)}h ago`, stale: false };
  const days = Math.round(hours / 24);
  return { label: `${days}d ago`, stale: days > 7 };
}
