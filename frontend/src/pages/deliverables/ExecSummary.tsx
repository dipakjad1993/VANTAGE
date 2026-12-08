import { Network, Activity, BarChart3 } from 'lucide-react';
import { APP } from '../../config/app';
import { KpiCard, PdfButton, HealthDonut, SignalsBar } from './primitives';
import { RunDelta, ZeroClickPanel } from './LivePanels';

export default function ExecSummary({
  summary,
  sections,
  brandId,
  brandName,
  brandDomain,
  health,
  signalBars,
  openRisks,
}: {
  summary: Record<string, any>;
  sections: Record<string, any>;
  brandId?: number | null;
  brandName?: string;
  brandDomain?: string;
  health: { ok: number; un: number; er: number; total: number };
  signalBars: Array<{ name: string; value: number }>;
  openRisks: number;
}) {
  const overall = (summary as any)?.overall_score ?? null;
  const entityAuth = (summary as any)?.entity_authority ?? overall;
  const entityGrade = (summary as any)?.entity_grade ?? '';
  const proxySov = (summary as any)?.proxy_sov_free?.proxy_sov ?? null;
  const aeoScore = (sections as any)?.aeo?.aeo_score ?? (summary as any)?.aeo_score ?? null;

  return (
    <div className="exec-summary" style={{ paddingBottom: '1.25rem' }}>
      <div className="exec-head">
        <div>
          <p style={{ margin: 0, fontSize: '0.7rem', fontWeight: 800, letterSpacing: '0.12em', color: 'var(--accent)' }}>VANTAGE · 2026 ENTERPRISE REPORT</p>
          <h2 className="section-title" style={{ fontSize: '1.6rem', marginTop: '0.3rem' }}>
            Tool Outputs <span className="gradient-text">— The Deliverables Layer</span>
          </h2>
          <p className="section-sub">
            {brandName ? <strong>{brandName}</strong> : 'Brand'}{brandDomain ? ` · ${brandDomain}` : ''} · every figure below is copied from live module measurements on this page.
            The PDF is generated server-side from the same data — fully formatted with charts, tables and the complete {APP.sections}-module appendix.
          </p>
        </div>
        <PdfButton brandId={brandId} brandName={brandName} />
      </div>
      <div className="summary-grid" style={{ marginTop: '1.1rem' }}>
        <KpiCard label="Entity Authority (replaces DA)" value={entityAuth !== null && entityAuth !== undefined ? `${entityAuth}${entityGrade ? ` · ${entityGrade}` : ''}` : '—'} sub={`${health.ok} of ${health.total} modules verified · real-data-only`} />
        <KpiCard label="Modules verified" value={`${health.ok}/${health.total}`} sub={`${health.un} no-data · ${health.er} error`} tone={health.er > 0 ? 'var(--danger)' : 'var(--success)'} />
        <KpiCard label="Proxy SoV (free)" value={proxySov !== null ? `${Math.round(Number(proxySov) * 100)}%` : '—'} sub="10-prompt SERP proxy · keyed LLM SoV when keyed" />
        <KpiCard label="AEO / GEO readiness" value={aeoScore !== null && aeoScore !== undefined ? String(aeoScore) : '—'} sub="Machine-readable entity readiness" />
        <KpiCard label="Open risk flags" value={String(openRisks)} sub="FTC issues + PBN suspicious" tone={openRisks > 0 ? 'var(--warning)' : 'var(--success)'} />
      </div>
      <div style={{ marginTop: '1rem' }}>
        <RunDelta brandId={brandId} />
      </div>
      <div style={{ marginTop: '1rem' }}>
        <ZeroClickPanel brandId={brandId} />
      </div>
      <div className="deliverable-block" style={{ marginTop: '1rem' }}>
        <h3 className="deliverable-title"><Network size={16} /> 2026 P0 deep-dive APIs (live) — 10 enterprise surfaces</h3>
        <p className="deliverable-note">
          {brandId ? (<>
            <a className="inline-link" href={`/api/v1/aio-tracker/report/${brandId}`} target="_blank" rel="noreferrer">AIO citation tracker v2</a>{' · '}
            <a className="inline-link" href={`/api/v1/zero-click/dashboard/${brandId}`} target="_blank" rel="noreferrer">Zero-click</a>{' · '}
            <a className="inline-link" href={`/api/v1/llms-audit/audit/${brandId}`} target="_blank" rel="noreferrer">llms.txt 29-check (ChatGPT/Perplexity/Claude — not Google)</a>{' · '}
            <a className="inline-link" href={`/api/v1/sentiment/narrative/${brandId}`} target="_blank" rel="noreferrer">Sentiment/narrative</a>{' · '}
            <a className="inline-link" href={`/api/v1/source-influence/roi/${brandId}`} target="_blank" rel="noreferrer">Source Influence ROI</a>{' · '}
            <a className="inline-link" href={`/api/v1/cwv/audit/${brandId}`} target="_blank" rel="noreferrer">CrUX field (INP/CLS)</a>{' · '}
            <a className="inline-link" href={`/api/v1/transcripts/audit/${brandId}`} target="_blank" rel="noreferrer">Transcripts (YouTube r=0.737)</a>{' · '}
            <a className="inline-link" href={`/api/v1/ugc-depth/citation-share/${brandId}`} target="_blank" rel="noreferrer">UGC citation-share</a>{' · '}
            <a className="inline-link" href={`/api/v1/link-intersect/intersect/${brandId}`} target="_blank" rel="noreferrer">Link Intersect + Disavow</a>{' · '}
            <a className="inline-link" href={`/api/v1/reviews-local/audit/${brandId}`} target="_blank" rel="noreferrer">Reviews + Local (G2/GBP)</a>{' · '}
            <a className="inline-link" href={`/api/v1/scheduled-reports/list`} target="_blank" rel="noreferrer">Scheduled PDFs</a>
          </>) : 'Run an analysis to unlock live P0 endpoints. llms.txt path is ChatGPT/Perplexity/Claude only — Google AIO/AI Mode uses core index.'}
        </p>
      </div>
      <div className="deliverable-grid2" style={{ marginTop: '1rem' }}>
        <div className="deliverable-block">
          <h3 className="deliverable-title"><Activity size={16} /> Module health — live mix</h3>
          <HealthDonut ok={health.ok} unavail={health.un} error={health.er} />
          <p className="deliverable-note" style={{ textAlign: 'center', marginBottom: 0 }}>Green = verified live · Amber = honest no-data · Red = error. No numbers are fabricated.</p>
        </div>
        <div className="deliverable-block">
          <h3 className="deliverable-title"><BarChart3 size={16} /> Key authority signals — live values</h3>
          <SignalsBar items={signalBars} />
          <p className="deliverable-note" style={{ textAlign: 'center', marginBottom: 0 }}>2026 lens: AI-citation share, AEO readiness, KG coverage, anchor-entropy safety.</p>
        </div>
      </div>
    </div>
  );
}
